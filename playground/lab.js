'use strict';

// Fit the same experiment into the portfolio without a second scrollbar.
const hostFrame = window.frameElement;
if (hostFrame?.classList.contains('lab-frame')) {
  document.body.classList.add('embedded');
  const fitLab = () => {
    hostFrame.style.height = Math.ceil(document.body.getBoundingClientRect().height) + 'px';
  };
  fitLab();
  if ('ResizeObserver' in window) new ResizeObserver(fitLab).observe(document.body);
  else window.addEventListener('resize', fitLab);
}

const byId = id => document.getElementById(id);
const pink = '#ff7799';
const purple = '#b09aff';
const rates = [.001, .005, .01, .05, .15, .4, 1];
const patterns = [...document.querySelectorAll('[data-set]')];
const map = byId('map');
const field = document.createElement('canvas');
field.width = field.height = 90;
const fieldCtx = field.getContext('2d');
const pixels = fieldCtx.createImageData(field.width, field.height);
const probe = { x: .35, y: .25 };
let dataset = 'rings';
let view = 'train';
let tool = 'inspect';
let trainSet, testSet, weights, hidden, activation;
let snapshots, cursor;
let pinned = null;
let drawing = null;
const strokes = [];
let running = false;
let frame;
const limit = 500;
const percent = v => (v*100).toFixed(1) + '%';
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const rate = () => rates[byId('rate').value];

// Reproducible data and initialization allow comparisons between runs.
function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function samples(kind, count, noise, seed) {
  const rand = generator(seed);
  const jitter = () => (rand() + rand() + rand() - 1.5) * noise;
  return Array.from({ length: count }, (_, i) => {
    const label = i % 2;
    const side = label ? 1 : -1;
    let x, y;
    if (kind === 'rings') {
      const r = (label ? .29 : .75) + .16 * (rand() - .5);
      const a = rand() * 2 * Math.PI;
      x = r * Math.cos(a);
      y = r * Math.sin(a);
    } else if (kind === 'moons') {
      const angle = rand() * Math.PI;
      x = side * (.31 + .56 * Math.cos(angle));
      y = side * (.21 - .83 * Math.sin(angle));
    } else {
      x = side * (.12 + .7 * rand());
      y = (rand() - .5) * 1.7;
      if (kind === 'xor') {
        const quadrant = rand() > .5 ? 1 : -1;
        x *= quadrant;
        y = -quadrant * (.12 + .7 * rand());
      }
    }
    const bound = v => Math.min(.97, Math.max(-.97, v + jitter()));
    return { x: bound(x), y: bound(y), label };
  });
}

// Each hidden unit stores [x weight, y weight, bias, output weight].
// The final parameter is the output bias. Return a logit for stable loss.
function forward(x, y) {
  let z = weights[weights.length - 1];
  for (let j = 0; j < hidden.length; j++) {
    const k = 4 * j;
    const input = weights[k] * x + weights[k+1] * y + weights[k+2];
    const h = activation === 'relu' ? Math.max(0, input) : Math.tanh(input);
    hidden[j] = h;
    z += weights[k+3] * h;
  }
  return z;
}

function probability(x, y) {
  return 1 / (1 + Math.exp(-forward(x, y)));
}

function evaluate(points) {
  let sum = 0, correct = 0;
  for (const {x, y, label} of points) {
    const z = forward(x, y);
    sum += Math.max(z, 0) - label * z + Math.log1p(Math.exp(-Math.abs(z)));
    if (Number(z >= 0) === label) correct++;
  }
  return {loss: sum / points.length, accuracy: correct / points.length};
}

function record() {
  const train = evaluate(trainSet);
  const test = evaluate(testSet);
  snapshots.push({weights: weights.slice(), loss: train.loss,
                  testLoss: test.loss, accuracy: test.accuracy});
  cursor = snapshots.length - 1;
}

function epoch() {
  // Seed each shuffle by epoch so rewinding and resuming is reproducible.
  const random = generator(4801 + cursor);
  const shuffled = trainSet.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const grad = new Float64Array(weights.length);
  const batch = 16;
  for (let i = 0; i < trainSet.length; i += batch) {
    grad.fill(0);
    const end = Math.min(i + batch, shuffled.length);
    for (let n = i; n < end; n++) {
      const {x, y, label} = shuffled[n];
      const error = probability(x, y) - label;
      grad[grad.length - 1] += error;
      for (let j = 0; j < hidden.length; j++) {
        const k = 4 * j;
        const h = hidden[j];
        const slope = activation === 'relu' ? Number(h > 0) : 1 - h * h;
        const delta = error * weights[k+3] * slope;
        grad[k] += x * delta;
        grad[k+1] += y * delta;
        grad[k+2] += delta;
        grad[k+3] += error * h;
      }
    }
    const scale = rate() / (end - i);
    for (let k = 0; k < weights.length; k++) weights[k] -= scale * grad[k];
  }
  record();
}

