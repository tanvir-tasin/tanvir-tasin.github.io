import * as circuit from './circuit.mjs';
import * as hockey from './hockey.mjs';
import * as maze from './maze.mjs';
import * as lightfall from './lightfall.mjs';

const games = {
  circuit: {
    Game:circuit.Circuit, cover:circuit.cover, pad:true,
    goal:'First to six points',
    help:'Steer the mint snake with arrows, WASD or swipes. Gems earn a point. Hitting a wall or either trail awards your opponent a point.'
  },
  hockey: {
    Game:hockey.Hockey, cover:hockey.cover,
    goal:'First to five goals',
    help:'Defend the left goal. Move the blue striker with the pointer, drag, or use arrows or WASD. Shoot through the pink opening on the right.'
  },
  maze: {
    Game:maze.Maze, cover:maze.cover, pad:true,
    goal:'Win two races',
    help:'You’re on the left. Use arrows, WASD, swipes or the direction pad to collect the gold gem, then reach the portal in the bottom right before the bot.'
  },
  lightfall: {
    Game:lightfall.Lightfall, cover:lightfall.cover,
    goal:'Survive 60 seconds',
    help:'Move horizontally with the pointer, drag, or use ← → or A/D. Chain gold stars for bonus points. Avoid pink mines. You have three lives.'
  }
};

const byId=id=>document.getElementById(id);
const modal=byId('arcade'), board=byId('game-board'), context=board.getContext('2d');
const hud=modal.querySelectorAll('.game-hud span');
const menu=modal.querySelector('.game-menu');
const start=byId('game-start'), pause=byId('game-pause'), restart=byId('game-restart');
const level=byId('game-level'), soundButton=byId('game-sound');
const records=new Map();
const tick=1/120;
let config, match, last, remaining, animation, swipe;
let audio, soundOn=false;

function sound(event) {
  if(!soundOn||!audio) return;
  const notes={
    tap:[280],point:[660,990],hit:[146,98],win:[440,554,660,880],loss:[392,330,261,196]
  }[event];
  notes.forEach((freq,i)=>{
    const oscillator=audio.createOscillator(), gain=audio.createGain();
    const t=audio.currentTime+i*.095;
    oscillator.type='sine';
    oscillator.frequency.value=freq;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.075,t+.007);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.145);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(t);oscillator.stop(t+.15);
  });
}
soundButton.hidden=!window.AudioContext;
soundButton.addEventListener('click',()=>{
  if(!audio) audio=new AudioContext();
  if(audio.state==='suspended') audio.resume();
  soundOn=!soundOn;
  soundButton.setAttribute('aria-pressed',String(soundOn));
  soundButton.textContent=soundOn?'Sound on':'Sound off';
  sound('point');
});

function record(completed=false) {
  const solo=modal.dataset.game==='lightfall';
  const key='tasin.arcade.'+modal.dataset.game+'.'+level.value;
  let value=records.get(key)??0;
  try { value=Math.max(value,Number(localStorage.getItem(key))||0); } catch { /* session only */ }
  if(completed) {
    value=solo?Math.max(value,match.score):value+Number(match.end.won);
    records.set(key,value);
    try {localStorage.setItem(key,String(value));} catch { /* private browsing */ }
  }
  byId('game-record').textContent=(solo?'Best score · ':'Matches won · ')+value;
}

function show(state) {
  modal.dataset.state=state;
  menu.hidden=state==='running';
  pause.hidden=state!=='running';
  restart.hidden=state!=='paused';
  byId('game-difficulty').hidden=state==='paused';
  if(state==='running') {
    board.focus({preventScroll:true});
    return;
  }
  const result=byId('game-result');
  result.textContent=state==='ready'?config.goal:state==='paused'?'Paused':
    match.end.won?(modal.dataset.game==='lightfall'?'Flight complete!':'You win!'):'Game over';
  if(state==='finished') {
    const detail=document.createElement('small');
    detail.textContent=match.end.detail;
    result.append(detail);
  }
  start.textContent=state==='ready'?'Start game':state==='paused'?'Resume':'Play again';
  record(state==='finished');
  if(modal.open) start.focus({preventScroll:true});
}

function updateHud() {
  const values=match.hud;
  hud.forEach((node,i)=>{if(node.textContent!==values[i]) node.textContent=values[i];});
}

// Keep the same logical coordinates for physics, touch and high-density displays.
function sizeBoard() {
  const width=board.getBoundingClientRect().width;
  const scale=Math.min(2,Math.max(1,width*(window.devicePixelRatio||1)/800));
  const pixels=Math.ceil(scale*100)*8;
  if(board.width===pixels) return;
  board.width=pixels;
  board.height=pixels*5/8;
  context.setTransform(pixels/800,0,0,pixels/800,0,0);
  match.layer=null;
}

