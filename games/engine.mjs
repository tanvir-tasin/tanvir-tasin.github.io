import { cyan, pink, white, tau, clamp, circle, text } from './art.mjs';

export const directions = [[1,0],[0,1],[-1,0],[0,-1]];
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export const same = (a,b) => a.x===b.x && a.y===b.y;
export const key = p => p.y*100+p.x;
export function step(p, d) {
  return {x:p.x+directions[d][0],y:p.y+directions[d][1]};
}

// Breadth-first search for the shortest legal path, excluding the start cell.
export function route(start, target, legal) {
  const queue=[start], parent=new Map([[key(start),null]]);
  for (let i=0; i<queue.length; i++) {
    const p=queue[i];
    if (same(p,target)) {
      const result=[];
      for (let q=p; parent.get(key(q)); q=parent.get(key(q))) result.push(q);
      return result.reverse();
    }
    for (let d=0; d<4; d++) {
      const next=step(p,d);
      if (!parent.has(key(next)) && legal(next)) {
        parent.set(key(next),p);
        queue.push(next);
      }
    }
  }
  return [];
}

export class Match {
  constructor(level, sound, random=Math.random) {
    this.level=level;
    this.sound=sound;
    this.random=random;
    this.time=0;
    this.particles=[];
    this.keys=new Set();
    this.end=null;
    this.notice='';
    this.wait=0;
    this.round=[0,0];
  }
  release() {
    this.keys.clear();
    this.target=null;
  }
  direction(d, down) {
    this.keys.delete(d);
    if (down) {
      this.keys.add(d);
      this.target=null;
      this.turn?.(d);
    }
  }
  axis(axis) {
    return Number(this.keys.has(axis))-Number(this.keys.has(axis+2));
  }
  pointer(x,y) { this.target={x,y}; }
  message(label, duration) {
    this.notice=label;
    this.wait=duration;
  }
  finish(won, detail) {
    this.end={won, detail};
    this.sound(won?'win':'loss');
  }
  burst(x,y,color,count=20) {
    for (let i=0; i<count; i++) {
      const a=this.random()*tau, speed=35+this.random()*170;
      this.particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.32+this.random()*.3,color});
    }
  }
  update(dt) {
    if (this.end) return;
    this.time+=dt;
    for (const p of this.particles) {
      p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt;
    }
    this.particles=this.particles.filter(p=>p.life>0);
    if (this.wait>0) {
      this.wait=Math.max(0,this.wait-dt);
      return;
    }
    this.tick(dt);
  }
  draw(c) {
    c.save();
    c.lineJoin='round'; c.lineCap='round';
    this.paint(c);
    for (const p of this.particles) {
      c.globalAlpha=clamp(p.life*3,0,1);
      circle(c,p.x,p.y,1+p.life*4,p.color);
    }
    c.globalAlpha=1;
    if (this.wait>0 && this.notice) {
      c.shadowColor='#06041c'; c.shadowBlur=10;
      text(c,this.notice,400,250,36,white);
    }
    c.restore();
  }
}
export const team = [cyan,pink];
