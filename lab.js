const $ = id => document.getElementById(id);
const num = n => String(n).replace('-', '−');
const pick = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const any = list => list[pick(0, list.length - 1)];
const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
const frac = (n, d) => `<span class="frac"><span>${n}</span><span>${d}</span></span>`;
const REL = { '=': '=', '<': '&lt;', '>': '&gt;', '<=': '≤', '>=': '≥' };
const FLIP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
const holds = (a, rel, b) => ({ '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b, '=': a === b })[rel];
const signed = n => `${n < 0 ? '−' : '+'} ${Math.abs(n)}`;
// mx + b as text, dropping 1s and zeros the way it is written by hand.
function linear(m, b, v = 'x') {
  if (!m) return num(b);
  const c = m === 1 ? '' : m === -1 ? '−' : num(m);
  return c + v + (b ? ' ' + signed(b) : '');
}

function el(name, attrs, parent) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(node);
  return node;
}
function node(tag, html = '', cls = '') {
  const n = document.createElement(tag);
  n.innerHTML = html; if (cls) n.className = cls;
  return n;
}
function button(text, click, cls = '') {
  const b = node('button', text, cls);
  b.type = 'button'; b.addEventListener('click', click);
  return b;
}

// Coordinate plane. Returns converters and a layer to draw on.
function plane(svg, { x: [x0, x1, xs], y: [y0, y1, ys], labelEvery = 1, height = 440 }) {
  const W = 460, pad = 30;
  svg.setAttribute('viewBox', `0 0 ${W} ${height}`);
  svg.classList.add('plot');
  const px = x => pad + (x - x0) / (x1 - x0) * (W - 2 * pad);
  const py = y => height - pad - (y - y0) / (y1 - y0) * (height - 2 * pad);
  for (let x = x0, i = 0; x <= x1; x += xs, i++) {
    el('line', { class: x ? 'grid' : 'axis', x1: px(x), x2: px(x), y1: py(y0), y2: py(y1) }, svg);
    if (x && x % (xs * labelEvery) === 0) el('text', { class: 'tick', x: px(x), y: py(0) + 17, 'text-anchor': 'middle' }, svg).textContent = num(x);
  }
  for (let y = y0; y <= y1; y += ys) {
    el('line', { class: y ? 'grid' : 'axis', y1: py(y), y2: py(y), x1: px(x0), x2: px(x1) }, svg);
    if (y && y % (ys * labelEvery) === 0) el('text', { class: 'tick', x: px(0) - 7, y: py(y) + 4, 'text-anchor': 'end' }, svg).textContent = num(y);
  }
  const layer = el('g', {}, svg);
  const onTap = fn => {
    const r = el('rect', { class: 'tap', x: 0, y: 0, width: W, height }, svg);
    r.addEventListener('click', e => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const x = Math.round(x0 + (p.x - pad) / (W - 2 * pad) * (x1 - x0));
      const y = Math.round(y0 + (height - pad - p.y) / (height - 2 * pad) * (y1 - y0));
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) fn(x, y);
    });
  };
  return { px, py, layer, onTap };
}

function numberLine(svg, rel, value) {
  svg.replaceChildren();
  svg.setAttribute('viewBox', '0 0 460 80');
  svg.classList.add('plot');
  const mid = Math.round(value), lo = mid - 5, px = x => 30 + (x - lo) * 40;
  el('line', { class: 'axis', x1: 6, x2: 454, y1: 34, y2: 34 }, svg);
  for (let i = lo; i <= lo + 10; i++) {
    el('line', { class: 'axis', x1: px(i), x2: px(i), y1: 27, y2: 41 }, svg);
    el('text', { class: 'tick', x: px(i), y: 62, 'text-anchor': 'middle' }, svg).textContent = num(i);
  }
  const right = rel[0] === '>', end = right ? 448 : 12, c = 'var(--slope)';
  el('line', { x1: px(value), x2: end, y1: 34, y2: 34, stroke: c, 'stroke-width': 6 }, svg);
  el('path', { d: right ? 'M440 24 L456 34 L440 44Z' : 'M20 24 L4 34 L20 44Z', fill: c }, svg);
  el('circle', { cx: px(value), cy: 34, r: 8, stroke: c, 'stroke-width': 3, fill: rel.length > 1 ? c : 'var(--panel)' }, svg);
}

