const TAU = Math.PI * 2;
const random = (min,max) => min + Math.random() * (max-min);
const glow = (ctx,x,y,r,color) => {
  const g = ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,'transparent');
  ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2);
};
const dot = (ctx,x,y,r,color) => {
  ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
};
export class World {
  constructor(kind) {
    this.kind=kind; this.reset();
  }
  reset() {
    this.time=0; this.energy=0; this.bursts=[]; this.ripples=[];
    this.stars=Array.from({length:240},()=>({x:Math.random(),y:Math.random(),r:random(.3,1.6),phase:random(0,TAU)}));
    const count=this.kind==='gravity'?1900:360;
    this.particles=Array.from({length:count},(_,i)=>({a:random(0,TAU),r:Math.sqrt(Math.random()),speed:random(.4,1.4),size:random(.5,2),h:i%5,phase:random(0,TAU)}));
    this.center={x:.5,y:.53}; this.tilt=0;
  }
  trigger(x,y) {
    this.energy=1;
    this.ripples.push({x,y,age:0});
    if(this.ripples.length>12)this.ripples.shift();
    for(let i=0;i<100;i++){
      const a=random(0,TAU), v=random(.03,.37);
      this.bursts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,age:0,max:random(.5,1.7),r:random(.7,2.8)});
    }
    if(this.bursts.length>600)this.bursts.splice(0,this.bursts.length-600);
  }
  draw(ctx,w,h,dt,input) {
    this.time+=dt;
    this.energy*=Math.pow(.18,dt);
    const follow=1-Math.exp(-dt*7);
    this.center.x+=(input.x-this.center.x)*follow;
    this.center.y+=(input.y-this.center.y)*follow;
    this.tilt+=(input.tilt-this.tilt)*follow;
    const cx=this.center.x*w,cy=this.center.y*h;
    const ocean=this.kind==='ocean';
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle=ocean?'#071a2b':'#080a17';ctx.fillRect(0,0,w,h);
    if(ocean) this.ocean(ctx,w,h,cx,cy,input);
    else {
      glow(ctx,w*.5,h*.53,Math.max(w,h)*.64,this.kind==='magic'?'#30204a99':'#24274999');
      for(const s of this.stars)dot(ctx,s.x*w,s.y*h,s.r,'rgba(200,220,255,'+(.22+.35*(1+Math.sin(s.phase+this.time*.8))/2)+')');
      if(this.kind==='magic')this.magic(ctx,w,h,cx,cy,input);
      else this.gravity(ctx,w,h,cx,cy,input);
    }
    ctx.globalCompositeOperation='lighter';
    for(const ring of this.ripples){
      ring.age+=dt;
      const radius=ring.age*Math.min(w,h)*.62;
      const opacity=Math.max(0,1-ring.age/1.4);
      ctx.strokeStyle=ocean?'rgba(116,249,237,'+opacity*.65+')':'rgba(194,169,255,'+opacity*.8+')';
      ctx.lineWidth=2;ctx.beginPath();ctx.arc(ring.x*w,ring.y*h,radius,0,TAU);ctx.stroke();
    }
    this.ripples=this.ripples.filter(r=>r.age<1.4);
    for(const p of this.bursts){
      p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.36,dt);p.vy*=Math.pow(.36,dt);
      const a=Math.max(0,1-p.age/p.max);
      dot(ctx,p.x*w,p.y*h,p.r*a,ocean?'rgba(161,255,245,'+a+')':'rgba(244,202,255,'+a+')');
    }
    this.bursts=this.bursts.filter(p=>p.age<p.max);
    ctx.globalCompositeOperation='source-over';
  }
  magic(ctx,w,h,cx,cy,input) {
    const t=this.time,r=Math.min(w,h)*(.25+(input.down?.07:0)+this.energy*.055);
    glow(ctx,cx,cy,r*1.7,'#7547cb65');
    ctx.globalCompositeOperation='lighter';
    for(const p of this.particles){
      const a=p.a+t*(.25+.35*p.speed),radius=r*p.r*(1+.13*Math.sin(t+p.phase));
      const x=cx+Math.cos(a)*radius*1.35,y=cy+Math.sin(a)*radius*.93;
      const colors=['#ad8cff','#ffd6a0','#8ad6ff','#bf83ff','#f3dfff'];
      ctx.globalAlpha=.25+.65*(.5+.5*Math.sin(t*2+p.phase));
      dot(ctx,x,y,p.size,colors[p.h]);
    }
    ctx.globalAlpha=1;
    ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.12);
    for(let j=0;j<4;j++){
      const rr=r*(.48+j*.18);
      ctx.strokeStyle=['#c5a0ffb0','#b18aff70','#a5d0ff95','#d7a9ff60'][j];ctx.lineWidth=j===0?1.6:1;
      ctx.beginPath();ctx.arc(0,0,rr,0,TAU);ctx.stroke();
      for(let i=0;i<48;i++){
        const a=i*TAU/48;
        ctx.beginPath();ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);
        ctx.lineTo(Math.cos(a)*(rr+(i%4===0?8:3)),Math.sin(a)*(rr+(i%4===0?8:3)));ctx.stroke();
      }
    }
    for(let i=0;i<3;i++){
      ctx.rotate(TAU/9);ctx.strokeStyle='#d8b3ff85';ctx.beginPath();
      for(let k=0;k<=6;k++){const a=k*TAU/6;const x=Math.cos(a)*r*.81,y=Math.sin(a)*r*.81;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
    }
    ctx.restore();
    glow(ctx,cx,cy,r*.43,'#d9b5ffcc');dot(ctx,cx,cy,3+this.energy*4,'#fff5df');
    ctx.globalCompositeOperation='source-over';
  }
  gravity(ctx,w,h,cx,cy,input){
    const r=Math.min(w,h)*.49,t=this.time,angle=-.35+this.tilt*.38;
    const centerX=w*.5+(cx-w*.5)*.5,centerY=h*.52+(cy-h*.52)*.5;
    const stretch=(input.down?1.22:1)*(1+Math.max(0,input.spread||0)*.25);
    glow(ctx,centerX,centerY,r*.65,'#b185ff62');
    ctx.globalCompositeOperation='lighter';
    for(const p of this.particles){
      const rad=p.r*r*stretch;
      const a=(p.h%3)*TAU/3+p.r*5.5+t*(.15+.13/(p.r+.15))+Math.sin(p.a)*.48;
      const px=Math.cos(a)*rad*(1+this.energy*.25)+Math.cos(p.phase)*r*.09*(.2+p.r);
      const py=Math.sin(a)*rad*.55+Math.sin(p.phase)*r*.13;
      let x=centerX+px*Math.cos(angle)-py*Math.sin(angle);
      let y=centerY+px*Math.sin(angle)+py*Math.cos(angle);
      const dx=cx-x,dy=cy-y,force=(input.down?.34:.12)*Math.exp(-(dx*dx+dy*dy)/(r*r*.35));
      x+=dx*force;y+=dy*force;
      ctx.globalAlpha=.24+.6*(1-p.r*.6);
      dot(ctx,x,y,p.size*(1.1-p.r*.35),['#ffe1b2','#adacf9','#679fff','#e282b9','#fff3dd'][p.h]);
    }
    ctx.globalAlpha=1;
    glow(ctx,centerX,centerY,r*.22,'#f5c4a8db');dot(ctx,centerX,centerY,3,'#fff6d8');
    ctx.globalCompositeOperation='source-over';
  }
  ocean(ctx,w,h,cx,cy,input){
    const t=this.time,level=h*.46+(cy-h*.5)*.25;
    const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#122b41');sky.addColorStop(.48,'#437d8d');sky.addColorStop(1,'#071723');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    glow(ctx,w*.65,h*.22,h*.47,'#b6d5c347');
    const moonX=w*.68,moonY=h*.24,moonR=Math.min(w,h)*.067;
    glow(ctx,moonX,moonY,moonR*2.9,'#e9fae45c');
    const moon=ctx.createRadialGradient(moonX-moonR*.25,moonY-moonR*.3,moonR*.1,moonX,moonY,moonR);
    moon.addColorStop(0,'#fff7d9');moon.addColorStop(.7,'#d9e9d4');moon.addColorStop(1,'#a9c4bf');
    dot(ctx,moonX,moonY,moonR,moon);
    for(const star of this.stars.slice(0,65)){
      const y=star.y*h*.42;
      dot(ctx,star.x*w,y,star.r*.65,'rgba(220,245,237,'+(.15+star.r*.18)+')');
    }
    const slope=this.tilt*.24+(cx/w-.5)*.18;
    const wave=(x,j)=>level+j*h*.075+Math.sin(x/w*TAU*1.38+t*(.75+j*.13)+j*.8)*(11+j*4+this.energy*22)+(x-w/2)*slope+Math.sin((x-cx)*.035-t*7)*Math.exp(-Math.abs(x-cx)/90)*(input.down?20:5);
    const colors=['#3f9caa','#297e91','#246d83','#19566f','#144458','#10364d','#09283d'];
    for(let j=0;j<colors.length;j++){
      const water=ctx.createLinearGradient(0,level+j*h*.075,0,h);
      water.addColorStop(0,colors[j]);water.addColorStop(1,'#071c2d');
      ctx.fillStyle=water;ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<=w+8;x+=8)ctx.lineTo(x,wave(x,j));
      ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(155,235,225,'+(.27-j*.025)+')';ctx.lineWidth=1.4;ctx.beginPath();
      for(let x=0;x<=w+8;x+=8){const y=wave(x,j);x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();
      for(let k=0;k<13;k++){
        const p=this.particles[j*13+k],x=((p.r*w+t*9*p.speed)%w+w)%w;
        const y=wave(x,j);
        ctx.strokeStyle='rgba(188,250,230,'+(.11+p.r*.25)+')';
        ctx.lineWidth=.5+p.r;ctx.beginPath();ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+7,y-2,x+14+p.size*6,wave(x+14+p.size*6,j));ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='lighter';
    for(let j=0;j<85;j++){
      const p=this.particles[j],y=level+p.r*h*.42;
      const spread=15+p.r*w*.17;
      const x=moonX+(Math.sin(p.phase)*spread)+Math.sin(t*1.4+p.phase)*14;
      ctx.fillStyle='rgba(206,241,211,'+(.07+.11*(1-p.r))+')';
      ctx.fillRect(x,y,3+p.size*(4+p.r*10),.7+p.r);
    }
    ctx.globalCompositeOperation='source-over';
    for(let j=0;j<80;j++){
      const p=this.particles[j],x=((p.r*w+t*12*p.speed)%w+w)%w,y=wave(x,3+(j%3))+12+Math.sin(p.phase+t)*7;
      ctx.fillStyle='rgba(165,230,218,'+(.11+p.r*.22)+')';ctx.fillRect(x,y,4+p.size*12,1);
    }
    for(let j=0;j<9;j++){
      const p=this.particles[j],x=((p.r*w+t*(17+j*3))%(w+80))-40,y=h*(.66+(j%4)*.07)+Math.sin(t+p.phase)*8;
      ctx.fillStyle=j%2?'#8dd9cb88':'#e8c687a0';ctx.beginPath();ctx.ellipse(x,y,8+j%3*2,3.7,0,0,TAU);ctx.fill();ctx.beginPath();ctx.moveTo(x-7,y);ctx.lineTo(x-15,y-6);ctx.lineTo(x-15,y+6);ctx.closePath();ctx.fill();
    }
    for(let j=0;j<28;j++){
      const p=this.particles[j],x=p.r*w+Math.sin(t+p.phase)*8,y=h-(t*17*p.speed+p.phase*h*.17)%(h*.44);
      if(y>wave(x,1)){ctx.strokeStyle='#a6f4ec66';ctx.beginPath();ctx.arc(x,y,p.size*1.6,0,TAU);ctx.stroke();}
    }
  }
}
