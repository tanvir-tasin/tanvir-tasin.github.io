import {Match, team, same, step, key, route} from './engine.mjs';
import {cyan,pink,gold,white,ink,violet,tau,rect,path,circle,glow,star,stars,gem,text,gradient,backdrop} from './art.mjs';

const start={x:1,y:1}, exit={x:11,y:11};
const center=(p,i)=>[32+400*i+p.x*28,82+p.y*28];

function portal(c,x,y,r,color,t) {
  glow(c,x,y,r*2.3,color+'88');
  circle(c,x,y,r,ink);
  c.save();
  c.translate(x,y); c.rotate(t);
  for(let n=0;n<3;n++) {
    c.rotate(tau/3);
    c.beginPath(); c.arc(0,0,r,0,1.64);
    c.strokeStyle=color; c.lineWidth=r*.18; c.stroke();
  }
  star(c,0,0,r*.58,white);
  c.restore();
}

function bot(c,x,y,r,color) {
  glow(c,x,y,r*2,color+'99');
  rect(c,x-r,y-r,r*2,r*2,color,r*.54);
  rect(c,x-r*.78,y-r*.52,r*1.56,r*1.06,ink,r*.37);
  circle(c,x-r*.32,y,r*.16,white);
  circle(c,x+r*.32,y,r*.16,white);
}

export function cover(c){
  rect(c,0,0,800,500,gradient(c,0,500,'#180d42','#3b1965','#110c32'));
  stars(c,110);
  glow(c,400,250,340,'#8842ff55');
  c.save();
  c.translate(400,250);c.scale(1,.62);c.rotate(-Math.PI/4);
  const walls=[
    [-240,-240,240,-240,240,240,-240,240,-240,-240],
    [-240,-70,-95,-70,-95,-150,60,-150,60,-240],
    [145,-240,145,-60,65,-60,65,70,240,70],
    [-90,240,-90,75,-165,75], [0,240,0,155,135,155],[-170,-240,-170,-164]
  ];
  c.lineJoin='round';c.lineCap='round';
  for(const wall of walls) {
    c.save(); c.translate(-21,21);
    path(c,wall,'#100526',38);c.restore();
    path(c,wall,'#4a2799',40);
    path(c,wall,'#a087ff',30);
    path(c,wall,'#cfbeff',4);
  }
  for(const coords of [[-166,182,-166,5,-40,5],[199,-163,199,-15,115,-15]]){
    path(c,coords,coords[0]<0?cyan:pink,8);
  }
  c.restore();
  bot(c,222,300,32,cyan);bot(c,552,175,32,pink);
  gem(c,400,232,44);
}

export class Maze extends Match {
  constructor(...args) {
    super(...args);
    this.nextRound();
  }
  get hud(){return ['You '+this.round[0],'Best of 3','CPU '+this.round[1]];}
  nextRound() {
    this.layer=null;
    this.cells=new Set([key(start)]);
    const stack=[start];
    // Carve one connected maze with randomized depth-first search.
    while(stack.length) {
      const here=stack.at(-1);
      const choices=[];
      for(let d=0;d<4;d++) {
        const mid=step(here,d), p=step(mid,d);
        if(p.x>0&&p.x<12&&p.y>0&&p.y<12&&!this.cells.has(key(p))) choices.push([mid,p]);
      }
      if(!choices.length) {stack.pop(); continue;}
      const [mid,p]=choices[Math.floor(this.random()*choices.length)];
      this.cells.add(key(mid)); this.cells.add(key(p)); stack.push(p);
    }
    const legal=p=>this.cells.has(key(p));
    const candidates=[{x:11,y:1},{x:1,y:11},{x:5,y:7},{x:7,y:5}];
    this.prize=candidates[Math.floor(this.random()*candidates.length)];
    this.cpuPath=[...route(start,this.prize,legal),...route(this.prize,exit,legal)];
    this.trails=[[start],[start]];
    this.found=[false,false];
    this.delay=[.46,.33,.225][this.level];
    this.botTimer=[2.6,1.6,.85][this.level];
    this.walkTimer=0;
    this.queued=null;
    this.release();
  }
  turn(d) {this.queued=d;}
  advance(i,p) {
    const trail=this.trails[i];
    if(trail.length>1&&same(p,trail.at(-2))) trail.pop();
    else trail.push(p);
    if(!this.found[i] && same(p,this.prize)) {
      this.found[i]=true;
      this.trails[i]=[p];
      this.burst(...center(p,i),gold);
      if(i===0)this.sound('point');
    }
    if(this.found[i] && same(p,exit)) {
      this.round[i]++;
      if(this.round[i]===2) this.finish(i===0,'Relay score  '+this.round.join(' – '));
      else {
        this.sound('point');
        this.nextRound();
        this.message(i===0?'You take the round':'CPU takes the round',1.1);
      }
    }
  }
  tick(dt) {
    this.walkTimer-=dt; this.botTimer-=dt;
    if(this.walkTimer<=0) {
      const d=this.queued??Array.from(this.keys).at(-1);
      this.queued=null;
      if(d!==undefined) {
        const p=step(this.trails[0].at(-1),d);
        if(this.cells.has(key(p))) {
          this.walkTimer=.107;
          this.advance(0,p);
          if(this.end||this.wait) return;
        }
      }
    }
    if(this.botTimer<=0) {
      this.botTimer=this.delay;
      this.advance(1,this.cpuPath.shift());
    }
  }
  paint(c) {
    backdrop(c,this,ctx=>{
      rect(ctx,0,0,800,500,gradient(ctx,0,500,'#190f36','#0a0720'));
      for(let i=0;i<2;i++) {
        const x=18+i*400;
        glow(ctx,x+182,220,300,team[i]+'19');
        text(ctx,i?'CPU':'YOU',x+182,36,21,team[i]);
        rect(ctx,x-3,65,370,370,team[i]+'66',13);
        rect(ctx,x,68,364,364,ink,10);
        for(let col=0;col<13;col++) for(let row=0;row<13;row++) {
          if(this.cells.has(key({x:col,y:row}))) continue;
          const px=x+28*col,py=68+28*row;
          rect(ctx,px+1,py+1,26,26,'#453478',5);
          rect(ctx,px+1,py+1,26,21,'#6554ad',5);
          rect(ctx,px+4,py+2,20,2,'#9980ec',1);
        }
      }
    });
    for(let i=0;i<2;i++) {
      const trail=this.trails[i];
      if(!this.found[i]) gem(c,...center(this.prize,i),10+Math.sin(this.time*4));
      portal(c,...center(exit,i),10,this.found[i]?team[i]:violet,this.time*3);
      path(c,trail.flatMap(p=>center(p,i)),team[i]+'88',5);
      bot(c,...center(trail.at(-1),i),11,team[i]);
      text(c,this.found[i]?'Reach the portal':'Collect the gem',200+400*i,463,19,this.found[i]?team[i]:gold);
    }
  }
}
