/* Rabblings Engine: Aces of the Deep's ceremonies and newspapers after a war patrol, as the shell plays them (PS.EXE, read in
   round 10; our own code, the pictures and films from the player's own copy). Classic draws them as the original; every one can
   be skipped with its Skip button, a tap anywhere, or Escape, Enter or Space (the original skips on a key, 0xCF03).

     RabAotdFilms.create(A, {words, mask}) -> F
       F.port(home, cls, region, emblem, {merchants, escorts, warships})   the port (0xCF9A): going out before a war patrol
                               (home false: mirrored, to the left) and coming home (pennants for the ships sunk)
       F.medal(m, name)        the medal ceremony (0xDA98): MEDAL.DDA, then the step's own film (0x46B9C: 1 CROSS2, 2 CLOVER2,
                               3 SWORDS2, 4 DIAMOND) over the open case, the medal's name at y 10 in MEDAL.FNT throughout
       F.rank(name, rank)      the promotion (0xE5AE): RANK.DDA in RANK.PAL, the new rank's sleeve, shoulder and collar pieces (no words)
       F.paper(event, words)   the newspaper (0xDC36): PAPER.SCR with the headline (NEWS1.FNT, centred over 247 at y 71) and the
                               small picture (INNERPIC.BMP at 76,106), then the insert (INSERTS.BMP) grown from it, the event's
                               film at 100,46 and the words in it (NEWS2.FNT, 128 wide at 22,97). Events (table 0x46BD0):
                               0 lost (DPTHCG), 1 captured (PRISONR2), 2 aircraft (STRAFED2), 3 medal, 4 promoted, 5 war over
       F.active, F.draw(now) -> {px, pal} | null, F.skip(), F.done (a queue: each played in turn)
   Timing: the program waits in ticks of its own clock (0x140CA, 0x14102); seen in DOSBox in round 12 as 1/60 s (the paper's 240
   ticks took 4.0 s; the port's 320 steps of 5 ticks about 26 s). The port, the paper, the medal were filmed in the original
   (a career's patrols, DOSBox) and matched; the rank's film too (round 12, its frames read right from round 13). */
