import {World} from './worlds.js';
import {InputController} from './input.js';
const $=s=>document.querySelector(s);
const stage=$('#stage'),canvas=$('#canvas'),ctx=canvas.getContext('2d');
const config={
  magic:{num:'01 — SPECTRA',name:'体感魔法实验室',caption:'光随手而动',accent:'#b9a3ff',action:'释放魔法',guide:'移动光点，牵引魔法粒子。按住蓄力，松开时释放光爆。'},
  gravity:{num:'02 — ORBIT',name:'引力宇宙',caption:'指尖之间，星河流转',accent:'#f3c49e',action:'星系脉冲',guide:'移动指针，扭曲星系的引力。按住拉伸星轨，松开激发星系脉冲。'},
  ocean:{num:'03 — TIDE',name:'口袋海洋',caption:'让潮汐流过指尖',accent:'#83e4d8',action:'掀起浪花',guide:'移动或拖动指尖，改变海平面。点击水面掀起浪花，观察潮汐回荡。'}
};
const input={x:.5,y:.52,down:false,tilt:0,spread:0};
let kind='magic',world=new World(kind),width=1,height=1,mode='pointer';
const buttons=[...document.querySelectorAll('[data-input]')];
function refreshControls(){
  buttons.forEach(b=>{const selected=b.dataset.input===mode;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
  $('#camera').hidden=mode!=='camera';
  $('#calibrate').hidden=mode!=='motion';
  $('#guide').textContent=mode==='camera'?'将手伸到摄像头前，移动食指控制场景，拇指与食指捏合蓄力，松开触发效果。'+(kind==='gravity'?'双手分开可扩展星系。':''):mode==='motion'?'保持手机自然姿势完成校准。倾斜改变场景方向，轻轻摇晃触发效果。也可点击按钮触发。':config[kind].guide;
}
const trigger=(x=input.x,y=input.y)=>world.trigger(x,y);
const controller=new InputController($('#video'),state=>Object.assign(input,state),(message,fallback)=>{
  const status=$('#status');
  if(status.textContent!==message)status.textContent=message;
  if(mode==='camera')$('#tracking').textContent=message;
  if(fallback){mode='pointer';refreshControls();}
},trigger);
function selectWorld(next){
  if(!config[next])return;
  kind=next;world=new World(kind);
  const data=config[kind];
  document.documentElement.style.setProperty('--accent',data.accent);
  $('#scene-num').textContent=data.num;$('#scene-name').textContent=data.name;$('#scene-caption').textContent=data.caption;
  $('#effect').firstChild.textContent=data.action+' ';
  document.querySelectorAll('[data-world]').forEach(b=>{const selected=b.dataset.world===kind;b.classList.toggle('chosen',selected);b.setAttribute('aria-pressed',String(selected));});
  refreshControls();
}
document.querySelectorAll('[data-world]').forEach(b=>b.addEventListener('click',()=>selectWorld(b.dataset.world)));
buttons.forEach(b=>b.addEventListener('click',()=>{
  mode=b.dataset.input;Object.assign(input,{x:.5,y:.52,down:false,tilt:0,spread:0});refreshControls();controller.select(mode);
}));
$('#effect').addEventListener('click',()=>trigger());
$('#reset').addEventListener('click',()=>{world.reset();Object.assign(input,{x:.5,y:.52,down:false,tilt:0,spread:0});});
$('#calibrate').addEventListener('click',()=>controller.calibrate?.());
$('#fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else if(stage.requestFullscreen)await stage.requestFullscreen();else $('#status').textContent='当前浏览器不支持全屏';}
  catch{$('#status').textContent='暂时无法全屏';}
});
function position(e){
  const rect=canvas.getBoundingClientRect();
  input.x=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));
  input.y=Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height));
  input.tilt=(input.x-.5)*2;
}
canvas.addEventListener('pointermove',e=>{if(mode==='pointer')position(e);});
canvas.addEventListener('pointerdown',e=>{if(mode!=='pointer'||!e.isPrimary)return;position(e);input.down=true;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointerup',e=>{if(mode!=='pointer'||!e.isPrimary)return;position(e);input.down=false;trigger();});
canvas.addEventListener('pointercancel',()=>{input.down=false;});
canvas.addEventListener('lostpointercapture',()=>{if(mode==='pointer')input.down=false;});
canvas.addEventListener('keydown',e=>{
  if(mode!=='pointer')return;
  const moves={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-.05],ArrowDown:[0,.05]};
  if(moves[e.key]){e.preventDefault();const [x,y]=moves[e.key];input.x=Math.max(0,Math.min(1,input.x+x));input.y=Math.max(0,Math.min(1,input.y+y));input.tilt=(input.x-.5)*2;}
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)input.down=true;}
});
canvas.addEventListener('keyup',e=>{if(e.code==='Space'&&mode==='pointer'){e.preventDefault();input.down=false;trigger();}});
canvas.addEventListener('blur',()=>{if(mode==='pointer')input.down=false;});
function resize(){
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  width=Math.max(1,rect.width);height=Math.max(1,rect.height);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
new ResizeObserver(resize).observe(stage);resize();
let previous=performance.now();
function frame(now){
  const dt=Math.min(.05,(now-previous)/1000);previous=now;
  world.draw(ctx,width,height,dt,input);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{controller.stop();mode='pointer';refreshControls();$('#status').textContent='触控已就绪';});
selectWorld(kind);
