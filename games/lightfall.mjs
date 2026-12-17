import {Match, distance} from './engine.mjs';
import {cyan,pink,gold,white,tau,clamp,seeded,circle,path,rect,glow,stars,star,gradient,backdrop} from './art.mjs';

function skyline(c) {
  const random=seeded(55);
  rect(c,0,0,800,500,gradient(c,0,500,'#100b30','#381655','#b32369','#ff8b5f'));
  stars(c,130,5);
  glow(c,400,314,320,'#ff6c6799');
  c.save();
  c.beginPath(); c.arc(400,310,166,0,tau);c.clip();
  const sun=gradient(c,145,440,'#ffed94','#ff846e','#f12979');
  rect(c,220,140,360,76,sun);
  for(let i=0;i<16;i++) rect(c,220,218+i*16,360,15-i*.82,sun);
  c.restore();
  for(let i=0;i<3;i++) {
    const color=['#632261','#321543','#130e31'][i];
    for(let x=0;x<800;){
      const w=17+random()*46;
      const y=360+40*i-random()*100+Math.sin(Math.PI*x/800)*54;
      rect(c,x,y,w,500-y,color);
      if(random()>.6) {
        rect(c,x+w*.4,y-14,w*.4,15,color);
        rect(c,x+w*.58,y-42,2,42,color);
        circle(c,x+w*.58,y-42,2,'#ff91af');
      }
      for(let j=x+5;j<x+w-5;j+=8) for(let k=y+6;k<500;k+=12) {
        if(random()>.75) rect(c,j,k,3,6,random()>.6?'#ffc06799':'#da75ff70');
      }
      x+=w-1;
    }
  }
  rect(c,0,0,800,500,gradient(c,0,500,'#12063120','#12063130','#12063185'));
}

function ship(c,x,y,scale,t) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  glow(c,0,12,60,'#32efff90');
  path(c,[-9,10,0,34+4*Math.sin(t*30),9,10],cyan);
  path(c,[-5,12,0,27,5,12],white);
  path(c,[-38,16,-10,-8,0,-29,11,-8,38,16,10,12,0,18,-10,12],'#080f35');
  path(c,[-35,12,-12,-14,0,-8,12,-14,35,12,11,7,0,12,-11,7],gradient(c,-20,12,white,cyan,'#2d7ddc'));
  path(c,[-10,11,0,-28,10,11,0,5],white);
  path(c,[-5,3,0,-17,5,3,0,0],'#35215d');
  path(c,[-35,13,-18,0,-15,10,0,15,15,10,18,0,35,13],cyan,2);
  c.restore();
}

function drop(c,p,s=1) {
  const {x,y,bad}=p;
  const color=bad?pink:gold;
  glow(c,x,y,32*s,color+'bb');
  path(c,[x,y-76*s,x,y],gradient(c,y-76*s,y,color+'00',color),3*s);
  if(bad) {
    star(c,x,y,22*s,'#ff305f',8);
    circle(c,x,y,13*s,'#480d37');
    circle(c,x,y,12*s,'#ff8aaa',2*s);
    for(const d of [-1,1])path(c,[x-5*s,y-5*s*d,x+5*s,y+5*s*d],white,2.2*s);
  } else {
    star(c,x,y,19*s,gold);
    star(c,x,y,10*s,white);
  }
}
export function cover(c) {
  skyline(c);
  for(const [x,y,bad] of [[107,125,0],[630,156,1],[514,92,0],[195,320,1],[688,338,0],[297,106,0],[403,200,0]]) drop(c,{x,y,bad},bad?1.65:1.45);
  ship(c,400,326,2.15,0);
}

export class Lightfall extends Match {
  constructor(...args) {
    super(...args);
    this.x=400;this.y=433;
    this.drops=[];
    this.clock=60;this.score=0;this.lives=3;this.combo=0;
    this.cooldown=0; this.spawnTimer=.25;
  }
  get hud() { return [this.score+' pts',Math.ceil(this.clock)+' sec','♥ '.repeat(this.lives).trim()||'0 lives']; }
  tick(dt) {
    this.clock=Math.max(0,this.clock-dt);
    this.cooldown=Math.max(0,this.cooldown-dt);
    const delta=this.target?clamp(this.target.x-this.x,-780*dt,780*dt):this.axis(0)*560*dt;
    this.x=clamp(this.x+delta,39,761);
    this.spawnTimer-=dt;
    if(this.spawnTimer<=0) {
      const progress=1-this.clock/60;
      this.spawnTimer=[.46,.38,.32][this.level]-progress*.12;
      const x=45+this.random()*710;
      const bad=this.random()<[.22,.29,.36][this.level];
      const speed=[150,190,230][this.level]+progress*125;
      if (!this.drops.some(p=>p.y<100&&Math.abs(p.x-x)<80))
        this.drops.push({x,y:-20,bad,speed});
    }
    this.drops=this.drops.filter(p=>{
      p.y+=p.speed*dt;
      if(Math.abs(p.x-this.x)<(p.bad?34:45) && Math.abs(p.y-this.y)<(p.bad?22:29)) {
        if(p.bad) {
          if(this.cooldown===0) {
            this.lives--;
            this.combo=0;
            this.cooldown=1.35;
            this.burst(this.x,this.y,pink,36);
            this.sound('hit');
          }
        } else {
          this.score+=10+Math.min(this.combo,10)*2;
          this.combo++;
          this.burst(p.x,p.y,gold);
          this.sound('point');
        }
        return false;
      }
      if(p.y>520 && !p.bad) this.combo=0;
      return p.y<=520;
    });
    if(!this.lives||!this.clock) this.finish(this.lives>0,this.score+' points · '+Math.floor(60-this.clock)+' seconds survived');
  }
  paint(c) {
    backdrop(c,this,skyline);
    for(let i=0;i<62;i++) {
      const x=(i*137)%810, y=(i*113+this.time*(120+i%6*35))%550;
      path(c,[x,y,x,y-20-(i%4)*6],'#ffffff35',1.4);
    }
    for(const p of this.drops) drop(c,p);
    if(this.cooldown>0) circle(c,this.x,this.y,41,cyan,3);
    ship(c,this.x,this.y,1,this.time);
    if(this.combo>=2) {
      c.font='bold 22px monospace';
      c.fillStyle=gold; c.textAlign='left';c.fillText('STREAK '+this.combo,24,36);
    }
  }
}