function dot(ctx, px, py, r, label) {
  ctx.beginPath();
  if (label) {
    ctx.arc(px, py, r, 0, 2 * Math.PI);
  } else {
    ctx.moveTo(px, py - r);
    ctx.lineTo(px + r, py);
    ctx.lineTo(px, py + r);
    ctx.lineTo(px - r, py);
    ctx.closePath();
  }
  ctx.fillStyle = label ? pink : purple;
  ctx.fill();
  ctx.lineWidth = r * .25;
  ctx.strokeStyle = '#11091e';
  ctx.stroke();
}

const plot = document.createElement('canvas');
plot.width = plot.height = map.width;
function drawField() {
  const n = field.width;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const p = probability((col + .5) * 2 / n - 1, 1 - (row + .5) * 2 / n);
      const k = (row * n + col) * 4;
      pixels.data[k] = 42 + 109 * p;
      pixels.data[k+1] = 27 + 10 * p;
      pixels.data[k+2] = 130 - 59 * p;
      pixels.data[k+3] = 255;
    }
  }
  fieldCtx.putImageData(pixels, 0, 0);
  const ctx = plot.getContext('2d');
  const w = plot.width;
  ctx.drawImage(field, 0, 0, w, w);
  ctx.strokeStyle = '#ffffff20';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 10; i++) {
    const v = i * w / 10;
    ctx.beginPath();
    ctx.moveTo(v, 0); ctx.lineTo(v, w);
    ctx.moveTo(0, v); ctx.lineTo(w, v);
    ctx.stroke();
  }
  // Find the zero-logit contour by interpolating sign changes in each cell.
  const cells = 64;
  const logits = new Float64Array((cells + 1) ** 2);
  for (let j = 0; j <= cells; j++) {
    for (let i = 0; i <= cells; i++) logits[j*(cells+1)+i] = forward(2*i/cells-1, 1-2*j/cells);
  }
  const corners = [[0,0],[1,0],[1,1],[0,1]];
  ctx.beginPath();
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      let start = true;
      for (let a = 0; a < 4; a++) {
        const [x1,y1] = corners[a], [x2,y2] = corners[(a+1)%4];
        const v1 = logits[(j+y1)*(cells+1)+i+x1], v2 = logits[(j+y2)*(cells+1)+i+x2];
        if ((v1 < 0) === (v2 < 0)) continue;
        const t = v1 / (v1 - v2);
        const x = (i+x1+t*(x2-x1)) * w / cells;
        const y = (j+y1+t*(y2-y1)) * w / cells;
        if (start) ctx.moveTo(x,y);
        else ctx.lineTo(x,y);
        start = !start;
      }
    }
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();
  const points = view === 'train' ? trainSet : testSet;
  for (const point of points) {
    const x = (1+point.x)*w/2, y = (1-point.y)*w/2;
    if (view === 'test' && Number(forward(point.x, point.y) >= 0) !== point.label) {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, 2*Math.PI);
      ctx.strokeStyle = '#ffda76';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    dot(ctx, x, y, view === 'test' ? 10 : 8, point.label);
  }
}

