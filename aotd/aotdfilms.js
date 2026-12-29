/* Rabblings Engine: Aces of the Deep's ceremonies and newspapers after a war patrol, as the shell plays them (PS.EXE, read in
   round 10; our own code, the pictures and films from the player's own copy). Classic draws them as the original; every one can
   be skipped with its Skip button, a tap anywhere, or Escape, Enter or Space (the original skips on a key, 0xCF03).

     RabAotdFilms.create(A, {words, mask}) -> F
       F.medal(m, name)        the medal ceremony (0xDA98): MEDAL.DDA, then the medal's own film (CROSS2, CLOVER2, SWORDS2, DIAMOND
                               .DDA by 0x46B9C: the Knight's Cross and its steps; the Iron Cross has the case's film alone, reading),
                               the medal's name over it centred at y 10 in MEDAL.FNT, faded in and out (64 steps)
       F.rank(name)            the promotion (0xE5AE): RANK.DDA in RANK.PAL with the new rank's name
       F.paper(event, words)   the newspaper (0xDC36): PAPER.SCR with the headline (NEWS1.FNT, centred over 247 at y 71) and the
                               small picture (INNERPIC.BMP at 76,106), then the insert (INSERTS.BMP) with the event's film in its
                               photograph (at 25,21) and the words under it (NEWS2.FNT, 128 wide at 22,97). Events (table 0x46BD0):
                               0 lost (DPTHCG), 1 captured (PRISONR2), 2 aircraft (STRAFED2), 3 medal, 4 promoted, 5 war over
       F.active, F.draw(now) -> {px, pal} | null, F.skip(), F.done (a queue: each played in turn)
   Timing: the program waits in ticks (0x140CA); taken as 60 a second (reading). */
