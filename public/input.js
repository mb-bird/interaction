const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/';
const clamp=value=>Math.max(0,Math.min(1,value));
let modelScript;
function loadHands(){
  if(window.Hands)return Promise.resolve();
  if(!modelScript)modelScript=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=CDN+'hands.js'; script.async=true;
    script.onload=resolve;script.onerror=()=>{script.remove();modelScript=null;reject(new Error('手势模型下载失败，请检查网络。'));};
    document.head.append(script);
  });
  return modelScript;
}
export class InputController {
  constructor(video,onState,onStatus,onTrigger){
    this.video=video;this.onState=onState;this.onStatus=onStatus;this.onTrigger=onTrigger;
    this.mode='pointer';this.generation=0;
  }
  stop(){
    this.generation++;
    this.cleanup?.();this.cleanup=null;
    this.video.srcObject=null;this.mode='pointer';
    this.onState({down:false,tilt:0,spread:0});
  }
  async select(mode){
    this.stop();this.mode=mode;const token=this.generation;
    if(mode==='pointer'){this.onStatus('触控已就绪');return;}
    try{
      if(!isSecureContext)throw new Error('请通过 HTTPS 或 localhost 使用此功能。');
      if(mode==='camera')await this.camera(token);
      else await this.motion(token);
    }catch(error){
      if(token!==this.generation)return;
      this.stop();const message=error.name==='NotAllowedError'?'摄像头或传感器权限未开启，已切回触控。':error.name==='NotFoundError'?'未发现可用摄像头，已切回触控。':error.name==='NotReadableError'?'摄像头可能正在被占用，已切回触控。':error.message||'设备无法连接，请使用触控。';
      this.onStatus(message,true);
    }
  }
  async camera(token){
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('此浏览器无法访问摄像头。');
    this.onStatus('正在请求摄像头权限…');
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
    if(token!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
    let hands, timer, busy=false, closed=false;
    this.cleanup=()=>{
      closed=true;clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());
      if(!busy)hands?.close().catch(()=>{});
    };
    this.video.srcObject=stream;await this.video.play();
    if(closed)return;
    this.onStatus('正在加载手势模型…');
    await loadHands();if(closed)return;
    hands=new window.Hands({locateFile:file=>CDN+file});
    hands.setOptions({maxNumHands:2,modelComplexity:0,minDetectionConfidence:.6,minTrackingConfidence:.6});
    let pinched=false;
    hands.onResults(results=>{
      if(closed)return;
      const list=results.multiHandLandmarks||[];
      if(!list.length){pinched=false;this.onState({down:false,spread:0});this.onStatus('请将手伸入画面');return;}
      const hand=list[0],finger=hand[8],thumb=hand[4];
      const distance=Math.hypot(finger.x-thumb.x,finger.y-thumb.y);
      const palm=Math.max(.025,Math.hypot(hand[0].x-hand[9].x,hand[0].y-hand[9].y));
      const next=distance/palm<(pinched?.48:.30);
      const x=clamp(1-finger.x),y=clamp(finger.y);
      const spread=list.length>1?clamp(Math.hypot(list[1][8].x-finger.x,list[1][8].y-finger.y)):0;
      this.onState({x,y,down:next,spread,tilt:list.length>1?spread*2-1:0});
      if(pinched&&!next)this.onTrigger(x,y);
      pinched=next;
      this.onStatus(next?'捏合蓄力 · 松开释放':'已识别手势');
    });
    const loop=async()=>{
      if(closed)return;
      busy=true;
      try{if(this.video.readyState>=2)await hands.send({image:this.video});}
      catch{if(!closed){this.stop();this.onStatus('手势识别失败，已切回触控。',true);}}
      finally{busy=false;if(closed)hands.close().catch(()=>{});else timer=setTimeout(loop,45);}
    };
    loop();
  }
  async motion(token){
    if(!window.DeviceOrientationEvent)throw new Error('此设备不支持体感传感器。');
    const orientation=window.DeviceOrientationEvent,motion=window.DeviceMotionEvent;
    const orientationPermission=typeof orientation.requestPermission==='function'?orientation.requestPermission():Promise.resolve('granted');
    const motionPermission=typeof motion?.requestPermission==='function'?motion.requestPermission().catch(()=> 'denied'):Promise.resolve('granted');
    const [allowed,motionAllowed]=await Promise.all([orientationPermission,motionPermission]);
    if(token!==this.generation)return;
    if(allowed!=='granted')throw new Error('体感权限未开启，已切回触控。');
    let baseline=null,lastShake=0,received=false;
    this.calibrate=()=>{baseline=null;this.onStatus('保持手机自然姿势，正在校准…');};
    this.onStatus('等待传感器数据…');
    const onOrientation=e=>{
      if(e.beta==null||e.gamma==null)return;
      if(!received){received=true;clearTimeout(timeout);}
      baseline??={beta:e.beta,gamma:e.gamma};
      const angle=(screen.orientation?.angle||window.orientation||0)*Math.PI/180;
      const beta=((e.beta-baseline.beta+540)%360)-180,gamma=e.gamma-baseline.gamma;
      const x=gamma*Math.cos(angle)+beta*Math.sin(angle),y=beta*Math.cos(angle)-gamma*Math.sin(angle);
      this.onState({x:clamp(.5+x/70),y:clamp(.5+y/70),tilt:Math.max(-1,Math.min(1,x/35))});
      this.onStatus('体感已连接');
    };
    const onMotion=e=>{
      const a=e.acceleration;if(!a||a.x==null)return;
      const now=performance.now();
      if(Math.hypot(a.x,a.y||0,a.z||0)>15&&now-lastShake>850){lastShake=now;this.onTrigger();}
    };
    const timeout=setTimeout(()=>{if(!received&&token===this.generation){this.stop();this.onStatus('未收到体感数据，已切回触控。',true);}},4500);
    window.addEventListener('deviceorientation',onOrientation);
    if(motionAllowed==='granted')window.addEventListener('devicemotion',onMotion);
    this.cleanup=()=>{clearTimeout(timeout);window.removeEventListener('deviceorientation',onOrientation);window.removeEventListener('devicemotion',onMotion);this.calibrate=null;};
  }
}
