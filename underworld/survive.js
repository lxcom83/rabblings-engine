/* Ultima Underworld I and II: food, drink, rest, lights, swimming and the clock, as the programs have them. Read from UW.EXE (every twenty seconds
   0x2ACBD, lights 0x2AF36, swimming 0x2B02E, eating 0x37500, food taken in 0x82377, sleep 0x81F8F, dreams 0x81DE3, healing 0x346C2 and 0x34656, who
   stops you resting 0x7116E, who wakes you 0x7120C) and UW2.EXE (0x92B31, 0x92EE3, 0x92FEE, 0x94490, 0x9BD7F, 0x9B87A, 0x9B65B, 0x9CE3D and 0x9CD8F,
   Killorn Keep 0x8824E, the dream plant 0x9C217 and 0x9C1AD). Until this file ours had its own numbers for all of it */
(function(root){
'use strict';
const rnd=n=>Math.floor(Math.random()*n),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),roll=(n,d)=>{let s=Math.max(0,n);for(let i=0;i<n;i++)s+=rnd(d);return s;};
function install(Game){const G=Game.prototype;
  /* a tenth part healed: over 0, (so much + 0 to 3) sixteenths of the most, and one more; 0 or less, just that many points */
  const mend=(a,now,most)=>clamp(now+(a>0?((a+rnd(4))*most>>4)+1:-a),0,most);
  G.healBy=function(a){const P=this.P;P.hp=mend(a,P.hp,P.maxhp);this.ui.changed('stats');};
  G.manaBy=function(a){const P=this.P;P.mana=mend(a,P.mana,P.maxmana);this.ui.changed('stats');};
  /* food taken in (or, under 0, hunger growing). Nothing more goes in past 255. Food also mends an eighth, at most 8, of the count since you last ate */
  G.feed=function(n){const P=this.P,v=P.hunger+n;if(v>this.R.survival.hunger_max)return false;P.hunger=Math.max(0,v);if(n>0){P.hp=Math.min(P.maxhp,P.hp+Math.min(8,(P.unfed|0)>>3));P.unfed=0;}this.ui.changed('stats');return true;};
  /* ---------- eating and drinking ---------- */
  G.eat=function(o,c){const P=this.P,uw2=this.G.uw2,w=i=>this.say(this.t1(i)),id=o.id;let n=c.nutrition===undefined?0:c.nutrition,say=0;
    const own=uw2?{206:[251,4],207:[248,23],276:[248,23],185:[247],187:[254],188:[252],189:[253]}:{206:[236,4],207:[233,23],217:[234,4],283:[235,64],184:[232],185:[231],186:[239],189:[237],190:[238]},q=own[id];
    if(!uw2&&id===191){w(127);return false;}if(q){say=q[0];if(q[1]!==undefined)n=q[1];}else if(c.use==='drink'&&!say)say=uw2?253:238;
    if(id===(uw2?185:184)){if(this.test(P.int,20))this.manaBy(-rnd(3));P.trip=Math.min(3,(P.trip|0)+1);this.ui.changed('trip');}
    if(n>0){if(!this.feed(n)){w(uw2?140:126);return false;}
      if(say)w(say);else{const e=this.enchantOf(o);if(e&&e.spell)this.effect(e.spell,{free:true});
        /* the first game: "That loaf of bread tasted pretty good." (DOSBox, level 1, the loaf at 3, 34 eaten from the pack); how good goes by its condition and a roll of 20 */
        this.say((uw2?'The ':'That ')+c.name+' '+this.t1((uw2?187:172)+Math.min(4,(o.quality+rnd(20))>>4)));}
      if(!uw2&&id===185){const p=P.poison|0;P.poison=p<4?4:p<13?p+2:p;}
      if(uw2&&id===276&&!P.inDream)P.dream=2+rnd(4);}   /* the plant that brings the vivid dream: for that many spells of twenty seconds */
    else{if(say)w(say);if(n<-1&&n>-127){P.drink=Math.min(63,(P.drink|0)-n);const r=this.test(P.str,P.drink);
        /* strong drink against your strength: badly wrong, you drop asleep; wrong, the room sways; very good, it does you good */
        if(r<0){w(uw2?256:241);this.sleep(-2);if(!P.dead){w(uw2?258:243);this.sway(Math.floor(P.drink/6)+10);}}else if(r===0)this.sway(Math.floor(P.drink/6));else if(r===2){w(uw2?257:242);this.healBy(-2);}}}
    this.ui.changed('stats');return this.consume(o);};
  G.sway=function(n){if(n>0&&this.ui.shake)this.ui.shake(Math.min(.12,.02+n*.006));};
  /* ---------- every twenty seconds ---------- */
  /* a light in a hand or on a shoulder loses a point of its condition every so many turns (its burning time in OBJECTS.DAT: the rules' minutes / 10) */
  G.burn=function(turns,count){const P=this.P;let out=false;for(const s of ['shoulder1','shoulder2','weapon','shield']){const o=P.wear[s],l=o&&this.R.light.get(o.id);if(!l||!l.on||!l.minutes)continue;const t=Math.max(1,Math.round(l.minutes/10));
      const d=(count%t===0?1:0)+(turns>1?Math.floor(turns/t):0);if(!d)continue;if(o.quality>d)o.quality-=d;else{o.quality=0;o.id=l.other;out=true;if(turns<=1)this.say('Your '+this.R.obj.get(o.id).name+' goes out.');}}
    if(out)this.ui.changed('inv');};
  /* swimming tires you: a test of your swimming against how loaded you are, and once worn out every turn may hurt */
  G.tire=function(){const P=this.P,load=Math.floor(this.load()*32/Math.max(1,P.maxload)),r=this.test(P.skills.swimming,load);if(r<1&&P.swim<0x8c)P.swim+=roll(3-r,4);
    if(P.swim>0x78){const s=2-this.test(P.skills.swimming,load);if(s){this.ui.sound('swim');this.hurt(roll(2,s+2),'drown');this.ui.flash('#2040c0');}}};
  G.turn20=function(){const P=this.P,uw2=this.G.uw2,n=this.turns=(this.turns|0)+1;this.burn(1,n);if(P.dead)return;
    if(P.trip){P.trip--;this.ui.changed('trip');}
    if(this.on('regen'))this.healBy(-1);if(this.on('mana_regen'))this.manaBy(-1);
    if(P.swimming&&P.swim>0x50)this.tire();if(P.dead)return;
    /* Killorn Keep, once both its brain creatures are dead: 24 of these turns to be gone */
    if(uw2&&P.quest[50]&&!P.quest[54]){this.ui.shake&&this.ui.shake(.05);const k=P.quest[134]|0;P.quest[134]=k-1;if(k<=0){this.keepFalls(true);this.slain();return;}}
    if(P.dream>0&&--P.dream===0&&P.inDream){this.wakeFromDream();return;}
    if(n%3===0){if(P.poison>0){const p=P.poison;P.poison=p-1;this.hurt(p,'poison',true);if(P.dead)return;}const r=this.test(P.skills.mana,10);if(r>0)this.manaBy(-r);}
    if(n%(uw2?30:24)===0){this.feed(-3-rnd(4));if(P.drink>0)P.drink--;P.fatigue=Math.min(255,(P.fatigue|0)+1);P.unfed=Math.min(255,(P.unfed|0)+1);if(this.test(P.str,15)>0)this.healBy(-1);}
    this.ui.changed('stats');};
  G.slain=function(){const P=this.P;if(P.dead)return;P.hp=0;P.dead=true;this.ui.changed('stats');this.died();};
  G.keepFalls=function(run){const P=this.P;P.quest[54]=1;P.xclock[15]=(P.xclock[15]|0)+1;if(run)this.scdRun(1);};
  /* ---------- sleep ---------- */
  G.pass=function(h){const P=this.P;P.time+=h*60;if(this.G.uw2){P.xclock[0]=Math.floor(P.time/20)%72;this.scdRun(1);}this.burn(h*180,0);};
  /* how: 0 on the ground, 1 in a bedroll, 2 in a bed; -2 you drop where you stand */
  G.sleep=function(how){const P=this.P,uw2=this.G.uw2,w=i=>this.say(this.t1(i));if(how===true)how=1;how=how|0;
    if(how>=0){if(P.air||P.swimming||this.liquid(P.x,P.y)==='water'||(!uw2&&this.no===8)){w(20);return false;}
      if(uw2&&this.no>=64&&this.no<72&&P.inDream){this.wakeFromDream();return true;}
      const X=Math.floor(P.x),Y=Math.floor(P.y);if(this.npcs().some(n=>Math.abs(Math.floor(n.fx)-X)<=2&&Math.abs(Math.floor(n.fy)-Y)<=2&&n.act!=='dying'&&[4,5,9].includes(n.npc.goal)&&(n.npc.gtarg&1))){w(14);return false;}
      if(how===0&&this.all().some(o=>o.id===289))how=1;w(uw2&&how>0?21+how:15);w(16);}
    const first=2+rnd(5);P.spells=[];P.trip=0;this.ui.changed('trip');this.pass(first);if(uw2&&P.quest[50]&&!P.quest[54]){this.keepFalls(false);this.slain();return true;}
    if(P.poison>0){const p=P.poison;P.poison=0;this.hurt(p*(p+1)>>1,'poison',true);}if(P.dead)return true;
    if(this.ambush()){P.fatigue=Math.max(0,(P.fatigue|0)-(uw2?24:32));w(21);this.feed(-12-rnd(16));P.drink=Math.max(0,(P.drink|0)-16);this.ui.ending('sleep');this.ui.changed('stats');return true;}
    let more=7+rnd(4)-first;if(P.hp<10)more+=1+rnd(2);this.pass(more);
    const good=P.hunger>64&&how>0?1:0,k=Math.min(5,((P.fatigue|0)>>1)+2);P.fatigue=0;
    if(P.hunger>0){this.healBy(k*good+k-1);this.manaBy(-6);this.manaBy((k+1)*good+k-1);}else{w(17);if(uw2&&how>=0&&P.hp<=2)P.hp=1;else this.hurt(2,'hunger',true);}
    if(P.dead)return true;this.feed(-24-rnd(32));P.drink=Math.max(0,(P.drink|0)-32);
    let film=null;if(how>=0){if(uw2&&P.dream>0){w(24);P.quest[48]=1;this.vividDream();return true;}film=this.dream(good);}w(19-good);if(film)this.ui.film([film]);this.ui.ending('sleep');this.ui.changed('stats');return true;};
  /* one that hates you, hears you (three times its hearing squared) and can walk to you wakes you, half the time, and stands beside you */
  G.ambush=function(){const P=this.P,X=Math.floor(P.x),Y=Math.floor(P.y);for(const n of this.npcs()){const x=Math.floor(n.fx),y=Math.floor(n.fy),dx=x-X,dy=y-Y;if(Math.abs(dx)>8||Math.abs(dy)>8||n.act==='dying'||n.npc.attitude!==0||!rnd(2))continue;
      const h=((this.craw(n)||[])[0x1c]|0)>>4;if(dx*dx+dy*dy>3*h*h)continue;const at=this.wayTo(x,y,X,Y);if(!at)continue;this.moveNpc(n,at[0]+.5,at[1]+.5);n.fz=this.w.floorH(n.fx,n.fy);n.npc.goal=5;n.npc.gtarg=1;this.ui.changed('things');return true;}return false;};
  /* the last square before (X, Y) on a walk there from (x, y), or null */
  G.wayTo=function(x,y,X,Y){const T=this.L.tiles,from=new Map([[y*64+x,-1]]),q=[[x,y]];while(q.length&&from.size<600){const [a,b]=q.shift(),t=T[b*64+a];for(const [i,j] of [[0,1],[1,0],[0,-1],[-1,0]]){const c=a+i,d=b+j,k=d*64+c;if(c<0||d<0||c>63||d>63||from.has(k))continue;const u=T[k];if(!u||!u.type||Math.abs(u.floor-t.floor)>1)continue;
        if(u.list.some(o=>o.id>=320&&o.id<328&&(o.id&7)===6))continue;from.set(k,b*64+a);if(c===X&&d===Y)return a===x&&b===y?null:[a,b];q.push([c,d]);}}return null;};
  /* dreams, each once: the first game's first four in order (the second from level 2 down), the second's first four by how far the story is; then one
     of the others (six, or three) one sleep in four, or one in eight of the good ones. None in the first game after Garamon is laid to rest */
  G.dream=function(good){const P=this.P,uw2=this.G.uw2,F=(this.R.films||{}).dreams||[];let seen=uw2?P.quest[145]|0:P.dreamt===undefined?P.dreamt=(1<<(P.dreams|0))-1:P.dreamt,n=-1;
    if(uw2){for(let i=0;i<4;i++)if((P.xclock[1]|0)>=[4,6,10,14][i]&&!(seen>>i&1))n=i;}else n=!(seen&1)?0:this.no>0&&!(seen&2)?1:!(seen&4)?2:!(seen&8)?3:-1;
    if(n<0&&!rnd(good*4+4)){n=4+rnd(uw2?3:6);if(seen>>n&1)n=-1;}if(n<0||!F[n]||P.noDreams)return null;seen|=1<<n;if(uw2)P.quest[145]=seen;else P.dreamt=seen;return F[n];};
  /* the dream plant slept on: you wake in the Ethereal Void for a while, then where you lay down */
  G.vividDream=function(){const P=this.P,at=[[32,28],[25,13],[38,32],[14,40]],k=rnd(8),i=k<4?k:0;P.inDream={no:this.no,x:P.x,y:P.y,yaw:P.yaw};P.dream=2+rnd(4);const x=at[i][0]+(i?rnd(2):0),y=at[i][1]+(i?rnd(2):0);this.enter(68,x+.5,y+.5);this.ui.flash('#a060ff');this.ui.changed('stats');};
  G.wakeFromDream=function(){const P=this.P,d=P.inDream;P.inDream=null;P.dream=0;if(!d)return;this.enter(d.no,d.x,d.y,d.yaw);this.ui.flash('#a060ff');this.say(this.t1(25));this.ui.changed('stats');};
}
const api={install};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWSurvive=api;
})(typeof self!=='undefined'?self:this);
