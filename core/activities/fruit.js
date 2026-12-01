// 열매 따기: hear (and see on the board) what to pick, drag the matching fruit into the basket
import { makeDraggable, lockAll } from '../drag.js';
import { beginQuestion, scene, shuffle, at, el, glow, unglow, cheer, buddy, wait, ask, picUrl, praise, progress, asset } from './common.js';

const SPOTS = [[24, 40], [38, 30], [52, 38], [33, 52], [47, 55], [60, 47]];
// big (picture or long word) fruit: spots that do not overlap
const FIVE_SPOTS = [[15, 33], [40, 33], [65, 33], [28, 69], [53, 69]];
const WORD_SPOTS = [[18, 36], [34, 56], [50, 34], [65, 53]];

// what a subject's look may change (ctx.subject.look.fruit): which spots, the fruit size, a font for plain-text tokens
const LOOK = {
  wordSpots: (options, T) => !(options.every(T.isSpecial) || options.length > WORD_SPOTS.length),
  size: (t, letter) => (letter ? 112 : 150),
  font: () => '',
};

export async function run(ctx, { rounds }) {
  const T = ctx.subject.token, L = { ...LOOK, ...ctx.subject.look?.fruit };
  scene(ctx, 'tree');
  buddy(ctx);
  const skin = ctx.skin || {};
  const basket = at(el('div', 'position:absolute;width:min(20vw,27vh);z-index:3', `<img class="picimg" src="${skin.target ? asset(skin.target) : picUrl('basket')}" alt="">`, 'basket'), 82, 76);
  ctx.stage.appendChild(basket);
  const results = [];
  const tick = progress(ctx, rounds.length);
  for (const r of rounds) {
    const unit = r.unit ?? r.target;
    ctx.subject.board(ctx, r.show);
    ctx.boardLine = r.line;
    const spots = shuffle(r.options.length === 5 ? FIVE_SPOTS : (L.wordSpots(r.options, T) ? WORD_SPOTS : SPOTS), ctx.rng);
    const fruits = r.options.map((t, i) => {
      const letter = T.isSpecial(t);
      const size = L.size(t, letter);
      const f = skin.item && letter
        ? at(el('div', `position:absolute;width:${size + 40}px;height:${size + 50}px;display:flex;align-items:center;justify-content:center;background:url(${asset(skin.item)}) center/contain no-repeat;filter:drop-shadow(0 8px 8px rgba(80,40,30,.25));${L.font(t, true)}color:#4A3A48;text-shadow:0 0 6px #fff,0 0 12px #fff,0 0 16px #fff;z-index:3`, T.html(t, 64), 'fruit'), spots[i][0], spots[i][1] + 4)
        : at(el('div', `position:absolute;width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;${L.font(t, false)}color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.15);background:radial-gradient(circle at 35% 30%,${letter ? '#FFC1CC 0,#FF7F96 55%,#E85A75 100%' : '#fff 0,#FFF3F6 60%,#FFD3DF 100%'});box-shadow:inset 0 -8px 0 rgba(0,0,0,.1),0 8px 14px rgba(120,40,60,.3);z-index:3`, T.html(t, 66), 'fruit'), spots[i][0], spots[i][1] + 4);
      f.dataset.text = t;
      if (!skin.item || !letter) f.insertAdjacentHTML('beforeend', '<span style="position:absolute;top:-10px;left:50%;width:16px;height:22px;background:#5DBB6A;border-radius:0 80% 0 80%;transform:translateX(-50%) rotate(-20deg)"></span>');
      ctx.stage.appendChild(f);
      f.addEventListener('pointerdown', () => ctx.speak(T.say(t)));
      return f;
    });
    beginQuestion(ctx, r);
    ask(ctx, r.prompt, fruits.find(x => x.dataset.text === r.target));
    let wrong = 0;
    await new Promise(done => {
      for (const f of fruits) makeDraggable(f, {
        targets: () => [basket],
        onDrop: tg => {
          if (!tg) return false;
          if (f.dataset.text === r.target) {
            lockAll(fruits);
            f.style.transition = 'left .4s, top .4s, transform .4s'; f.style.left = '82%'; f.style.top = '72%'; f.style.transform = 'scale(.5)';
            cheer(ctx, basket);
            ctx.onSuccess(unit, 'fruit', { first: wrong === 0 && !ctx.hinted }); results.push({ item: unit, type: 'fruit' }); tick();
            setTimeout(done, 500);
            return true;
          }
          wrong += 1;
          if (wrong >= 2) glow(fruits.find(x => x.dataset.text === r.target));
          ctx.speak(ctx.phrase('tryAgain'));
          return false;
        },
      });
    });
    if (r.listenOnly) ctx.subject.board(ctx, r.reveal);
    await ctx.speak(r.line);
    await praise(ctx);
    unglow(ctx.stage);
    fruits.forEach(f => f.remove());
    await wait(150);
  }
  return results;
}
