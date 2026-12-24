/* Resting as the original does it, for Classic mode (WORLD\XEEN.DAT 1813:0d05): not everywhere, ten moves for whoever is about, a dream now and then, and eight
   hours gone. Everything of the page comes in ctx. Our own code.
     const r=XeenRest.create({danger(), party(), stat(m,i), play(), note(t), ask(t), moment() -> true when a fight came of it, pass(minutes), wake(m), dream(), word, outdoors(), begin(), end(), step()})
     await r.rest(sheltered) */
(function(root){
'use strict';
function create(ctx){
 async function rest(sheltered){const HL=root.XeenHealth,W=ctx.word,P=ctx.play(),L=ctx.party();
  if(!sheltered&&ctx.danger()){await ctx.note(W('Too dangerous to rest','It is not safe to sleep here.','To'));return false;}
  if(L.some(m=>[0,1,2,3,4,5,6].some(i=>ctx.stat(m,i)<1))&&!await ctx.ask(W('Some Chars may die','Someone may not wake up. Sleep even so?')))return false;
  for(const m of L){m.cond=m.cond||{};m.cond.asleep=1;}ctx.draw();ctx.begin();
  if(!sheltered)for(let i=0;i<10;i++){ctx.pass(ctx.outdoors()?10:1);await ctx.beat();if(await ctx.moment())return false;}
  P.rested=true;ctx.pass(sheltered?480:ctx.outdoors()?380:470);
  if(ctx.rnd(1,20)===1)await ctx.dream();
  ctx.end();let fed=0,starving=false;P.rested=true;
  for(const m of L){if(m.cond)delete m.cond.asleep;if((P.food||0)<1){starving=true;continue;}if(HL.gone(m))continue;P.food--;fed++;ctx.wake(m);}
  ctx.draw();await ctx.note(root.XeenProgram.fmt(W('8 hours pass','\x0b000\t000You sleep for 8 hours.\n%s\nFood eaten: %d.'),starving?W('Party is Starving','\x0c07There is nothing to eat!\x0cd'):W('Hit Pts and Spell Pts','Everyone feels well again.','Hi'),fed));
  return true;}
 return {rest};}
root.XeenRest={create};
})(window);