(function(root){'use strict';
const W=320,H=200,TICK=1000/60;
function create(A,o){o=o||{};const S=root.RabAotdShell||require('./aotdshell.js'),RA=root.RabAotd||require('./aotdfiles.js'),MK=root.RabAotdMask||require('./aotdmask.js');
  const film=n=>{const k='dda:'+n;if(!A.cache.has(k)){let F=null;try{const f=A.file(n);F=f?RA.dda(f):null;if(F&&MK.film){if(MK.filmPal)MK.filmPal(A.pal(/rank/.test(n)?'rank.pal':/medal|cross|clover|swords|diamond/.test(n)?'medal.pal':'paper.pal')||new Uint8Array(1024));MK.film(n,F);}}catch(e){F=null;}A.cache.set(k,F);}return A.cache.get(k);};
  const Q=[];let cur=null;
  const F={get active(){return !!cur||Q.length>0;},
    get queue(){return (cur?[cur.kind]:[]).concat(Q.map(q=>q.kind));},
    medal(m,name){Q.push({kind:'medal',m,name});},rank(name){Q.push({kind:'rank',name});},paper(ev,head,body){Q.push({kind:'paper',ev,head,body});},
    skip(){if(!cur){cur=Q.shift()||null;if(cur){cur.t0=null;cur.stage=0;}}if(cur){if(cur.kind==='paper'&&cur.stage===0){cur.stage=1;cur.t0=null;return;}cur=null;}},
    draw(now){if(!cur){cur=Q.shift()||null;if(!cur)return null;cur.t0=null;cur.stage=0;}if(cur.t0===null)cur.t0=now;const t=(now-cur.t0)/TICK,px=new Uint8Array(W*H);
      if(cur.kind==='medal')return medal(cur,t,px,now);if(cur.kind==='rank')return rank(cur,t,px,now);return paper(cur,t,px,now);}};
  const blitF=(px,D,fr,x,y)=>{if(!D||!D.frames.length)return;const f=D.frames[Math.max(0,Math.min(D.frames.length-1,fr))];for(let j=0;j<D.h;j++){const yy=y+j;if(yy<0||yy>=H)continue;for(let i=0;i<D.w;i++){const xx=x+i;if(xx<0||xx>=W)continue;px[yy*W+xx]=f[j*D.w+i];}}};
  const fade=(pal,k)=>{const p=new Uint8Array(pal);k=Math.max(0,Math.min(1,k));for(let i=0;i<1024;i++)if(i%4!==3)p[i]=Math.round(pal[i]*k);return p;};
  const brightest=pal=>{let k=1,b=-1;for(let i=1;i<256;i++){const v=pal[i*4]+pal[i*4+1]+pal[i*4+2];if(v>b){b=v;k=i;}}return k;};
  const centred=(px,font,t,y,ink,w)=>{if(!A.font(font))font='sw_sml4.fnt';const tw=S.measure(A,font,t);S.text(A,px,font,t,Math.max(0,((w||W)-tw)>>1),y,[0,ink,ink,ink]);};
  const done=()=>{cur=null;return null;};
  /* 0xDA98: fade in 64 steps of 2 ticks, 60 ticks, the case's film (6 ticks a frame), the medal's film with its name, 180 ticks, fade out */
  function medal(c,t,px,now){const pal=A.pal('medal.pal')||new Uint8Array(1024),M=film('medal.dda'),fl=['cross2.dda','clover2.dda','swords2.dda','diamond.dda'][c.m-2],F2=fl?film(fl):null;
    const nM=M?M.frames.length:0,n2=F2?F2.frames.length:0,tIn=128,t1=tIn+60,t2=t1+nM*6,t3=t2+n2*6,t4=t3+180,tEnd=t4+128;if(t>=tEnd)return done();
    if(t<t2||!F2)blitF(px,M,t<t1?0:Math.floor((t-t1)/6),M?M.x0:0,M?M.y0:0);else blitF(px,F2,Math.floor((t-t2)/6),F2.x0,F2.y0);
    if(t>=t2&&F2||!F2)centred(px,'medal.fnt',c.name||'',10,brightest(pal));
    return {px,pal:fade(pal,t<tIn?t/tIn:t>t4?1-(t-t4)/128:1),skip:true};}
  /* 0xE5AE: the film, 120 ticks, fade out */
  function rank(c,t,px,now){const pal=A.pal('rank.pal')||new Uint8Array(1024),R=film('rank.dda'),n=R?R.frames.length:0,tIn=64,t1=tIn+n*6,t2=t1+120,tEnd=t2+64;if(t>=tEnd)return done();
    blitF(px,R,Math.floor(Math.max(0,t-tIn)/6),R?R.x0:0,R?R.y0:0);centred(px,'medal.fnt',c.name||'',180,brightest(pal));
    return {px,pal:fade(pal,t<tIn?t/tIn:t>t2?1-(t-t2)/64:1),skip:true};}
  /* 0xDC36: the page faded in over 30 steps of 3 ticks, 240 ticks to read it (a key goes on), then the insert with its film */
  const EV=[{pic:0,film:'dpthcg.dda'},{pic:1,film:'prisonr2.dda'},{pic:2,film:'strafed2.dda'},{pic:3},{pic:3},{pic:1},{pic:1}];
  function paper(c,t,px,now){const pal=A.pal('paper.pal')||new Uint8Array(1024),E=EV[c.ev]||EV[0],ink=(()=>{let k=1,b=1e9;for(let i=1;i<256;i++){const v=pal[i*4]+pal[i*4+1]+pal[i*4+2];if(v<b){b=v;k=i;}}return k;})();
    if(c.stage===0){const scr=A.scr('paper.scr');if(scr)px.set(scr.px);const IP=A.pics('innerpic.bmp'),ip=IP&&IP[E.pic];if(ip)S.blit(px,ip,76,106);
      centred(px,'news1.fnt',c.head||'',71,ink,247);if(t>=90+240){c.stage=1;c.t0=now;}return {px,pal:fade(pal,t/90),skip:true};}
    const IS=A.pics('inserts.bmp'),is=IS&&IS[E.pic],ox=(W-(is?is.w:176))>>1,oy=(H-(is?is.h:158))>>1,FD=E.film?film(E.film):null,n=FD?FD.frames.length:0;
    if(is)S.blit(px,is,ox,oy);if(FD)blitF(px,FD,Math.floor(t/6)%Math.max(1,n),ox+25,oy+21);
    const lines=[];let ln='';for(const w of String(c.body||'').split(' ')){const tr=ln?ln+' '+w:w;if(S.measure(A,A.font('news2.fnt')?'news2.fnt':'sw_sml4.fnt',tr)>128&&ln){lines.push(ln);ln=w;}else ln=tr;}if(ln)lines.push(ln);
    lines.slice(0,6).forEach((l,k)=>S.text(A,px,A.font('news2.fnt')?'news2.fnt':'sw_sml4.fnt',l,ox+22,oy+97+k*9,[0,ink,ink,ink]));
    if(t>=Math.max(240,n*6*2))return done();return {px,pal,skip:true};}
  /* the port (0xCF9A, "Port animations on"): the boat glides past the base's quay (NORWAY, PORT or FRANCE.SCR by the base, 0xD9ED), her
     three pieces (SUBII, SUBVII or SUBIX.BMP by her class) side by side along the screen's foot, 2 pixels each 5 ticks over 640,
     coming home from the left (0xD0C1: the bow piece at x, the middle at x - 319, the stern at x - 639), going out the other way;
     her emblem on the tower (0x46AA8, by the class); faded in and out over 32 steps. Not drawn yet: the pennants for the ships
     sunk on the jumping wire (0xD38D), the crowd, the band, the smoke and the flag (0xD644) */
  F.port=(home,cls,region,emblem)=>{Q.push({kind:'port',home,cls,region,emblem});};
  function port(c,t,px,now){const pal=A.pal('port.pal')||new Uint8Array(1024),scr=A.scr(['norway.scr','port.scr','france.scr'][c.region|0]||'port.scr');if(scr)px.set(scr.px);
    const si=Math.min(640,Math.floor(t/5)*2);if(t/5*2>=640+2)return done();const P=A.pics(['subii.bmp','subvii.bmp','subix.bmp'][c.cls|0]||'subvii.bmp')||[];
    const xs=[si-639,si-319,si];   /* ours: the same way out as home (the program's way out not followed) */
    [0,1,2].forEach(k=>{const p=P[k];if(p)S.blit(px,p,xs[k],H-p.h);});
    const E=[[387,151],[306,122],[278,117]][c.cls|0],EP=A.pics('emblem.bmp'),ep=EP&&EP[c.emblem|0];if(ep&&E){const x=si-640+E[0]-(ep.w>>1),y=E[1]-(ep.h>>1);S.blit(px,ep,x,y);}
    const k=si<64?si/64:si>576?(640-si)/64:1;return {px,pal:fade(pal,k),skip:true};}
  const draw0=F.draw;F.draw=now=>{if(cur&&cur.kind==='port'){if(cur.t0===null)cur.t0=now;const t=(now-cur.t0)/TICK,px=new Uint8Array(W*H);return port(cur,t,px,now);}
    if(!cur&&Q[0]&&Q[0].kind==='port'){cur=Q.shift();cur.t0=now;cur.stage=0;const px=new Uint8Array(W*H);return port(cur,0,px,now);}return draw0(now);};
  return F;}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdFilms=api;
})(typeof window!=='undefined'?window:globalThis);
