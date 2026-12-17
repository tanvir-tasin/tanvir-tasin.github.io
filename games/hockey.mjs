import { Match, distance } from './engine.mjs';
import { ice,pink,white,ink,tau,clamp,rect,circle,path,glow,gradient,backdrop } from './art.mjs';

const top=25, bottom=475, left=25, right=775, gap=94, radius=15, bat=34;
function table(c) {
  rect(c,0,0,800,500,'#060619');
  rect(c,left,top,750,450,gradient(c,0,500,'#121a40','#12102e','#151b3d'),24);
  for(let i=0;i<2;i++){
    c.save();
    if(i){c.translate(800,0); c.scale(-1,1);}
    const accent=i?pink:ice;
    glow(c,25,250,400,accent+'40');
    for(let k=0;k<2;k++) {
      c.save();
      if(k){c.translate(0,500); c.scale(1,-1);}
      c.shadowBlur=16; c.shadowColor=accent;
      path(c,[397,25,46,25,25,46,25,156],accent,6);
      path(c,[397,25,46,25,25,46,25,156],white,1.5);
      c.restore();
    }
    path(c,[25,156,25,344],accent+'88',3);
    for(let y=164;y<344;y+=11) path(c,[5,y,19,y-5],accent,2);
    c.beginPath(); c.arc(25,250,143,-Math.PI/2,Math.PI/2);
    c.strokeStyle=accent+'90'; c.lineWidth=3; c.stroke();
    path(c,[206,25,206,475],accent+'42',3);
    for(let y of [118,382]) {
      circle(c,205,y,48,accent+'55',3); circle(c,205,y,6,accent);
    }
    c.restore();
  }
  for(let x=45;x<770;x+=15) for(let y=40;y<=460;y+=15) circle(c,x,y,1.3,'#ffffff18');
  path(c,[400,25,400,475],'#c1befb6b',3);
  circle(c,400,250,87,'#c1befb80',3);
  circle(c,400,250,64,'#c1befb40',2);
  circle(c,400,250,9,'#c1befb');
}
function striker(c,x,y,r,color) {
  glow(c,x,y,r*2.25,color+'99');
  circle(c,x,y+7,r,ink);
  circle(c,x,y,r,gradient(c,y-r,y+r,white,color,color,'#341952'));
  circle(c,x,y,r*.78,'#10132b');
  circle(c,x,y,r*.7,color,2);
  circle(c,x,y-3,r*.51,gradient(c,y-r*.65,y+r*.5,white,color,'#352568'));
  circle(c,x,y-4,r*.5,color,2);
}
function disc(c,x,y,r) {
  glow(c,x,y,r*3,'#ffc04e88');
  circle(c,x,y+4,r,ink);
  circle(c,x,y,r,'#ffce60');
  circle(c,x,y,r*.73,'#22172c');
  circle(c,x,y,r*.43,white);
}
export function cover(c) {
  table(c);
  striker(c,215,325,68,ice);
  striker(c,599,150,68,pink);
  for(let i=16;i>0;i--) circle(c,416-i*8,247+i*3.8,30-i*1.3,'#ffda6525');
  disc(c,416,247,32);
}
function move(mallet,dx,dy,dt,side) {
  // Leave a puck-width lane at the rails so a striker can't pin a bank shot.
  const clearance=bat+radius*2+1;
  const x=clamp(mallet.x+dx*dt,side?400+bat:left+clearance,side?right-clearance:400-bat);
  const y=clamp(mallet.y+dy*dt,top+clearance,bottom-clearance);
  Object.assign(mallet,{vx:(x-mallet.x)/dt,vy:(y-mallet.y)/dt,x,y});
}

