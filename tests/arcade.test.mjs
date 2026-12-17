import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded} from '../games/art.mjs';
import {distance, key, same, step} from '../games/engine.mjs';
import {Circuit} from '../games/circuit.mjs';
import {Hockey} from '../games/hockey.mjs';
import {Maze} from '../games/maze.mjs';
import {Lightfall} from '../games/lightfall.mjs';

const silent=()=>{};
const dt=1/120;
function run(game, seconds) {
  for(let i=0;i<seconds*120&&!game.end;i++) game.update(dt);
}

test('Circuit ignores reversals, queues two turns, and awards a point on a crash',()=>{
  const game=new Circuit(1,silent,seeded(5));
  for(const d of [2,3,2]) game.direction(d,true);
  game.update(game.interval);
  assert.deepEqual(game.snakes[0][0],{x:6,y:5});
  game.update(game.interval);
  assert.deepEqual(game.snakes[0][0],{x:5,y:5});
  game.snakes[0][0]={x:0,y:5};
  const previous=game.round[1];
  game.update(game.interval);
  assert.equal(game.round[1],previous+1);
  assert.equal(game.snakes[0].length,5);
  run(game,60);
  assert.equal(game.end.won,false);
});

test('Circuit simultaneous sixth gems start sudden death only once',()=>{
  const game=new Circuit(1,silent,seeded(10));
  game.round=[5,5];
  game.gems=[{x:7,y:6},{x:22,y:11},{x:14,y:9}];
  game.bot=()=>2;
  game.update(game.interval);
  assert.deepEqual(game.round,[6,6]);
  assert.equal(game.snakes[0].length,6);
  assert.ok(game.wait>0);
  game.update(game.wait);
  game.gems=[{x:9,y:6},{x:5,y:3},{x:2,y:4}];
  game.update(game.interval);
  assert.equal(game.wait,0);
  game.update(game.interval);
  assert.equal(game.end.won,true);
  assert.deepEqual(game.round,[7,6]);
});

test('Hockey bounces off rails and mallets and only scores in goal openings',()=>{
  for(const side of [0,1]) {
    const game=new Hockey(1,silent,seeded(3));
    const shot={x:side?40:760,vx:side?-250:250,vy:0};
    game.puck={...shot,y:55};
    game.update(dt);
    assert.equal(game.puck.vx,-shot.vx);
    assert.deepEqual(game.round,[0,0]);
    game.puck={x:190,y:250,vx:-300,vy:0};
    game.update(dt);
    assert.ok(game.puck.vx>0);
    for(let i=1;i<=5;i++) {
      game.puck={...shot,y:250};
      game.update(dt);
      assert.equal(game.round[side],i);
      if(i<5) game.update(game.wait);
    }
    assert.equal(game.end.won,side===0);
  }
});

test('Hockey puck escapes corners and matches finish at every difficulty',()=>{
  for(const level of [0,1,2]) {
    const game=new Hockey(level,silent,seeded(50));
    game.puck={x:760,y:40,vx:200,vy:-200};
    run(game,1);
    assert.ok(distance(game.puck,{x:760,y:40})>35);
    for(let i=0;i<120*360&&!game.end;i++) {
      if(i%10===0) game.pointer(game.puck.x<375?game.puck.x:100,game.puck.y);
      game.update(dt);
      assert.ok(game.player.x<=366&&game.cpu.x>=434);
      assert.ok(Number.isFinite(game.puck.x+game.puck.y));
    }
    assert.equal(Math.max(...game.round),5);
  }
});

test('Maze generates legal paths via the prize, and the bot can finish both rounds',()=>{
  for(let seed=0;seed<100;seed++) {
    const game=new Maze(seed%3,silent,seeded(seed*931));
    let position={x:1,y:1};
    for(const next of game.cpuPath) {
      assert.ok(game.cells.has(key(next)));
      assert.equal(distance(position,next),1);
      position=next;
    }
    assert.ok(game.cpuPath.some(p=>same(p,game.prize)));
    assert.deepEqual(position,{x:11,y:11});
    run(game,150);
    assert.deepEqual(game.round,[0,2]);
    assert.equal(game.end.won,false);
  }
});

test('Maze player can win two new layouts with directional input',()=>{
  const game=new Maze(2,silent,seeded(374));
  for(let round=1;round<=2;round++) {
    if(game.wait) game.update(game.wait);
    const solution=game.cpuPath.slice();
    for(const next of solution) {
      const current=game.trails[0].at(-1);
      const direction=[0,1,2,3].find(d=>same(step(current,d),next));
      game.direction(direction,true);
      game.direction(direction,false);
      run(game,13/120);
    }
    assert.equal(game.round[0],round);
  }
  assert.equal(game.end.won,true);
});

test('Lightfall rewards streaks, gives brief protection and ends after three hits',()=>{
  const game=new Lightfall(1,silent,seeded(1));
  const drop=bad=>({x:game.x,y:game.y,bad,speed:200});
  game.drops=[drop(false),drop(false)];
  game.update(dt);
  assert.equal(game.score,22);
  for(const lives of [2,1,0]) {
    game.drops=[drop(true),drop(true)];
    game.update(dt);
    assert.equal(game.lives,lives);
    assert.equal(game.combo,0);
    run(game,1.4);
  }
  assert.equal(game.end.won,false);
});

test('Lightfall movement stays on screen and surviving a minute wins',()=>{
  const game=new Lightfall(2,silent,seeded(13));
  game.pointer(999,0);
  run(game,.5);
  assert.equal(game.x,761);
  game.direction(2,true);
  run(game,1.5);
  game.release();
  assert.equal(game.x,39);
  for(let i=0;i<60*120&&!game.end;i++) {
    const threat=game.drops.some(d=>d.bad&&Math.abs(d.x-game.x)<46&&d.y>330&&d.y<460);
    if(threat) game.pointer(game.x<400?700:100,0);
    game.update(dt);
  }
  assert.equal(game.clock,0);
  assert.equal(game.end.won,true);
});
