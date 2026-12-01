import { onTap } from '../tap.js';
// 쓱쓱 문지르기: rub the sparkly fog off a card to see what is hidden (a picture, a number of things), then tap the answer.
// The subject's look (ctx.subject.look.scratch) gives: picture(r) (the card's inside), button(t, options) -> { style, html }
// (an answer button), and optionally afterRub(r) (what is said once the card is rubbed clean).
import { beginQuestion, scene, el, glow, unglow, wiggle, cheer, buddy, wait, ask, praise, progress, center } from './common.js';

const GRID = 8;        // the card is watched as GRID x GRID cells
const CLEAR_AT = 0.55; // this share of the cells rubbed = the picture is out
const SIZE = 400;      // canvas pixels

function paintFog(g, rng) {
  const grad = g.createLinearGradient(0, 0, SIZE, SIZE);
  grad.addColorStop(0, '#FFC2D9'); grad.addColorStop(0.5, '#C9B8FF'); grad.addColorStop(1, '#A8E3FF');
  g.fillStyle = grad; g.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 46; i++) {
    const x = rng() * SIZE, y = rng() * SIZE, r = 3 + rng() * 9;
    g.fillStyle = `rgba(255,255,255,${0.35 + rng() * 0.5})`;
    g.beginPath();
    for (let k = 0; k < 8; k++) { const a = (Math.PI * k) / 4, rr = k % 2 ? r * 0.35 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,.92)'; g.font = '800 200px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('?', SIZE / 2, SIZE / 2 + 10);
}

export async function run(ctx, { rounds }) {
  const T = ctx.subject.token, L = ctx.subject.look.scratch;
  scene(ctx, 'beach');
  buddy(ctx);
  const results = [];
  const tick = progress(ctx, rounds.length);
  for (const r of rounds) {
    ctx.stage.querySelector('.board')?.remove();
    ctx.boardLine = r.line;
    const card = el('div', 'position:absolute;left:50%;top:47%;translate:-50% -50%;width:min(42vh,38vw);aspect-ratio:1;border-radius:34px;background:#fff;border:6px solid #fff;box-shadow:0 12px 26px rgba(80,50,80,.28);z-index:3;overflow:hidden;display:flex;align-items:center;justify-content:center;transition:top .45s, width .45s', L.picture(r), 'scratch-card');
    const cv = document.createElement('canvas');
    cv.className = 'fog'; cv.width = cv.height = SIZE;
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:pointer;transition:opacity .45s';
    card.appendChild(cv);
    ctx.stage.appendChild(card);
    const g = cv.getContext('2d');
    paintFog(g, ctx.rng);
    g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 96;
    const seen = new Set();
    ask(ctx, ctx.speakLines.scratch, null);
    await new Promise(done => {
      const points = new Map();
      let finished = false, lastSfx = 0;
      let bounds, viewW, viewH;
      const measure = () => { bounds = cv.getBoundingClientRect(); viewW = window.innerWidth; viewH = window.innerHeight; };
      const pt = e => { if (viewW !== window.innerWidth || viewH !== window.innerHeight) measure(); const b = bounds; return [((e.clientX - b.left) / b.width) * SIZE, ((e.clientY - b.top) / b.height) * SIZE]; };
      const mark = (x, y) => {
        for (const [dx, dy] of [[0, 0], [-30, 0], [30, 0], [0, -30], [0, 30]]) {
          const cx = Math.floor(((x + dx) / SIZE) * GRID), cy = Math.floor(((y + dy) / SIZE) * GRID);
          if (cx >= 0 && cy >= 0 && cx < GRID && cy < GRID) seen.add(cy * GRID + cx);
        }
      };
      const rub = e => {
        if (finished) return;
        const p = pt(e), lastPt = points.get(e.pointerId);
        g.beginPath(); g.moveTo(...(lastPt || p)); g.lineTo(p[0] + 0.01, p[1] + 0.01); g.stroke();
        // long quick strokes skip cells: walk the line
        const from = lastPt || p, steps = Math.max(1, Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / 30));
        for (let i = 1; i <= steps; i++) mark(from[0] + ((p[0] - from[0]) * i) / steps, from[1] + ((p[1] - from[1]) * i) / steps);
        points.set(e.pointerId, p);
        const now = performance.now();
        if (now - lastSfx > 260) { lastSfx = now; ctx.sfx('tap'); }
        if (seen.size >= GRID * GRID * CLEAR_AT) { finished = true; done(); }
      };
      cv.addEventListener('pointerdown', e => { measure(); try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ } points.set(e.pointerId, null); rub(e); e.preventDefault(); });
      cv.addEventListener('pointermove', e => { if (points.has(e.pointerId)) rub(e); });
      for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, e => { points.delete(e.pointerId); });
    });
    cv.style.opacity = '0'; cv.style.pointerEvents = 'none';
    cheer(ctx, card);
    if (L.afterRub) await ctx.speak(L.afterRub(r));
    // which one is it?
    const tray = el('div', 'position:absolute;left:50%;bottom:4%;translate:-50% 0;display:flex;gap:min(3vw,28px);z-index:4', '', 'scratch-tray');
    if (r.options.length === 4) {
      // Leave the lower-left corner free for the friend and its replay target.
      Object.assign(tray.style, { left: '19%', right: '2%', translate: 'none', display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(60px, 1fr))', gap: '1.5vw' });
    }
    const btns = r.options.map(t => {
      const bt = L.button(t, r.options);
      const b = el('button', bt.style, bt.html, 'choice');
      if (r.options.length === 4) {
        b.style.width = '100%';
        b.style.boxSizing = 'border-box';
        b.style.minWidth = '60px';
        b.style.padding = '0 4px';
      }
      b.dataset.text = t;
      tray.appendChild(b);
      return b;
    });
    ctx.stage.appendChild(tray);
    requestAnimationFrame(() => btns.forEach(b => { b.style.transform = 'scale(1)'; b.style.opacity = '1'; }));
    const target = btns.find(b => b.dataset.text === r.target);
    beginQuestion(ctx);
    ask(ctx, r.prompt, target);
    let wrong = 0, solved = false;
    await new Promise(done => {
      for (const b of btns) onTap(b, () => {
        if (solved) return;
        if (b === target) { solved = true; done(); return; }
        wiggle(b); ctx.sfx('boing'); ctx.speak(T.say(b.dataset.text));
        wrong += 1;
        if (wrong >= 2) glow(target);
      });
    });
    unglow(ctx.stage);
    const [x, y] = center(target); ctx.burst(x, y, 'stars'); ctx.sfx('success');
    btns.forEach(b => { if (b !== target) b.style.opacity = '.25'; });
    const unit = r.unit ?? r.target;
    ctx.onSuccess(unit, 'scratch', { first: wrong === 0 && !ctx.hinted }); results.push({ item: unit, type: 'scratch' }); tick();
    ctx.subject.board(ctx, r.reveal);
    card.style.top = '52%'; card.style.width = 'min(34vh,30vw)';
    await ctx.speak(r.line);
    await praise(ctx);
    card.remove(); tray.remove();
    await wait(150);
  }
  ctx.stage.querySelector('.board')?.remove();
  return results;
}