function inspect() {
  const ctx = map.getContext('2d');
  const x = (probe.x+1)*map.width/2, y = (1-probe.y)*map.height/2;
  ctx.drawImage(plot,0,0);
  ctx.beginPath();
  ctx.arc(x,y,17,0,2*Math.PI);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  const p = probability(probe.x, probe.y);
  byId('prob-pink').textContent = percent(p);
  byId('prob-purple').textContent = percent(1-p);
  byId('prob-bar').style.width = percent(p);
  const selected = Number(byId('neuron').value);
  const net = byId('network').getContext('2d');
  net.clearRect(0,0,540,340);
  const input = [[40,110,probe.x],[40,230,probe.y]];
  const layer = Array.from(hidden, (v,i) => [270, 170+(i-(hidden.length-1)/2)*Math.min(66,300/hidden.length), v]);
  const output = [500,170,2*p-1];
  function edge(a,b,value,unit) {
    net.globalAlpha = selected < 0 || selected === unit ? 1 : .17;
    net.strokeStyle = value >= 0 ? '#ff779990' : '#b09aff90';
    net.lineWidth = .7 + Math.min(5,Math.abs(value)*1.65);
    net.beginPath(); net.moveTo(a[0],a[1]); net.lineTo(b[0],b[1]); net.stroke();
  }
  layer.forEach((node,i) => {
    input.forEach((a,j) => edge(a,node,weights[4*i+j],i));
    edge(node,output,weights[4*i+3],i);
  });
  net.globalAlpha = 1;
  if (selected >= 0) {
    const [cx,cy,v] = layer[selected];
    net.beginPath();
    net.arc(cx,cy, Math.min(26,155/hidden.length),0,2*Math.PI);
    net.strokeStyle = '#ffda76'; net.lineWidth = 3; net.stroke();
    const k = 4 * selected;
    byId('network-note').textContent = 'Activation ' + v.toFixed(2) + ' · Input weights ' +
      weights[k].toFixed(2) + ', ' + weights[k+1].toFixed(2) + ' · Bias ' + weights[k+2].toFixed(2);
  } else {
    byId('network-note').textContent = 'Select a hidden neuron to inspect its weights and activation.';
  }
  for (const node of [...input,...layer,output]) {
    const [cx,cy,v] = node;
    net.beginPath();
    net.arc(cx,cy,layer.includes(node) ? Math.min(18,120/hidden.length) : 22,0,Math.PI*2);
    net.fillStyle = '#130f23'; net.fill();
    net.globalAlpha = .15+.85*Math.min(1,Math.abs(v));
    net.fillStyle = v >= 0 ? pink : purple;
    net.fill(); net.globalAlpha = 1;
    net.strokeStyle = '#f5edff'; net.lineWidth = 2.5; net.stroke();
  }
}

function chartSpan() {
  return Math.max(snapshots.length - 1, pinned?.epoch ?? 0, 1);
}

function showLoss(index) {
  const data = snapshots[index];
  byId('loss-values').textContent = 'Epoch ' + index + ' · ' +
    (data ? data.loss.toFixed(3) + ' / ' + data.testLoss.toFixed(3) : '— / —') +
    (pinned?.curve[index] !== undefined ? ' / ' + pinned.curve[index].toFixed(3) : '');
}

function drawChart() {
  const ctx = byId('chart').getContext('2d');
  const end = chartSpan();
  const ceiling = Math.max(.1, ...snapshots.map(s => Math.max(s.loss,s.testLoss)), ...(pinned?.curve ?? []));
  const x = i => 6 + 628*i/end;
  const y = loss => 194 - 184*loss/ceiling;
  ctx.clearRect(0,0,640,204);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff24';
  for (let i=0; i<=4; i++) {
    ctx.beginPath(); ctx.moveTo(6,10+i*46); ctx.lineTo(634,10+i*46); ctx.stroke();
  }
  function curve(values, color, dashed = false) {
    ctx.strokeStyle = color;
    ctx.lineWidth = dashed ? 3 : 4;
    ctx.setLineDash(dashed ? [9,8] : []);
    ctx.beginPath();
    values.forEach((v,i) => ctx.lineTo(x(i), y(v)));
    ctx.stroke();
    ctx.setLineDash([]);
    if (dashed) return;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x(cursor),y(values[cursor]),6,0,Math.PI*2); ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x(cursor),0); ctx.lineTo(x(cursor),204);
  ctx.strokeStyle = '#ffffff99'; ctx.stroke();
  if (pinned) curve(pinned.curve, '#ffffffaa', true);
  curve(snapshots.map(s => s.loss), pink);
  curve(snapshots.map(s => s.testLoss), purple);
  byId('chart-end').textContent = snapshots.length > 1 || pinned ? '0 – ' + end : 'Epoch 0';
  byId('chart-marker').hidden = true;
  showLoss(cursor);
}

function fillSlider(input) {
  const fraction = (input.value-input.min) / (input.max-input.min || 1);
  input.style.setProperty('--fill', percent(fraction));
}

