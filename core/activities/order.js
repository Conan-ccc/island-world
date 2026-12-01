import { ask, at, beginQuestion, cheer, el, glow, progress, scene, wiggle } from './common.js';

export async function run(ctx,{prompt,rounds}) {
  scene(ctx,'workshop');
  const tick=progress(ctx,rounds.length), results=[], credited=new Set();
  const tile='position:absolute;width:clamp(60px,16vw,155px);height:clamp(60px,18vh,135px);border-radius:22px;font-size:clamp(30px,6vw,76px);color:#493b49';
  for(const r of rounds) {
    beginQuestion(ctx);
    const x=i=>50+(i-(r.cards.length-1)/2)*21;
    const boxes=r.seq.map((k,i)=>at(el('div',tile+';border:4px dashed #d791a6;background:#fff9;display:grid;place-items:center','','order-box tok-num'),x(i),36));
    const cards=r.cards.map((k,i)=>at(el('button',tile+';border:4px solid #ebbe97;background:#fff9e8;box-shadow:0 6px 0 #c8a580',k,'order-card tok-num'),x(i),68+(i%2?3:-3)));
    ctx.stage.append(...boxes,...cards);
    const expected=step=>cards[r.cards.indexOf(r.seq[step])];
    let step=0, mistakes=0, clean=true;
    ask(ctx,prompt,expected(0));
    const demo=r===rounds[0]?setTimeout(()=>{
      const card=expected(0);
      if(card.isConnected) card.animate([{transform:'none'},{transform:'translateY(-16px)'},{transform:'none'}],550);
    },1900):null;
    await new Promise(done=>cards.forEach((card,i)=>{
      card.onclick=()=>{
        clearTimeout(demo);
        if(card.disabled) return;
        if(card!==expected(step)) {
          clean=false; wiggle(card); ctx.sfx('boing');ctx.speak(ctx.subject.token.say(r.cards[i]));
          if(++mistakes>=2) glow(expected(step));
          return;
        }
        clean &&= !ctx.hinted;
        card.disabled=true;
        const box=boxes[step++];
        const from=card.getBoundingClientRect(), dest=box.getBoundingClientRect();
        card.animate([{transform:'none'},{transform:'translate('+(dest.x-from.x)+'px,'+(dest.y-from.y)+'px)'}],
          {duration:220,fill:'forwards'}).onfinish=()=>{card.style.visibility='hidden';};
        box.textContent=r.cards[i]; box.style.background='#fff5c4';cheer(ctx,box);
        beginQuestion(ctx); mistakes=0;
        if(step===cards.length) done(); else ctx.promptTarget=expected(step);
      };
    }));
    if(clean) for(const k of r.seq) if(!credited.has(k)) {
      credited.add(k); ctx.onSuccess(k,'order',{first:true});results.push({item:k,type:'order'});
    }
    tick();
    await ctx.speak(r.seq.map(k=>ctx.subject.token.say(k)));
    [...boxes,...cards].forEach(node=>node.remove());
  }
  return results;
}