// Practice questions. A generator returns {q, right, wrong:[...]} or {q, number}, plus hint and why.
function quiz(root, generators) {
  let order = [], right = 0, done = 0;
  const score = node('p', '', 'muted'), body = node('div');
  root.append(score, body);
  const next = () => {
    if (!order.length) order = shuffle(generators);
    const item = order.pop()();
    let tries = 0, over = false;
    body.replaceChildren(node('p', item.q));
    const say = node('p', '', 'say'); say.setAttribute('role', 'status');
    const row = node('div', '', 'row');
    const finish = ok => {
      over = true; done++; if (ok && tries === 1) right++;
      say.className = 'say' + (ok ? ' good' : '');
      say.innerHTML = (ok ? 'Correct. ' : 'Here is how it works. ') + item.why;
      score.textContent = `${right} of ${done} right on the first try`;
      const b = button('Next question', next, 'primary');
      row.replaceChildren(b); b.focus();
    };
    const miss = () => { say.innerHTML = 'Not quite. ' + item.hint; };
    if (item.right !== undefined) {
      const list = node('div', '', 'choices');
      const options = shuffle([...new Set([item.right, ...item.wrong])]);
      const buttons = options.map(o => {
        const b = button(o, () => {
          if (over) return;
          tries++; b.disabled = true;
          const ok = o === item.right;
          if (!ok && tries < 2 && options.length > 2) return miss();
          buttons.forEach((x, i) => { x.disabled = true; if (options[i] === item.right) x.classList.add('right'); });
          finish(ok);
        });
        return b;
      });
      list.append(...buttons); body.append(list, say, row);
    } else {
      const form = node('form', '', 'row');
      const input = node('input'); input.type = 'text'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Your answer');
      const go = node('button', 'Check', 'primary');
      form.append(node('span', item.label || 'Answer:'), input, go);
      form.addEventListener('submit', e => {
        e.preventDefault(); if (over) return;
        const v = parseRational(input.value);
        if (!v) { say.textContent = 'Type a number, like 7, −3 or 5/2.'; return; }
        tries++;
        const ok = Math.abs(v.n / v.d - item.number) < 0.006;
        if (!ok && tries < 2) return miss();
        input.disabled = go.disabled = true;
        finish(ok);
      });
      body.append(form, say, row);
    }
  };
  next();
}

/* Exact fractions, so dividing never leaves a rounding error. */
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
function R(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; }
const add = (a, b) => R(a.n * b.d + b.n * a.d, a.d * b.d), mul = (a, b) => R(a.n * b.n, a.d * b.d);
const neg = a => R(-a.n, a.d), inv = a => R(a.d, a.n), val = a => a.n / a.d;
const show = a => num(a.d === 1 ? a.n : `${a.n}/${a.d}`);
function parseRational(text) {
  const t = text.trim().replace(/[−–]/g, '-').replace(/[$,\s]/g, '').replace(/^x=/i, '');
  let m = t.match(/^(-?\d{1,7})\/(-?\d{1,7})$/);
  if (m) return +m[2] ? R(+m[1], +m[2]) : null;
  m = t.match(/^([+-]?)(\d{0,7})(?:\.(\d{1,6}))?$/);
  if (!m || (!m[2] && !m[3])) return null;
  const d = 10 ** (m[3] || '').length;
  return R((m[1] === '-' ? -1 : 1) * (+(m[2] || 0) * d + +(m[3] || 0)), d);
}

// A side is k(ax + b). Without parentheses k is 1.
function sideText({ k, a, b }) {
  let s = '';
  if (a.n) s = (val(a) === 1 ? '' : val(a) === -1 ? '−' : a.d === 1 ? show(a) : `(${show(a)})`) + 'x';
  if (!s) s = show(b);
  else if (b.n) s += ` ${b.n < 0 ? '−' : '+'} ${show(R(Math.abs(b.n), b.d))}`;
  if (!k) return s;
  return `${val(k) === -1 ? '−' : k.d === 1 ? show(k) : `(${show(k)})`}(${s})`;
}
const flat = s => s.k ? { k: null, a: mul(s.k, s.a), b: mul(s.k, s.b) } : s;
const side = (a, b, k) => ({ k: k === undefined ? null : R(k), a: R(a), b: R(b) });