function render() {
  const snapshot = snapshots[cursor];
  byId('epoch').textContent = cursor;
  byId('accuracy').textContent = percent(snapshot.accuracy);
  byId('loss').textContent = snapshot.loss.toFixed(4);
  const timeline = byId('timeline');
  timeline.max = snapshots.length-1;
  timeline.value = cursor;
  timeline.disabled = snapshots.length === 1;
  timeline.setAttribute('aria-valuetext', 'Epoch ' + cursor + ' of ' + timeline.max);
  fillSlider(timeline);
  byId('pin').disabled = cursor === 0;
  byId('pin').textContent = pinned ? 'Repin' : 'Pin run';
  byId('baseline').hidden = byId('pin-key').hidden = !pinned;
  if (pinned) {
    const diff = (snapshot.accuracy - pinned.accuracy)*100;
    byId('reference').textContent = 'Pinned · ' + percent(pinned.accuracy) + ' at epoch ' + pinned.epoch;
    const units = pinned.units === 1 ? ' neuron' : ' neurons';
    byId('delta').textContent = pinned.units + units + ' · ' + pinned.activation + ' · ' +
      (diff > 0 ? '+' : '') + diff.toFixed(1) + ' percentage points';
  }
  drawChart();
  drawField();
  inspect();
}

function stop(state) {
  cancelAnimationFrame(frame);
  running = false;
  byId('state').textContent = state;
  byId('train').classList.remove('running');
  byId('train').textContent = state === 'Complete' ? '↻ Retrain' : '▶ Train';
  byId('step').disabled = state === 'Complete';
}

function reset() {
  stop('Ready');
  const noise = Number(byId('noise').value)/100;
  const width = Number(byId('width').value);
  activation = byId('activation').value;
  byId('level').textContent = Math.round(100*noise)+'%';
  byId('units').textContent = width;
  byId('shape').textContent = '2 → '+width+' → 1';
  byId('comparison').textContent = '';
  byId('undo').disabled = strokes.length === 0;
  trainSet = samples(dataset,160,noise,798).concat(strokes.flat());
  testSet = samples(dataset,80,noise,2143);
  byId('sample-count').textContent = trainSet.length;
  const random = generator(79);
  hidden = new Float64Array(width);
  weights = Float64Array.from({length:4*width+1},()=>random()*2-1);
  snapshots = [];
  const neuron = byId('neuron');
  neuron.replaceChildren(new Option('All neurons', '-1'));
  for (let i=0; i<width; i++) neuron.add(new Option('Neuron '+(i+1),String(i)));
  document.querySelectorAll('input[type=range]').forEach(fillSlider);
  record();
  render();
}

function trainSteps(n) {
  snapshots.length = cursor + 1;
  for (let i=0; i<n && cursor<limit; i++) epoch();
  render();
  if (cursor === limit) stop('Complete');
}

function review(index) {
  cursor = clamp(index, 0, snapshots.length-1);
  stop(cursor === limit ? 'Complete' : 'Paused');
  weights.set(snapshots[cursor].weights);
  render();
}

byId('train').onclick = () => {
  if (running) return stop('Paused');
  if (cursor === limit) reset();
  running = true;
  byId('state').textContent = 'Training';
  byId('train').textContent = 'Ⅱ Pause';
  byId('train').classList.add('running');
  let last = 0;
  function run(now) {
    if (now-last >= 65) {
      trainSteps(Number(byId('pace').value));
      last = now;
    }
    if (running) frame = requestAnimationFrame(run);
  }
  frame = requestAnimationFrame(run);
};
byId('step').onclick = () => { stop('Paused'); trainSteps(1); };
byId('reset').onclick = reset;
byId('width').oninput = reset;
byId('activation').onchange = reset;
byId('rate').oninput = () => {
  byId('speed').textContent = rate();
  byId('rate').setAttribute('aria-valuetext',String(rate()));
  fillSlider(byId('rate'));
};
byId('timeline').oninput = event => review(Number(event.target.value));
const chart = byId('chart');
function chartIndex(event) {
  const rect = chart.getBoundingClientRect();
  const t = ((event.clientX-rect.left)/rect.width*640 - 6)/628;
  return Math.round(clamp(t, 0, 1)*chartSpan());
}
chart.onpointerdown = event => review(chartIndex(event));
chart.onpointermove = event => {
  if (running || snapshots.length === 1 && !pinned) return;
  const index = chartIndex(event);
  const marker = byId('chart-marker');
  marker.hidden = false;
  marker.style.left = percent((6+628*index/chartSpan())/640);
  showLoss(index);
};
chart.onpointerleave = () => {
  byId('chart-marker').hidden = true;
  showLoss(cursor);
};

