import { makeDraggable } from '../drag.js';
import { ask, at, asset, beginQuestion, cheer, el, glow, progress, scene, shuffle, wiggle } from './common.js';

// A group is one spoken label and all its distinct picture or quantity cards.
export function sortGame(groups, own, level, rng, prompt, conflicts = () => false) {
  const available = shuffle(groups.filter(g => g.cards.length >= 2), rng)
    .sort((a,b) => Number(own.includes(b.key)) - Number(own.includes(a.key)));
  const first = available[0];
  const second = available.find(g => g !== first && !conflicts(first.key,g.key));
  if (!second) return null;
  const selected = [first, second];
  const outside = groups.filter(g => selected.every(b => b.key !== g.key && !conflicts(b.key,g.key)));
  const extras = [];
  if (level.sortGrass) {
    const candidates = outside.flatMap(g => g.cards.map(card => ({ key: g.key, card })));
    for (const candidate of shuffle(candidates, rng)) {
      if (extras.every(e => !conflicts(e.key, candidate.key))) extras.push(candidate);
      if (extras.length === 2) break;
    }
  }
  const size = extras.length ? 2 : Math.min(3,...selected.map(g => g.cards.length));
  const cards = selected.flatMap(g => shuffle(g.cards,rng).slice(0,size).map(c => ({...c,target:g.key})));
  cards.push(...extras.map(({card}) => ({...card,target:'grass'})));
  const mixed = shuffle(cards,rng), half = Math.ceil(mixed.length/2);
  return {prompt, baskets:selected.map(g => ({key:g.key,say:g.say,credit:own.includes(g.key)?g.key:null})),
    rounds:[mixed.slice(0,half),mixed.slice(half)]};
}

function cardFace(card) {
  if (card.fact) return card.fact.a+' '+(card.fact.op==='-'?'−':'+')+' '+card.fact.b;
  if (card.word) return '<img alt="" style="width:90%;height:90%;object-fit:contain" src="'+asset(card.pic)+'">';
  const img = '<img alt="" style="width:100%;height:100%;min-width:0;object-fit:contain" src="'+asset(card.pic)+'">';
  const groups = [];
  const width = card.qty > 30 ? '30%' : '47%';
  const grid = (n,boxed) => '<span style="box-sizing:border-box;display:grid;grid-template-columns:repeat('+Math.min(n,5)+',1fr);grid-auto-rows:minmax(0,1fr);width:'+width+';height:45%;'+(boxed?'border:2px solid #b88254;border-radius:5px;background:#fff5df':'')+'">'+img.repeat(n)+'</span>';
  for(let n=0;n<Math.floor(card.qty/10);n++) groups.push(grid(10,true));
  if(card.qty%10) groups.push(grid(card.qty%10,false));
  const alignment=['flex-start','center','flex-end'][card.variant];
  const direction = card.variant === 1 ? 'row-reverse' : 'row';
  return '<span style="display:flex;flex-flow:'+direction+' wrap;gap:3%;width:94%;height:94%;align-content:'+alignment+';justify-content:'+alignment+'">'+groups.join('')+'</span>';
}

export async function run(ctx, {prompt,baskets,rounds}) {
  scene(ctx,'tree');
  beginQuestion(ctx);
  const all = rounds.flat();
  const tick = progress(ctx, all.length);
  const results = [];
  const targets = new Map();
  const missed = new Set();
  const left = new Map(baskets.map(b => [b.key, all.filter(c => c.target === b.key).length]));
  const targetArt=ctx.skin?.target || 'pic/basket.webp';
  function target(key,x,y,pic,label,say) {
    const node=at(el('button','position:absolute;width:19%;height:21%;min-width:60px;min-height:60px;border:0;border-radius:22px;background:transparent url('+asset(pic)+') center/contain no-repeat;font-size:clamp(28px,4vw,56px);font-weight:bold;color:#423746;cursor:pointer',
      label?'<span style="background:#fff8db;border-radius:16px;padding:0 .3em">'+label+'</span>':'','sort-target'),x,y);
    node.dataset.key=key;
    if (key === 'grass') {
      node.style.backgroundSize='190%';
      node.style.backgroundPosition='center 85%';
      node.style.border='4px dashed #668d45';
      node.style.borderRadius='50%';
    }
    node.setAttribute('aria-label',label||'풀밭');
    if(say) node.onclick=()=>ctx.speak(say);
    ctx.stage.append(node);
    targets.set(key,node);
  }
  baskets.forEach((b,i)=>target(b.key,i?73:27,78,targetArt,b.key,b.say));
  if(all.some(c=>c.target==='grass')) target('grass',50,20,'theme/5/act-meadow.jpg','',null);
  ask(ctx,prompt);
  let demo;
  for(const cards of rounds) {
    await new Promise(done=>{
      let remaining=cards.length;
      for(const [i,c] of cards.entries()) {
        const card=at(el('button','position:absolute;width:clamp(60px,18vw,215px);height:clamp(60px,21vh,155px);border:4px solid #ecc9ad;border-radius:22px;background:#fffdf4;display:grid;place-items:center;box-shadow:0 6px 0 #caa689;font-size:clamp(25px,4vw,60px);color:#493b49',cardFace(c),'sort-card'),50+(i-(cards.length-1)/2)*24,48);
        card.dataset.target=c.target;
        card.dataset.card=c.id;
        ctx.stage.append(card);
        const right=targets.get(c.target);
        if(cards===rounds[0] && !i) demo=setTimeout(()=>{
          if(!card.isConnected) return;
          const dx=(parseFloat(right.style.left)-parseFloat(card.style.left))*0.7;
          const dy=(parseFloat(right.style.top)-48)*0.7;
          card.animate([{transform:'none'},{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],650);
        },1900);
        card.onpointerdown=()=>{clearTimeout(demo);card.getAnimations().forEach(a=>a.cancel());if(c.say) ctx.speak(c.say);};
        let wrong=0;
        makeDraggable(card,{targets:()=>[...targets.values()],onDrop(t){
          if(!t) return false;
          if(t!==right) {
            missed.add(c.target);
            wiggle(card);
            if(++wrong>=2) glow(right);
            return false;
          }
          card.dataset.locked='1';
          card.style.pointerEvents='none';
          right.classList.remove('glow');
          const from=card.getBoundingClientRect(),to=right.getBoundingClientRect();
          card.style.transform='none';
          const start=card.getBoundingClientRect();
          card.animate([{transform:'translate('+(from.x-start.x)+'px,'+(from.y-start.y)+'px)'},{transform:'translate('+(to.x+to.width/2-start.x-start.width/2)+'px,'+(to.y+to.height/2-start.y-start.height/2)+'px) scale(.2)',opacity:0}],{duration:260,fill:'forwards'});
          cheer(ctx,right); tick();
          const basket = baskets.find(b => b.key === c.target);
          if (ctx.hinted) missed.add(c.target);
          if (basket) {
            left.set(basket.key, left.get(basket.key) - 1);
            if (!left.get(basket.key) && basket.credit && !missed.has(basket.key)) {
              ctx.onSuccess(basket.credit, 'sort', { first: true });
              results.push({ item: basket.credit, type: 'sort' });
            }
          }
          const speech = basket ? ctx.speak(c.say ? [basket.say, c.say] : basket.say) : null;
          --remaining;
          const last=remaining===0;
          Promise.all([speech,new Promise(r=>setTimeout(r,280))]).then(()=>{card.remove();if(last) done();});
          return true;
        }});
      }
    });
  }
  return results;
}