export class Hockey extends Match {
  constructor(...args) {
    super(...args);
    this.serve(-1);
  }
  get hud(){return ['You '+this.round[0],'First to 5','CPU '+this.round[1]];}
  serve(direction) {
    this.player={x:140,y:250,vx:0,vy:0};
    this.cpu={x:660,y:250,vx:0,vy:0};
    this.puck={x:400,y:250,vx:direction*265,vy:(this.random()-.5)*330};
    this.trail=[];
    this.target=null;
    this.reaction=0;
    this.anchor={x:400,y:250};
    this.confined=0;
  }
  point(side) {
    this.round[side]++;
    this.sound('point');
    this.burst(side?60:740,250,side?pink:ice,38);
    if(this.round[side]>=5) this.finish(side===0,'Goals  '+this.round.join(' – '));
    else {
      this.serve(side?-1:1);
      this.message(side?'CPU scores':'Goal!',1);
    }
  }
  hit(m) {
    const p=this.puck, d=distance(p,m);
    if(d>=bat+radius) return;
    const nx=d?(p.x-m.x)/d:(m===this.player?1:-1), ny=d?(p.y-m.y)/d:0;
    p.x=m.x+nx*(bat+radius+.1); p.y=m.y+ny*(bat+radius+.1);
    const approach=(p.vx-m.vx)*nx+(p.vy-m.vy)*ny;
    if(approach>=0) return;
    p.vx-=1.8*approach*nx;
    p.vy-=1.8*approach*ny;
    const speed=Math.hypot(p.vx,p.vy);
    if(speed>0) {
      const scale=clamp(speed,290,850)/speed;
      p.vx*=scale; p.vy*=scale;
    }
    if(approach < -80 && this.time-(this.lastHit??-1)>.075) {
      this.lastHit=this.time;
      this.sound('tap');
      this.burst(p.x,p.y,white,7);
    }
  }
  tick(dt) {
    const p=this.puck, a=this.player, b=this.cpu;
    const chase=(m,x,y,speed,side)=>{
      const scale=Math.min(1/dt,speed/Math.max(1,Math.hypot(x-m.x,y-m.y)));
      move(m,(x-m.x)*scale,(y-m.y)*scale,dt,side);
    };
    if (this.target) chase(a,Math.min(400-bat,this.target.x),this.target.y,790,0);
    else move(a,this.axis(0)*540,this.axis(1)*540,dt,0);
    this.reaction-=dt;
    if(this.reaction<=0) {
      const attack=p.x>440 && (p.vx<110 || p.x>610);
      const aim=attack?p.y:p.x>320?p.y+p.vy*.045:250;
      this.intent={x:attack?p.x+10:659,y:aim+Math.sin(this.time*4)*[55,35,16][this.level]};
      this.reaction=[.25,.17,.1][this.level];
    }
    chase(b,this.intent.x,this.intent.y,[240,330,410][this.level],1);
    this.trail.unshift({x:p.x,y:p.y});
    if(this.trail.length>15)this.trail.pop();
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    this.hit(a); this.hit(b);
    if(p.y<top+radius||p.y>bottom-radius) {
      p.vy=(p.y<250?1:-1)*Math.abs(p.vy);
      p.y=clamp(p.y,top+radius,bottom-radius);
    }
    if(p.x<left+radius||p.x>right-radius) {
      if(Math.abs(p.y-250)<gap-radius) return this.point(p.x>400?0:1);
      p.vx=(p.x<400?1:-1)*Math.abs(p.vx);
      p.x=clamp(p.x,left+radius,right-radius);
    }
    if(Math.abs(p.vx)<90) p.vx=p.vx<0?-90:90;
    // Re-serve without awarding a goal if two strikers trap the puck.
    this.confined+=dt;
    if(distance(p,this.anchor)>80) {
      this.anchor={x:p.x,y:p.y};
      this.confined=0;
    } else if(this.confined>1.5) {
      this.serve(this.random()<.5?-1:1);
      this.message('Face-off',.75);
    }
  }
  paint(c) {
    backdrop(c,this,table);
    this.trail.forEach((p,i)=>circle(c,p.x,p.y,14-i*.8,'#ffc86e23'));
    striker(c,this.player.x,this.player.y,bat,ice);
    striker(c,this.cpu.x,this.cpu.y,bat,pink);
    disc(c,this.puck.x,this.puck.y,radius);
  }
}