// Step-by-step solver: the student picks each move and it is applied to both sides.
function solver(root, make) {
  const steps = node('ol', '', 'steps');
  const tools = node('form', '', 'row'), ask = node('div', '', 'row');
  const say = node('p', '', 'say'); say.setAttribute('role', 'status');
  const op = node('select', '<option value="add">Add</option><option value="sub">Subtract</option><option value="mul">Multiply by</option><option value="div">Divide by</option>');
  op.setAttribute('aria-label', 'Operation');
  const amount = node('input'); amount.type = 'text'; amount.autocomplete = 'off'; amount.placeholder = '5 or 3x'; amount.setAttribute('aria-label', 'Amount');
  const apply = node('button', 'Do it to both sides', 'primary');
  const expand = button('Distribute', () => push({ L: flat(now().L), R: flat(now().R), rel: now().rel }, 'distribute'));
  tools.append(op, amount, apply, expand);
  const line = el('svg', { role: 'img', 'aria-label': 'Solution on a number line' });
  const foot = node('div', '', 'row');
  foot.append(button('Hint', () => { say.className = 'say'; say.innerHTML = hint(); }),
    button('Undo', () => { if (states.length > 1) { states.pop(); say.textContent = ''; draw(); } }),
    button('New problem', start));
  root.append(steps, tools, ask, say, line, foot);
  let states = [];
  const now = () => states[states.length - 1];
  const solved = ({ L, R: r }) => {
    const x = s => !s.k && val(s.a) === 1 && !s.b.n, c = s => !s.k && !s.a.n;
    return x(L) && c(r) ? { value: r.b, flipped: false } : x(r) && c(L) ? { value: L.b, flipped: true } : null;
  };
  function push(state, did) { states.push({ ...state, did }); say.textContent = ''; say.className = 'say'; amount.value = ''; draw(); }
  function start() { states = [make()]; say.textContent = ''; say.className = 'say'; amount.value = ''; draw(); }
  function draw() {
    steps.replaceChildren(...states.map(s => {
      const li = node('li', `<span class="math">${sideText(s.L)} ${REL[s.rel]} ${sideText(s.R)}</span>`);
      if (s.did) li.append(node('span', s.did, 'did'));
      return li;
    }));
    ask.replaceChildren();
    const done = solved(now());
    tools.hidden = !!done;
    expand.hidden = !(now().L.k || now().R.k);
    line.style.display = done && now().rel !== '=' ? 'block' : 'none';
    if (!done) return;
    say.className = 'say good';
    const v = done.value, first = states[0];
    if (now().rel === '=') {
      const at = s => { const f = flat(s); return show(add(mul(f.a, v), f.b)); };
      say.innerHTML = `Solved: x = ${show(v)}${v.d > 1 ? ` (about ${num(+val(v).toFixed(3))})` : ''}. Check it in the original: left side = ${at(first.L)}, right side = ${at(first.R)}. They match.`;
    } else {
      const rel = done.flipped ? FLIP[now().rel] : now().rel;
      say.innerHTML = `Solved: x ${REL[rel]} ${show(v)}. ${rel.length > 1 ? `Closed circle, because ${show(v)} counts.` : `Open circle, because ${show(v)} itself does not count.`}`;
      numberLine(line, rel, val(v));
    }
  }
  function hint() {
    const { L, R: r } = now();
    if (solved(now())) return 'You already solved it.';
    if (L.k || r.k) return 'There are parentheses. Distribute: multiply the outside number by everything inside.';
    if (L.a.n && r.a.n) return `x is on both sides. Gather it on one side by dealing with ${sideText({ a: r.a, b: R(0) })}.`;
    const s = L.a.n ? L : r;
    if (s.b.n) return `Get the x term alone. What undoes "${s.b.n < 0 ? '−' : '+'} ${show(R(Math.abs(s.b.n), s.b.d))}"?`;
    return `x is multiplied by ${show(s.a)}. What undoes multiplying?`;
  }
  tools.addEventListener('submit', e => {
    e.preventDefault();
    if (ask.childNodes.length) return;
    const stop = t => { say.className = 'say'; say.innerHTML = t; };
    let t = amount.value.trim(), isX = /x$/i.test(t);
    if (isX) { t = t.slice(0, -1).trim(); if (t === '') t = '1'; if (/^[-−]$/.test(t)) t = '-1'; }
    const v = parseRational(t), kind = op.value, s = now();
    if (!v) return stop('Type an amount, like 5 or 3x.');
    const scale = kind === 'mul' || kind === 'div';
    if (!v.n) return stop(scale ? 'Multiplying or dividing by 0 will not help here.' : 'Adding or subtracting 0 changes nothing.');
    if (scale && isX) return stop('Multiply or divide by a number here, not by x.');
    if (!scale && (s.L.k || s.R.k)) return stop('Deal with the parentheses first. The number outside multiplies everything inside.');
    const f = kind === 'div' ? inv(v) : v, d = kind === 'sub' ? neg(v) : v;
    const times = q => {
      if (!q.k) return { k: null, a: mul(q.a, f), b: mul(q.b, f) };
      const k = mul(q.k, f);
      return val(k) === 1 ? { k: null, a: q.a, b: q.b } : { ...q, k };
    };
    const plus = q => isX ? { ...q, a: add(q.a, d) } : { ...q, b: add(q.b, d) };
    const next = scale ? { L: times(s.L), R: times(s.R), rel: s.rel } : { L: plus(s.L), R: plus(s.R), rel: s.rel };
    const shown = isX ? sideText({ a: v, b: R(0) }) : show(v);
    const did = { add: `add ${shown} to both sides`, sub: `subtract ${shown} from both sides`, mul: `multiply both sides by ${shown}`, div: `divide both sides by ${shown}` }[kind];
    if (s.rel === '=' || !scale) return push(next, did);
    const answer = flip => {
      const should = v.n < 0;
      ask.replaceChildren();
      if (flip !== should) return stop(should
        ? 'The sign has to flip. Multiplying or dividing by a negative reverses the order: 2 &lt; 6, but −2 &gt; −6. Try that step again.'
        : 'Only a negative flips the sign. This number is positive, so the order stays the same. Try that step again.');
      push({ ...next, rel: should ? FLIP[s.rel] : s.rel }, did + (should ? ', and flip the sign' : ''));
    };
    stop(`You want to ${did}. What happens to the ${REL[s.rel]} sign?`);
    ask.append(button(`Keep it: ${REL[s.rel]}`, () => answer(false)), button(`Flip it: ${REL[FLIP[s.rel]]}`, () => answer(true)));
  });
  start();
  return { state: now };
}