function drawFrame(now) {
  if(!modal.open || modal.dataset.state!=='running') return;
  remaining+=Math.max(0,Math.min(.1,(now-last)/1000));
  last=now;
  while(remaining>=tick&&!match.end) {
    match.update(tick);
    remaining-=tick;
  }
  match.draw(context);
  updateHud();
  if(match.end) show('finished');
  else animation=requestAnimationFrame(drawFrame);
}

function play(fresh) {
  if(fresh) {
    match=new config.Game(Number(level.value),sound);
    match.message('Go!',.55);
    remaining=0;
  }
  show('running');
  sizeBoard();
  updateHud();
  match.draw(context);
  last=performance.now();
  animation=requestAnimationFrame(drawFrame);
}

function pauseGame() {
  if(!modal.open || modal.dataset.state!=='running') return;
  cancelAnimationFrame(animation);
  match.release();
  swipe=null;
  show('paused');
}

for (const card of document.querySelectorAll('.game-card')) {
  const id=card.dataset.game;
  const game=games[id];
  const canvas=card.querySelector('canvas');
  game.cover(canvas.getContext('2d'));
  card.addEventListener('click',()=>{
    config=game;
    modal.dataset.game=id;
    byId('game-title').textContent=card.querySelector('strong').textContent;
    board.setAttribute('aria-label',byId('game-title').textContent+' playing field');
    byId('game-guide').textContent=game.help;
    modal.querySelector('.dpad').hidden=!game.pad;
    match=new game.Game(Number(level.value),sound);
    context.drawImage(canvas,0,0);
    updateHud();
    show('ready');
    modal.showModal();
    modal.scrollTop=0;
    start.focus({preventScroll:true});
  });
}

start.addEventListener('click',()=>play(modal.dataset.state!=='paused'));
restart.addEventListener('click',()=>play(true));
pause.addEventListener('click',pauseGame);
level.addEventListener('change',()=>record());
byId('game-close').addEventListener('click',()=>modal.close());
modal.addEventListener('close',()=>{
  cancelAnimationFrame(animation);
  swipe=null;
  match=null;
  modal.dataset.state='closed';
});
window.addEventListener('blur',pauseGame);
window.addEventListener('resize',()=>{
  if(modal.open&&modal.dataset.state==='running') sizeBoard();
});
document.addEventListener('visibilitychange',()=>{ if(document.hidden) pauseGame(); });

const directions=new Map([
  ['ArrowRight',0],['KeyD',0],['ArrowDown',1],['KeyS',1],
  ['ArrowLeft',2],['KeyA',2],['ArrowUp',3],['KeyW',3]
]);
modal.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.target===level) return;
  const playing=modal.dataset.state==='running';
  if(event.code==='KeyP'||(event.code==='Space'&&event.target===board)) {
    event.preventDefault();
    if(!event.repeat) {
      if(playing) pauseGame();
      else if(modal.dataset.state==='paused') play(false);
    }
  } else if(playing&&directions.has(event.code)) {
    event.preventDefault();
    if(!event.repeat) match.direction(directions.get(event.code),true);
  }
});
modal.addEventListener('keyup',event=>{
  if(match&&directions.has(event.code)) match.direction(directions.get(event.code),false);
});
for(const button of modal.querySelectorAll('[data-dir]')) {
  const dir=Number(button.dataset.dir);
  button.addEventListener('pointerdown',event=>{
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    match.direction(dir,true);
  });
  button.addEventListener('lostpointercapture',()=>match?.direction(dir,false));
  button.addEventListener('click',event=>{
    if(event.detail===0&&match) {
      match.direction(dir,true);
      match.direction(dir,false);
    }
  });
}
function steer(event) {
  const {left,top,width,height}=board.getBoundingClientRect();
  match.pointer((event.clientX-left)*800/width,(event.clientY-top)*500/height);
}
board.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||modal.dataset.state!=='running') return;
  board.setPointerCapture(event.pointerId);
  if(config.pad) swipe={x:event.clientX,y:event.clientY};
  else steer(event);
});
board.addEventListener('pointermove',event=>{
  if(!event.isPrimary||modal.dataset.state!=='running') return;
  if(!config.pad) return steer(event);
  if(!swipe) return;
  const dx=event.clientX-swipe.x, dy=event.clientY-swipe.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<16) return;
  match.turn(Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3));
  swipe={x:event.clientX,y:event.clientY};
});
board.addEventListener('lostpointercapture',()=>{swipe=null;});