function pinRun() {
  pinned = { epoch:cursor, units:hidden.length, activation, accuracy:snapshots[cursor].accuracy,
    curve:snapshots.slice(0,cursor+1).map(s=>s.testLoss) };
}
byId('pin').onclick = () => { pinRun(); render(); };
byId('clear-pin').onclick = () => { pinned = null; byId('comparison').textContent = ''; render(); };
byId('compare').onclick = () => {
  const results = [];
  for (const width of [1,6]) {
    byId('width').value = width;
    reset();
    trainSteps(100);
    results.push(percent(snapshots[cursor].accuracy));
    if (width === 1) pinRun();
  }
  stop('Paused');
  byId('comparison').textContent = 'After 100 epochs · 1 neuron ' + results[0] + ' · 6 neurons ' + results[1];
};

function changeDataset() {
  strokes.length = 0;
  pinned = null;
  reset();
}
byId('noise').oninput = changeDataset;
patterns.forEach(button => {
  const ctx = button.querySelector('canvas').getContext('2d');
  for (const point of samples(button.dataset.set,48,0,42)) {
    dot(ctx,75+point.x*57,43-point.y*42,4,point.label);
  }
  button.onclick = () => {
    if (dataset === button.dataset.set) return;
    dataset = button.dataset.set;
    patterns.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    changeDataset();
  };
});

function chooseTool(mode, points) {
  tool = mode;
  view = points;
  map.classList.toggle('drawing',tool !== 'inspect');
  for (const button of document.querySelectorAll('[data-tool]')) {
    button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    button.setAttribute('aria-pressed',String(button.dataset.view === view));
  }
  byId('hint').textContent = tool !== 'inspect'
    ? 'Tap or drag to add ' + tool + ' points. Each stroke restarts training.'
    : view === 'test' ? 'Gold outlines mark misclassified test points.'
    : 'Point or tap to inspect. The white line marks a 50% prediction.';
  drawField();
  inspect();
}
document.querySelectorAll('[data-tool]').forEach(button => {
  button.onclick = () => chooseTool(button.dataset.tool, button.dataset.tool === 'inspect' ? view : 'train');
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.onclick = () => chooseTool('inspect',button.dataset.view);
});
byId('undo').onclick = () => {
  strokes.pop();
  reset();
};
byId('neuron').onchange = inspect;
byId('network').onpointerdown = event => {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX-rect.left)/rect.width*540;
  const y = (event.clientY-rect.top)/rect.height*340;
  const gap = Math.min(66,300/hidden.length);
  const index = Math.round((y-170)/gap + (hidden.length-1)/2);
  const choice = byId('neuron');
  choice.value = Math.abs(x-270)<55 && index>=0 && index<hidden.length && Number(choice.value)!==index
    ? String(index) : '-1';
  inspect();
};

function moveProbe(event) {
  const rect = map.getBoundingClientRect();
  probe.x = clamp(2*(event.clientX-rect.left)/rect.width-1,-.97,.97);
  probe.y = clamp(1-2*(event.clientY-rect.top)/rect.height,-.97,.97);
}
function paint() {
  const previous = drawing.at(-1);
  if (previous && Math.hypot(previous.x-probe.x,previous.y-probe.y)<.055) return;
  if (trainSet.length + drawing.length >= 800) {
    byId('hint').textContent = 'Point limit reached. Undo a stroke to make room.';
    return;
  }
  const point = {...probe, label:Number(tool === 'pink')};
  drawing.push(point);
  dot(plot.getContext('2d'), (1+point.x)*plot.width/2, (1-point.y)*plot.height/2, 8, point.label);
  inspect();
}
function commitStroke() {
  if (drawing?.length) {
    strokes.push(drawing);
    reset();
  }
  drawing = null;
}
map.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  moveProbe(event);
  if (tool === 'inspect') return inspect();
  map.setPointerCapture(event.pointerId);
  stop('Paused');
  drawing = [];
  paint();
};
map.onpointermove = event => {
  if (!event.isPrimary) return;
  moveProbe(event);
  if (drawing) paint();
  else inspect();
};
map.onlostpointercapture = commitStroke;
map.onkeydown = event => {
  if (event.key === 'Enter' && tool !== 'inspect') {
    event.preventDefault();
    drawing = [];
    paint();
    commitStroke();
    return;
  }
  const key = event.key;
  if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)) return;
  event.preventDefault();
  probe.x = clamp(probe.x + (key === 'ArrowRight' ? .05 : key === 'ArrowLeft' ? -.05 : 0),-.97,.97);
  probe.y = clamp(probe.y + (key === 'ArrowUp' ? .05 : key === 'ArrowDown' ? -.05 : 0),-.97,.97);
  inspect();
};

byId('rate').oninput();
reset();
