/* Sound that comes from somewhere: it has a direction and a distance, is muffled behind walls, and echoes by the size of
   the room. For any game; it plays the sounds the game's mixer (audio/mixer.js) already holds. Our own code.
     const A = RabSpace.create(MIX, {unit, blocked(from, to) -> 0 (clear) .. 1 (a solid wall between)})
     A.listen({x, y, z, yaw, pitch})                 where the player's head is; call it every frame (yaw as Three.js turns a camera)
     const s = A.play('growl', {x, y, z, vol, rate, loop, range, follow})    range: metres at which it can no longer be heard;
     s.x = ..., s.vol = .5, s.stop(), s.done         follow: anything with x, y, z (or a .position)
     A.from(node, {the same}) -> s                   a sound the game makes for itself (its own synthesiser's node), put in its place; it lasts until s.stop()
     A.room('hall')                                  none | closet | room | hall | cave | cathedral | sewer | outdoors, or {size, damp, wet}
     A.measure(cast)                                 finds the room by itself: cast(dx, dy, dz) -> metres to the wall that way, or Infinity
     A.update(dt)                                    once a frame, after listen
   Left and right come from loudness, behind you from a duller sound; {panning: 'HRTF'} uses the browser's model of the ears instead.
   Nothing is heard before the player has touched the page (the browser's rule): sounds asked for earlier are dropped, loops wait. */
