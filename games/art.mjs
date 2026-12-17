// All coordinates are in an 800 × 500 arena.
export const cyan = '#55f9e4', pink = '#ff568f', ice = '#67caff', gold = '#ffcd65';
export const white = '#fcfbff', ink = '#080818', violet = '#a894ff';
export const tau = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function rect(c, x, y, w, h, color, radius = 0, stroke = 0) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  finish(c, color, stroke);
}

function finish(c, color, stroke) {
  if (stroke) {
    c.lineWidth = stroke;
    c.strokeStyle = color;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}

export function circle(c, x, y, r, color, stroke = 0) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  finish(c, color, stroke);
}

export function path(c, coords, color, stroke = 0) {
  c.beginPath();
  for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i+1]);
  if (!stroke) c.closePath();
  finish(c, color, stroke);
}

export function text(c, value, x, y, size, color = white, align = 'center') {
  c.font = 'bold ' + size + 'px Archivo, sans-serif';
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(value, x, y);
}

export function gradient(c, y1, y2, ...colors) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1), color));
  return g;
}

export function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0,7)+'00');
  c.fillStyle = g;
  c.fillRect(x-r, y-r, 2*r, 2*r);
}

export function star(c, x, y, r, color, points = 4) {
  const vertices = [];
  for (let i=0; i<points*2; i++) {
    const a = i*Math.PI/points;
    const d = i%2 ? r*.36 : r;
    vertices.push(x+d*Math.sin(a),y-d*Math.cos(a));
  }
  path(c, vertices, color);
}

export function stars(c, count, seed = 92) {
  const rand = seeded(seed);
  for (let i=0; i<count; i++) {
    const x = rand()*800, y = rand()*500;
    if (i%16 === 0) star(c,x,y,2+rand()*4,'#ffffffbb');
    else circle(c,x,y,.45+rand()*1.2,'#ffffff88');
  }
}

export function grid(c, step, color, x0=0, y0=0) {
  c.beginPath();
  for (let x=x0; x<800; x+=step) { c.moveTo(x,0); c.lineTo(x,500); }
  for (let y=y0; y<500; y+=step) { c.moveTo(0,y); c.lineTo(800,y); }
  c.strokeStyle=color; c.lineWidth=1; c.stroke();
}

export function gem(c, x, y, r, color = gold) {
  glow(c,x,y,r*2.6,color+'73');
  path(c,[x,y-r*1.25,x+r,y,x,y+r*1.25,x-r,y],color);
  path(c,[x,y-r*1.25,x+r,y,x,y-.25*r,x-r,y],white);
  path(c,[x,y-.25*r,x+r,y,x,y+r*1.25],'#16094465');
}

// Paint static scenery once per game or round, including the city and maze walls.
export function backdrop(c, game, paint) {
  if (!game.layer) {
    const layer = c.canvas.ownerDocument ? document.createElement('canvas') : new c.canvas.constructor(800,500);
    layer.width=c.canvas.width; layer.height=c.canvas.height;
    const bg=layer.getContext('2d');
    bg.scale(layer.width/800,layer.height/500);
    paint(bg);
    game.layer=layer;
  }
  c.drawImage(game.layer,0,0,800,500);
}
