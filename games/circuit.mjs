import {Match, team, step, same, key, route} from './engine.mjs';
import {cyan,pink,gold,white,ink,rect,path,circle,glow,grid,gem,gradient,backdrop} from './art.mjs';

const cell=25;
const inside = p => p.x>=0 && p.x<30 && p.y>=0 && p.y<18;
const center = p => [37.5+p.x*cell,37.5+p.y*cell];

function scenery(c) {
  rect(c,0,0,800,500,gradient(c,0,500,'#071329','#080c1d','#190e2a'));
  glow(c,75,160,430,'#007f855a');
  glow(c,760,350,400,'#93146150');
  grid(c,cell,'#8eabff20');
  for(let x=25;x<800;x+=100) for(let y=25;y<490;y+=100) circle(c,x,y,2,'#b9d6f658');
  rect(c,24,24,752,452,'#c7dcff65',12,2);
  for(let i=0;i<4;i++) {
    c.save(); c.translate(i%2?776:24,i<2?24:476);
    c.scale(i%2?-1:1,i<2?1:-1);
    path(c,[0,48,0,10,10,0,70,0],team[i%2],5);
    c.restore();
  }
}

function serpent(c,coords,dir,color,size) {
  c.save();
  c.lineJoin='round'; c.lineCap='round';
  c.shadowColor=color; c.shadowBlur=size*.75;
  path(c,coords,color,size);
  c.shadowBlur=0;
  path(c,coords,'#0b103e40',size*.7);
  path(c,coords,'#ffffffa8',size*.15);
  c.translate(coords[0],coords[1]); c.rotate(dir*Math.PI/2);
  rect(c,-size*.67,-size*.68,size*1.5,size*1.36,color,size*.45);
  for(const sign of [-1,1]) {
    circle(c,size*.34,sign*size*.31,size*.22,ink);
    circle(c,size*.40,sign*size*.26,size*.08,white);
  }
  c.restore();
}

export function cover(c) {
  scenery(c);
  serpent(c,[330,250,238,250,238,125,93,125,93,369,195,369],0,cyan,46);
  serpent(c,[470,250,562,250,562,374,705,374,705,125,611,125],2,pink,46);
  gem(c,400,250,36);
  gem(c,350,85,14);
  gem(c,470,417,14);
}

export class Circuit extends Match {
  constructor(...args) {
    super(...args);
    this.spawn();
    this.interval=[.19,.156,.129][this.level];
  }
  spawn() {
    this.snakes=[0,1].map(i=>Array.from({length:5},(_,k)=>({x:i?23+k:6-k,y:i?11:6})));
    this.dir=[0,2];
    this.queue=[];
    this.timer=0;
    this.gems=[{x:11,y:6},{x:18,y:11},{x:14,y:9}];
  }
  get hud(){ return ['You '+this.round[0], Math.min(...this.round)>=6?'Next point wins':'First to 6', 'CPU '+this.round[1]]; }
  turn(d) {
    const last=this.queue.at(-1)??this.dir[0];
    if (this.queue.length<2 && d%2!==last%2) this.queue.push(d);
  }
  bot() {
    const head=this.snakes[1][0];
    const blocked=new Set(this.snakes.flat().map(key));
    const legal=p=>inside(p)&&!blocked.has(key(p));
    const choices=[0,1,2,3].filter(d=>legal(step(head,d)));
    if (!choices.length) return this.dir[1];
    const safe=choices.filter(d=>!same(step(head,d),step(this.snakes[0][0],this.dir[0])));
    const moves=safe.length?safe:choices;
    if (this.random()<[.42,.23,.08][this.level]) return moves[Math.floor(this.random()*moves.length)];
    const paths=this.gems.map(g=>route(head,g,legal)).filter(p=>p.length).sort((a,b)=>a.length-b.length);
    for (const p of paths) {
      const dir=moves.find(d=>same(step(head,d),p[0]));
      if(dir!==undefined) return dir;
    }
    return moves[0];
  }
  newGem() {
    const occupied=new Set([...this.gems,...this.snakes.flat()].map(key));
    const free=[];
    for(let x=1;x<29;x++) for(let y=1;y<17;y++) if(!occupied.has(key({x,y}))) free.push({x,y});
    this.gems.push(free[Math.floor(this.random()*free.length)]);
  }
  tick(dt) {
    this.timer+=dt;
    if(this.timer<this.interval) return;
    this.timer-=this.interval;
    const previous=this.round[0];
    this.dir[0]=this.queue.shift()??this.dir[0];
    this.dir[1]=this.bot();
    const heads=this.snakes.map((body,i)=>step(body[0],this.dir[i]));
    const occupied=new Set(this.snakes.flat().map(key));
    const crashes=heads.map(p=>!inside(p)||occupied.has(key(p))||same(...heads));
    if(crashes.some(Boolean)) {
      crashes.forEach((crashed,i)=>{
        if(crashed) this.burst(...center(this.snakes[i][0]),team[i]);
      });
      if (crashes[0]!==crashes[1]) this.round[crashes[0]?1:0]++;
      this.sound('hit');
      this.spawn();
      this.message(crashes[0]===crashes[1]?'Clash · No point':crashes[0]?'CPU +1':'You +1',1.05);
    } else {
      heads.forEach((h,i)=>{
        const body=this.snakes[i];
        body.unshift(h);
        const hit=this.gems.findIndex(g=>same(g,h));
        if(hit<0) body.pop();
        else {
          this.gems.splice(hit,1);
          this.round[i]++;
          this.burst(...center(h),gold);
          this.sound('point');
        }
      });
      while(this.gems.length<3) this.newGem();
    }
    if(Math.max(...this.round)>=6) {
      if(this.round[0]!==this.round[1]) this.finish(this.round[0]>this.round[1],'Circuit score  '+this.round.join(' – '));
      else if(previous!==this.round[0]) this.message('Tied · Next point wins',1);
    }
  }
  paint(c) {
    backdrop(c,this,scenery);
    for(const g of this.gems) gem(c,...center(g),10+Math.sin(this.time*4)*1.5);
    this.snakes.forEach((body,i)=>serpent(c,body.flatMap(center),this.dir[i],team[i],17));
  }
}