(function(root){
'use strict';
const ROOMS={none:{size:0,wet:0},outdoors:{size:.9,damp:.75,wet:.05},closet:{size:.12,damp:.8,wet:.14},room:{size:.3,damp:.6,wet:.2},hall:{size:.6,damp:.45,wet:.3},cave:{size:.75,damp:.55,wet:.38},cathedral:{size:1,damp:.25,wet:.45},sewer:{size:.65,damp:.2,wet:.45}};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
/* how loud at a distance (metres): full close by, silent at the range, falling fast at first as real sound does */
function loud(d,range){if(d>=range)return 0;const k=1/(1+Math.max(0,d-1)*.35),end=1-Math.pow(d/range,4);return k*end;}
/* what the ears of the player make of a wall between: quieter, and the high notes gone */
function muffle(block){const b=clamp(block,0,1);return {gain:1-.62*b,cut:18000*Math.pow(420/18000,b)};}
/* the size of a place from how far its walls are in a ring of directions round the player */
function judge(ds){const n=ds.length;if(!n)return {...ROOMS.none};let open=0,sum=0;for(const d of ds){if(!isFinite(d)||d>60)open++;sum+=Math.min(60,isFinite(d)?d:60);}const o=open/n,mean=(sum-open*60)/Math.max(1,n-open);
  if(o>.45)return {...ROOMS.outdoors};const size=clamp(Math.log2(1+mean)/4.4,.08,1);return {size,damp:clamp(.75-size*.45,.2,.8),wet:clamp(.1+size*.34,0,.45)*(1-o*1.5>0?1-o*1.5:0)+.03};}
const RING=[];for(let i=0;i<12;i++){const a=i*Math.PI/6;RING.push([Math.cos(a),0,Math.sin(a)]);}RING.push([0,1,0],[.6,.6,.5],[-.6,.6,-.5]);
function create(mixer,o){o=o||{};const unit=o.unit||1,blocked=o.blocked||(()=>0),live=new Set(),ear={x:0,y:0,z:0,yaw:0,pitch:0};let bus=null,wetGain=null,conv=null,now={size:-1},ctx=null,turn=0,enabled=true;
  const maxVoices=o.voices||24;
  function ready(){if(bus)return true;const c=mixer.context&&mixer.context(),out=mixer.output&&mixer.output();if(!c||!out)return false;ctx=c;bus=c.createGain();bus.connect(out);conv=c.createConvolver();wetGain=c.createGain();wetGain.gain.value=0;conv.connect(wetGain);wetGain.connect(out);return true;}
  /* an echo we make ourselves: noise dying away, its high notes first, with a few early bounces */
  function echo(r){const sr=ctx.sampleRate,len=Math.max(1,Math.floor(sr*(.18+r.size*r.size*3.2))),b=ctx.createBuffer(2,len,sr);let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2147483648-1;};
    for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let low=0;for(let i=0;i<len;i++){const t=i/len,cut=Math.exp(-t*6*(r.damp==null?.5:r.damp));low+=(rnd()-low)*clamp(cut,.04,1);d[i]=low*Math.pow(1-t,2.2);}
      for(let k=1;k<6;k++){const p=Math.floor(sr*(.004+.05*r.size*k*(1+.13*ch*(k%2))));if(p<len)d[p]+=(k%2?.9:-.7)/k;}}return b;}
  function room(r){const q=typeof r==='string'?ROOMS[r]||ROOMS.none:r||ROOMS.none;if(!ready())return q;if(Math.abs(q.size-now.size)>.07||(now.damp||0)!==(q.damp||0)&&Math.abs((now.damp||0)-(q.damp||0))>.12){if(q.size>0)conv.buffer=echo(q);now=q;}wetGain.gain.setTargetAtTime(q.wet||0,ctx.currentTime,.25);return q;}
  function place(s,first){const f=s.follow,p=f?(f.position||f):s;const x=p.x+(f?s.dx||0:0),y=(p.y||0)+(f?s.dy||0:0),z=p.z+(f?s.dz||0:0),d=Math.hypot(x-ear.x,y-ear.y,z-ear.z)/unit;
    s.dist=d;if(first||turn%6===s.slot)s.block=clamp(+blocked(ear,{x,y,z})||0,0,1);const m=muffle(s.block||0),t=ctx.currentTime,h=Math.hypot(x-ear.x,z-ear.z)||1,back=Math.max(0,((x-ear.x)*Math.sin(ear.yaw)+(z-ear.z)*Math.cos(ear.yaw))/h)*Math.min(1,d/.6),cut=m.cut*(1-.72*back),g=loud(d,s.range)*s.vol*m.gain*(enabled?1:0);
    if(first){s.gain.gain.value=g;s.filter.frequency.value=cut;}else{s.gain.gain.setTargetAtTime(g,t,.04);s.filter.frequency.setTargetAtTime(cut,t,.08);}
    s.send.gain.setTargetAtTime(clamp(.35+d/s.range,.35,1),t,.1);
    /* never quite all in one ear: the sound is moved a little to the front, or the back, of where it is */const ahead=-((x-ear.x)*Math.sin(ear.yaw)+(z-ear.z)*Math.cos(ear.yaw))<0?-.4:.4,X=(x-Math.sin(ear.yaw)*ahead*h)/unit,Z=(z-Math.cos(ear.yaw)*ahead*h)/unit;const P=s.pan;if(P.positionX){P.positionX.setTargetAtTime(X,t,first?.0001:.02);P.positionY.setTargetAtTime(y/unit,t,first?.0001:.02);P.positionZ.setTargetAtTime(Z,t,first?.0001:.02);if(first){P.positionX.value=X;P.positionY.value=y/unit;P.positionZ.value=Z;}}else P.setPosition(X,y/unit,Z);}
  function begin(s){const buf=s.node?null:mixer.buffer(s.name);if(!s.node&&!buf)return false;let src=s.node;if(!src){src=ctx.createBufferSource();src.buffer=buf;src.loop=s.loop;src.playbackRate.value=s.rate;}const f=ctx.createBiquadFilter();f.type='lowpass';const g=ctx.createGain(),pan=ctx.createPanner(),send=ctx.createGain();
    /* 'HRTF' copies the shape of the ears, but drops the deep half of a thud, so it is only used when asked for */pan.panningModel=o.panning||'equalpower';pan.distanceModel='linear';pan.rolloffFactor=0;src.connect(f);f.connect(g);g.connect(pan);pan.connect(bus);g.connect(send);send.connect(conv);Object.assign(s,{src,filter:f,gain:g,pan,send,on:true});place(s,true);if(s.node)return true;src.onended=()=>{end(s);};src.start(0,s.loop?Math.random()*buf.duration:0);return true;}
  function end(s){if(s.done)return;s.done=true;live.delete(s);for(const n of [s.src,s.filter,s.gain,s.pan,s.send])if(n)try{n.disconnect();}catch(e){}}
  return {get voices(){return live.size;},get place(){return now;},ear,
    set on(v){enabled=!!v;},get on(){return enabled;},
    listen(p){ear.x=p.x;ear.y=p.y||0;ear.z=p.z;ear.yaw=p.yaw||0;ear.pitch=p.pitch||0;},
    play(name,q){q=q||{};if(mixer.soundOn===false&&!q.loop)return null;const s={name,x:q.x||0,y:q.y||0,z:q.z||0,vol:q.vol==null?1:q.vol,rate:q.rate||1,loop:!!q.loop,range:q.range||24,follow:q.follow||null,dx:q.dx,dy:q.dy,dz:q.dz,slot:live.size%6,done:false,on:false,stop(){if(s.src&&!s.node)try{s.src.stop();}catch(e){}end(s);}};
      if(!ready())return s.loop?(live.add(s),s):null;
      if(live.size>=maxVoices){let far=null;for(const v of live)if(!v.loop&&(!far||v.dist>far.dist))far=v;if(far)far.stop();else if(!s.loop)return null;}
      if(!begin(s)&&!s.loop)return null;live.add(s);return s;},
    from(node,q){if(!ready())return null;q=q||{};const s={node,name:'',x:q.x||0,y:q.y||0,z:q.z||0,vol:q.vol==null?1:q.vol,rate:1,loop:true,range:q.range||24,follow:q.follow||null,slot:live.size%6,done:false,on:false,stop(){end(s);},move(x,y,z){s.x=x;s.y=y;s.z=z;if(s.on)place(s,true);}};begin(s);live.add(s);return s;},
    room,measure(cast){return room(judge(RING.map(d=>cast(d[0],d[1],d[2]))));},
    update(){if(!ready())return;turn++;const L=ctx.listener,cp=Math.cos(ear.pitch),fx=-Math.sin(ear.yaw)*cp,fy=Math.sin(ear.pitch),fz=-Math.cos(ear.yaw)*cp,t=ctx.currentTime;
      if(L.positionX){L.positionX.setTargetAtTime(ear.x/unit,t,.02);L.positionY.setTargetAtTime(ear.y/unit,t,.02);L.positionZ.setTargetAtTime(ear.z/unit,t,.02);L.forwardX.setTargetAtTime(fx,t,.02);L.forwardY.setTargetAtTime(fy,t,.02);L.forwardZ.setTargetAtTime(fz,t,.02);}else{L.setPosition(ear.x/unit,ear.y/unit,ear.z/unit);L.setOrientation(fx,fy,fz,0,1,0);}
      for(const s of live){if(!s.on){begin(s);continue;}place(s,false);}},
    stopAll(){for(const s of [...live])s.stop();}};}
/* the same words for this choice in every game's options (ui/options.js) */
const OPTION={k:'space',name:'Where sounds come from',c:'everywhere, as the game played them',r:'from where they happen',why:'Hear which side a door or a creature is on, how far off it is, and the echo of the room. Headphones make the most of it.'};
const api={create,loud,muffle,judge,ROOMS,OPTION};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSpace=api;
})(typeof window!=='undefined'?window:globalThis);