(function(root){'use strict';
const W=320,H=200,TICK=1000/60;
function create(A,o){o=o||{};const S=root.RabAotdShell||require('./aotdshell.js'),RA=root.RabAotd||require('./aotdfiles.js'),MK=root.RabAotdMask||require('./aotdmask.js');
  const film=n=>{const k='dda:'+n;if(!A.cache.has(k)){let F=null;try{const f=A.file(n);F=f?RA.dda(f):null;if(F&&MK.film){if(MK.filmPal)MK.filmPal(A.pal(/rank/.test(n)?'rank.pal':/medal|cross|clover|swords|diamond/.test(n)?'medal.pal':'paper.pal')||new Uint8Array(1024));MK.film(n,F);}}catch(e){F=null;}A.cache.set(k,F);}return A.cache.get(k);};
  const Q=[];let cur=null;
  const F={get active(){return !!cur||Q.length>0;},
    get queue(){return (cur?[cur.kind]:[]).concat(Q.map(q=>q.kind));},
    medal(m,name){Q.push({kind:'medal',m,name});},rank(name,r){Q.push({kind:'rank',name,rank:r});},paper(ev,head,body){Q.push({kind:'paper',ev,head,body});},
    skip(){if(!cur){cur=Q.shift()||null;if(cur){cur.t0=null;cur.stage=0;}}if(cur){if(cur.kind==='paper'&&cur.stage===0){cur.stage=1;cur.t0=null;return;}cur=null;}},
    draw(now){if(!cur){cur=Q.shift()||null;if(!cur)return null;cur.t0=null;cur.stage=0;}if(cur.t0===null)cur.t0=now;const t=(now-cur.t0)/TICK,px=new Uint8Array(W*H);
      if(cur.kind==='medal')return medal(cur,t,px,now);if(cur.kind==='rank')return rank(cur,t,px,now);return paper(cur,t,px,now);}};
  const blitF=(px,D,fr,x,y,key)=>{if(!D||!D.frames.length)return;const f=D.frames[Math.max(0,Math.min(D.frames.length-1,fr))];for(let j=0;j<D.h;j++){const yy=y+j;if(yy<0||yy>=H)continue;for(let i=0;i<D.w;i++){const xx=x+i;if(xx<0||xx>=W)continue;const v=f[j*D.w+i];if(key&&v===0)continue;px[yy*W+xx]=v;}}};
  const fade=(pal,k)=>{const p=new Uint8Array(pal);k=Math.max(0,Math.min(1,k));for(let i=0;i<1024;i++)if(i%4!==3)p[i]=Math.round(pal[i]*k);return p;};
  const brightest=pal=>{let k=1,b=-1;for(let i=1;i<256;i++){const v=pal[i*4]+pal[i*4+1]+pal[i*4+2];if(v>b){b=v;k=i;}}return k;};
  const centred=(px,font,t,y,ink,w)=>{if(!A.font(font))font='sw_sml4.fnt';const tw=S.measure(A,font,t);S.text(A,px,font,t,Math.max(0,((w||W)-tw)>>1),y,[0,ink,ink,ink]);};
  const done=()=>{cur=null;return null;};
  /* 0xDA98 (seen in DOSBox, round 12): the name over the case's first frame, faded in over 64 steps of 2 ticks, 60 ticks, the case
     opening (MEDAL.DDA, 6 ticks a frame), then the medal's own film over it (table 0x46B9C by the step: 1 the Knight's Cross CROSS2,
     2 Oak Leaves CLOVER2, 3 Swords SWORDS2, 4 Diamonds DIAMOND), its name redrawn each frame, 180 ticks, faded out over 64 steps of 2 */
  function medal(c,t,px,now){const pal=A.pal('medal.pal')||new Uint8Array(1024),M=film('medal.dda'),fl=[null,'cross2.dda','clover2.dda','swords2.dda','diamond.dda'][c.m],F2=fl?film(fl):null;
    const nM=M?M.frames.length:0,n2=F2?F2.frames.length:0,tIn=128,t1=tIn+60,t2=t1+Math.max(0,nM-2)*6,t3=t2+Math.max(0,n2-1)*6,t4=t3+180,tEnd=t4+128;if(t>=tEnd)return done();
    if(M)px.fill(M.bg|0);blitF(px,M,t<t1?0:Math.min(nM-1,1+Math.floor((t-t1)/6)),M?M.x0:0,M?M.y0:0);   /* the screen round the film's box is its first frame's colour (round 13) */if(F2&&t>=t2)blitF(px,F2,Math.min(n2-1,1+Math.floor((t-t2)/6)),F2.x0,F2.y0,true);   /* over the open case (seen: the case stays) */
    centred(px,'medal.fnt',c.name||'',10,brightest(pal));
    return {px,pal:fade(pal,t<tIn?t/tIn:t>t4?1-(t-t4)/128:1),skip:true};}
  /* 0xE5AE (read in round 12; seen in DOSBox: no words on it): RANK.DDA in RANK.PAL, no fade in; on each frame from the third the
     new rank's sleeve (RANKPART.BMP frame + 3 up to Oberleutnant, + 7 to Kapitanleutnant, at 136,135), from the fourth his shoulder piece
     (frame - 4, or - 1, at 46,8), and from the third the collar's piece (frame + 11 at 150,0: the program passes no medal, so always); a frame
     each as fast as it is unpacked and copied to the screen (the loop 0xE60F waits for nothing but the key check 0xCF03; seen in round 13:
     the whole uniform in the first picture after black, filmed at 5 a second; ours 2 ticks a frame); then the glints (RANKPART 18 to 22 and back, 3 ticks each, moving 4 pixels in and out) on the sleeve
     (131,176) and the shoulder (91,8), and from Kapitanleutnant at 200,25; 120 ticks; faded out over 64 steps of a tick */
  function rank(c,t,px,now){const pal=A.pal('rank.pal')||new Uint8Array(1024),R=film('rank.dda'),n=R?R.frames.length:0,RP=A.pics('rankpart.bmp')||[],rk=c.rank|0,FT=2;   /* the program's figure is the new rank (round 13, seen: the promotion to Kapitanleutnant, 2, shows 2.5 stripes, RANKPART
       10 to 13): up to 1 RANKPART 6 to 9 (two stripes) and shoulder 0 to 2; 2 sleeve 10 to 13 and shoulder 3 to 5; higher, neither (as the program: 0xE63F) */
    const tF=Math.max(0,n-1)*FT,G=[[131,176],[91,8]].concat(rk>=2?[[200,25]]:[]),tG=tF+G.length*27,t2=tG+120,tEnd=t2+64;if(t>=tEnd)return done();
    const si=Math.min(n-1,1+Math.floor(t/FT));if(R&&R.frames.length){px.fill(R.bg|0);blitF(px,R,si-1,R.x0,R.y0);}   /* the loop 0xE60F: si 1 to frames - 1, each a step of
       the film (0x14A46: the first call shows frame 0), so frames 0 to 5 are shown; the seventh, which puts the screen back as frame 0 found it (a loop's
       last frame), is never reached. Frame 0 fills the whole screen with one colour (round 13) */
    if(si>2&&rk<=2){const sl=RP[si+(rk===2?7:3)];if(sl)S.blit(px,sl,136,135);}if(si>2){const co=RP[si+11];if(co)S.blit(px,co,150,0);}
    if(si>3&&rk<=2){const sh=RP[si-(rk===2?1:4)];if(sh)S.blit(px,sh,46,8);}
    if(t>=tF&&t<tG){const g=Math.floor((t-tF)/27),k=Math.floor(((t-tF)%27)/3),di=18+k,off=di<=22?4-k:k-4,pic=RP[di<=22?di:44-di],P0=G[g];if(pic&&P0)S.blit(px,pic,P0[0]+off,P0[1]+off);}
    return {px,pal:t>t2?fade(pal,1-(t-t2)/64):pal,skip:true};}
  /* 0xDC36 (seen in DOSBox, round 12: 240 ticks measured as 4.0 s, so a tick is 1/60 s): the page faded in over 64 steps of 2 ticks,
     240 ticks to read it, then its colours 0 to 191 dimmed to 34/64 over 30 steps of 3 ticks, 60 ticks; the insert grows from the small
     picture's place (76,106) to the middle of the screen in 10 steps, 60 ticks, the event's film in it at 100,46 (3 ticks a frame, once)
     or 120 ticks, 240 ticks, then everything faded out from 33/64 over 34 steps of 2 ticks */
  const EV=[{pic:0,film:'dpthcg.dda'},{pic:1,film:'prisonr2.dda'},{pic:2,film:'strafed2.dda'},{pic:3},{pic:3},{pic:1},{pic:1}];
  const dim=(pal,k,upto)=>{const p=new Uint8Array(pal);for(let i=0;i<upto*4;i++)if(i%4!==3)p[i]=Math.round(pal[i]*k);return p;};
  function paper(c,t,px,now){const pal=A.pal('paper.pal')||new Uint8Array(1024),E=EV[c.ev]||EV[0],ink=(()=>{let k=1,b=1e9;for(let i=1;i<256;i++){const v=pal[i*4]+pal[i*4+1]+pal[i*4+2];if(v<b){b=v;k=i;}}return k;})();
    const scr=A.scr('paper.scr');if(scr)px.set(scr.px);const IP=A.pics('innerpic.bmp'),ip=IP&&IP[E.pic];if(ip)S.blit(px,ip,76,106);centred(px,'news1.fnt',c.head||'',71,ink,247);
    if(c.stage===0){if(t>=128+240+90+60){c.stage=1;c.t0=now;}return {px,pal:t<128?fade(pal,t/128):t<368?pal:dim(pal,1-Math.min(30,Math.floor((t-368)/3)+1)/64,192),skip:true};}
    const dpal=dim(pal,34/64,192),IS=A.pics('inserts.bmp'),is=IS&&IS[E.pic],iw=is?is.w:176,ih=is?is.h:158,tq=v=>Math.trunc(v),ox=76-10*tq((76-tq((W-iw)/2))/10),oy=106-10*tq((106-tq((H-ih)/2))/10),   /* 0xE068: ten whole steps from 76,106, so it stops short of the middle (seen: 4 right, 7 lower) */
      FD=E.film?film(E.film):null,n=FD?FD.frames.length:0;
    const zs=Math.min(10,Math.floor(t/2)),tz=20;
    if(is){if(zs<10){const sw=Math.round((ip?ip.w:40)+(iw-(ip?ip.w:40))*zs/10),sh=Math.round((ip?ip.h:30)+(ih-(ip?ip.h:30))*zs/10),sx=Math.round(76+(ox-76)*zs/10),sy=Math.round(106+(oy-106)*zs/10);
        for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){const v=is.px[Math.floor(j*ih/sh)*iw+Math.floor(i*iw/sw)];const X=sx+i,Y=sy+j;if(X>=0&&X<W&&Y>=0&&Y<H)px[Y*W+X]=v;}return {px,pal:dpal,skip:true};}
      const ins={w:iw,h:ih,px:new Uint8Array(is.px),kind:is.kind};
      const lines=[];let ln='';const nf=A.font('news2.fnt')?'news2.fnt':'sw_sml4.fnt';for(const w of String(c.body||'').split(' ')){const tr=ln?ln+' '+w:w;if(S.measure(A,nf,tr)>128&&ln){lines.push(ln);ln=w;}else ln=tr;}if(ln)lines.push(ln);
      S.blit(px,ins,ox,oy);lines.slice(0,6).forEach((l,k)=>S.text(A,px,nf,l,ox+22,oy+97+k*9,[0,ink,ink,ink]));}
    const tf=tz+60,tl=tf+(FD?Math.max(0,n-1)*3:120),tw=tl+240,tEnd=tw+68;if(t>=tEnd)return done();
    if(FD&&t>=tf)blitF(px,FD,Math.min(n-1,Math.floor((t-tf)/3)),100,46);
    return {px,pal:t<tw?dpal:fade(pal,(33-Math.floor((t-tw)/2))/64),skip:true};}
  /* the port (0xCF9A, "Port animations on"; seen in DOSBox in round 12, going out and coming home): the base's quay (NORWAY, PORT or
     FRANCE.SCR, 0xD9ED) with the crowd's still pieces drawn on it once (CROWD.BMP 0 at x - 3 and 4 at x + 17, the region's x, y from
     0x46A6C) and on PORT.SCR the chimney's smoke (SMOKE.BMP 0 at 183,0); then each step (2 pixels, 5 ticks, 320 steps): the crowd's
     moving pieces (CROWD 1 to 3 at 23, 5 to 9 at 126, feet on y + 3; the band 10 to 20 at 200, y - 4; each a frame on every third
     step), the boat's three pieces (SUBII, SUBVII, SUBIX.BMP) and her emblem, coming home from the left bow first and going out to the
     left mirrored (0xD0C1); coming home, two lines from the mast's head to the bow and stern (colour 64) with a pennant for each ship
     sunk (0xD38D, at most 24, six pixels apart down each line: warships PENNANTB, escorts PENNANTR, merchants PENNANTS, each waving
     through its 8 frames), and the war ensign (GERMFLAG.BMP, 17 frames, 0xD58C) at her stern; faded in and out over 16 steps.
     The ensign is drawn only with historical markings on (RabAotdMask.optIn): Plain leaves it off. */
  F.port=(home,cls,region,emblem,n)=>{Q.push({kind:'port',home,cls,region,emblem,n:n||{}});};
  const CLS=[[376,31,272,109,477,110,255,68],[259,8,153,117,387,106,145,60],[253,23,144,107,366,106,137,50]],EMB=[[387,151],[306,122],[278,117]],
    CROWD=[[23,120],[23,120],[23,101]],PF=[0,2,4,6,1,3,5,7,0,2,4,6,1,3,5,7,0,2,4,6,1,3,5,7];
  /* the program's blit flags (0x1ED12): 2 mirrored left to right, 1 upside down */
  const blitM=(px,P,x,y,f)=>{if(!P)return;f=f===true?2:f|0;for(let j=0;j<P.h;j++){const yy=y+j;if(yy<0||yy>=H)continue;const r=f&1?P.h-1-j:j;for(let i=0;i<P.w;i++){const xx=x+i;if(xx<0||xx>=W)continue;const v=P.px[r*P.w+(f&2?P.w-1-i:i)];if(v===0)continue;px[yy*W+xx]=v;}}};
  const line=(px,x0,y0,x1,y1,c)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);if(x>=0&&x<W&&y>=0&&y<H)px[y*W+x]=c;}};
  function port(c,t,px,now){const pal=A.pal('port.pal')||new Uint8Array(1024),rg=c.region|0,scr=A.scr(['norway.scr','port.scr','france.scr'][rg]||'port.scr');if(scr)px.set(scr.px);
    const step=Math.floor(t/5);if(step>=320)return done();const si=step*2,home=!!c.home,k=c.cls|0,T=CLS[k]||CLS[1],m=!home;
    const CR=A.pics('crowd.bmp')||[],CX=(CROWD[rg]||CROWD[1])[0],CY=(CROWD[rg]||CROWD[1])[1],a=Math.floor(step/3);
    if(CR[0])S.blit(px,CR[0],CX-3,CY);if(CR[4])S.blit(px,CR[4],CX+17,CY);if(rg===1){const SM=A.pics('smoke.bmp');if(SM&&SM[0])S.blit(px,SM[0],183,0);}
    const c1=CR[1+a%3],c2=CR[5+a%5],c3=CR[10+a%11];if(c1)S.blit(px,c1,23,CY+3-c1.h);if(c2)S.blit(px,c2,126,CY+3-c2.h);if(c3)S.blit(px,c3,200,CY-4);
    const P=A.pics(['subii.bmp','subvii.bmp','subix.bmp'][k]||'subvii.bmp')||[];
    const xs=home?[si-639,si-319,si]:[639-si,319-si,-si+(k===0?111:0)];
    [2,1,0].forEach(q=>{const p=P[q];if(p)blitM(px,p,xs[q],H-p.h,m?2:0);});
    const E=EMB[k],EP=A.pics('emblem.bmp'),ep=EP&&EP[c.emblem|0];if(ep&&E)blitM(px,ep,(home?E[0]-640+si:960-E[0]-si)-(ep.w>>1),E[1]-(ep.h>>1),m?2:0);
    if(home){const o=si-640,mx=T[0]+o,my=T[1];line(px,mx,my,T[2]+o,T[3],64);line(px,mx,my,T[4]+o,T[5],64);
      const n=c.n||{},kinds=[];for(let q=0;q<(n.warships|0);q++)kinds.push(1);for(let q=0;q<(n.escorts|0);q++)kinds.push(2);for(let q=0;q<(n.merchants|0);q++)kinds.push(0);
      const SETS=['pennants.bmp','pennantb.bmp','pennantr.bmp'].map(f=>A.pics(f)||[]),pw=(SETS[0][0]||{w:32}).w,ex=mx-pw;
      kinds.slice(0,24).forEach((kd,i)=>{const fr=(PF[i]+step)%8,pic=SETS[kd][fr];if(!pic)return;
        if(i<12){const dy=i*6,dx=Math.trunc((T[0]-T[2])*dy/(T[3]-T[1]));blitM(px,pic,ex-dx+8,T[1]+dy,false);}
        else{const dy=i*6-77,dx=Math.trunc((T[4]-T[0])*dy/(T[5]-T[1]));blitM(px,pic,ex+dx+31,T[1]+dy,1);}});}
    const GF=A.pics('germflag.bmp'),gf=GF&&GF[step%17];if(gf&&MK.optIn)blitM(px,gf,home?T[6]-gf.w+si-640:960-si-T[6],T[7],home?2:0);
    const kf=si<32?si*2/64:si>=608?(639-si)*2/64:1;return {px,pal:fade(pal,kf),skip:true};}
  const draw0=F.draw;F.draw=now=>{if(cur&&cur.kind==='port'){if(cur.t0===null)cur.t0=now;const t=(now-cur.t0)/TICK,px=new Uint8Array(W*H);return port(cur,t,px,now);}
    if(!cur&&Q[0]&&Q[0].kind==='port'){cur=Q.shift();cur.t0=now;cur.stage=0;const px=new Uint8Array(W*H);return port(cur,0,px,now);}return draw0(now);};
  return F;}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdFilms=api;
})(typeof window!=='undefined'?window:globalThis);
