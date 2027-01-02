/* Rabblings Engine: woods and boulders that stand, on the painted ground of an old square-tile game (docs/FIELD2D.md). Our own code, on Three.js, render/field2d.js and
   render/ground2d.js. Each tree and boulder stands where the painted ground has its own, so both looks are the same land. A wood gives way to what walks through it.
     const W = RabWild3D.create(F, {rect, ground:G, see, onReady})     F: a RabField2D field; rect: as the ground's; see: a RabTown3D's B.see (optional), to be seen through
       W.show(lone)          after G.show: lone: [[x, y, 2|3], ...] squares of wood or rock, by their middles on the land, that must show something however small
       W.frame(dt, feet)     feet: [[x, y], ...] in the field's dots, of what walks;   W.glide(dx, dy);   W.visible;   W.ready;   W.lean(v);   W.dispose()
   RabWild3D.within(list, span, x0, y0, x1, y1) -> [[x, y, r, n], ...] is the sum behind it, for tests without a screen. */
(function(root){
'use strict';
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/render\/[^/]*$/,'')+'art/land/';}catch(e){}return 'art/land/';})();
const MOST=1800,KINDS={tree_a:0,tree_b:0,tree_c:0,bush:0,rock_a:1,rock_b:1,rock_c:1};
const rnd=(x,y)=>{const s=Math.sin(x*12.9898+y*78.233)*43758.5453;return s-Math.floor(s);};
/* the same patch of things over and over: those with their middles in a stretch of land */
function within(list,span,x0,y0,x1,y1){const o=[];for(let b=Math.floor(y0/span);b*span<y1;b++)for(let a=Math.floor(x0/span);a*span<x1;a++)for(let i=0;i<list.length;i++){const [u,v,r]=list[i],x=(a+u)*span,y=(b+v)*span;if(x>=x0&&x<x1&&y>=y0&&y<y1)o.push([x,y,r*span,i]);}return o;}
function create(F,o){const V=F.view,T=V.THREE,G=o.ground,[rx,ry,rw,rh]=o.rect,all=new T.Group(),sets={},bent=new Map();let things=null,left=2,shown=false,placed=[],home=[0,0],shift=[0,0];all.visible=false;F.field.add(all);
  const done=()=>{if(!--left){W.ready=true;all.visible=shown;if(o.onReady)o.onReady();}},bad=()=>console.warn('The trees and boulders could not be loaded: the land stays painted.');
  const when=o.when||(f=>f());when(()=>fetch((o.art||BASE)+'things.json').then(r=>{if(!r.ok)throw 0;return r.json();}).then(j=>{things=[j.forest.filter(t=>t[2]*G.span.wood>2.9),j.hills.filter(t=>t[2]*G.span.rock>2)];done();}).catch(bad));
  const shade=new T.MeshBasicMaterial({color:0x0a1208,transparent:true,opacity:.34,depthWrite:false});
  when(()=>(T.GLTFLoader?new T.GLTFLoader():{load:(u,ok,at,fail)=>setTimeout(fail,0)}).load((o.art||BASE)+'wild.glb',g=>{g.scene.traverse(x=>{if(!x.isMesh||!(x.name in KINDS))return;const map=x.material.map;map.encoding=T.LinearEncoding;map.anisotropy=4;map.needsUpdate=true;let m=new T.MeshLambertMaterial({map});if(o.see)m=root.RabTown3D.clear(m,o.see,KINDS[x.name]?9:3);
      const s=new T.InstancedMesh(x.geometry,m,MOST);s.setColorAt(0,new T.Color(1,1,1));s.count=0;s.frustumCulled=false;s.renderOrder=2;s.instanceMatrix.setUsage(T.DynamicDrawUsage);sets[x.name]=s;all.add(s);});
    const disc=new T.CircleGeometry(1,10);sets.shade=new T.InstancedMesh(disc,shade,MOST*2);sets.shade.count=0;sets.shade.frustumCulled=false;sets.shade.renderOrder=1;all.add(sets.shade);done();},undefined,bad));
  const m4=new T.Matrix4(),q4=new T.Quaternion(),qx=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2),qy=new T.Quaternion(),qb=new T.Quaternion(),ax=new T.Vector3(),Y=new T.Vector3(0,1,0),p3=new T.Vector3(),s3=new T.Vector3(),col=new T.Color();
  function stand(t){const b=t.b||0;qy.setFromAxisAngle(Y,t.turn);q4.copy(qx).multiply(qy);if(b>.001){ax.set(-t.by,t.bx,0).normalize();qb.setFromAxisAngle(ax,b*1.15);q4.premultiply(qb);}s3.set(t.r*t.fat,t.r*t.tall*(1-.35*b),t.r*t.fat);p3.set(t.x,t.y,0);sets[t.kind].setMatrixAt(t.i,m4.compose(p3,q4,s3));}
  const W={ready:false,get visible(){return shown;},set visible(v){shown=!!v;all.visible=shown&&W.ready;},
    show(lone){if(!W.ready||!shown)return;const [fx,fy]=G.from(),n={};placed=[];for(const k in sets)n[k]=0;home=[rx-F.w/2-fx,F.h/2-ry+fy];V.camera.updateMatrixWorld();const see=new T.Matrix4().multiplyMatrices(V.camera.projectionMatrix,V.camera.matrixWorldInverse),K=F.field.scale.x;
      const put=(x,y,r,i,rock,h)=>{const X=x+home[0],Z=-y+home[1];p3.set(X*K,Z,r).applyMatrix4(see);const e=.16+r*.012;if(p3.x<-1-e||p3.x>1+e||p3.y<-1.25-e||p3.y>1+e)return;
        const a=rnd(x,y),b=rnd(y,x+7),kind=rock?'rock_'+'abc'[a*3|0]:r<3.7?'bush':'tree_'+'abc'[a*3|0];if(n[kind]>=MOST)return;
        const t={kind,i:n[kind]++,x:X,y:Z,key:Math.round(x)+':'+Math.round(y),r,turn:b*6.283,fat:rock?1.04:1.1,tall:rock?.95+.3*b:kind==='bush'?1.1:.78+.3*b,rock};const old=bent.get(t.key);if(old){t.b=old[0];t.bx=old[1];t.by=old[2];}stand(t);placed.push(t);
        if(rock)col.setRGB(.86+.2*b,.86+.19*b,.86+.17*a);else {const w=b>.9?.28:0;col.setRGB(.72+.3*a+w,.86+.24*b-w*.3,.72+.3*(1-a)-w);};sets[kind].setColorAt(t.i,col);
        const f=r*(rock?1.02:.95);sets.shade.setMatrixAt(n.shade++,m4.compose(p3.set(X+r*(rock?.3:.62),Z-r*(rock?.18:.42),.045),q4.set(0,0,0,1),s3.set(f*1.08,f*.95,1)));};
      const M=20,grid=new Set(),mark=(x,y)=>grid.add((x>>3)+':'+(y>>3));
      for(const [l,span,kind,least] of [[things[0],G.span.wood,2,.34],[things[1],G.span.rock,3,.3]])for(const [x,y,r,i] of within(l,span,fx-M,fy-M,fx+rw+M,fy+rh+M))if(G.much(x,y,kind)>least){put(x,y,r,i,kind===3);mark(x,y);}
      for(const [x,y,kind] of lone||[]){let near=false;for(let a=-1;a<=1&&!near;a++)for(let b=-1;b<=1;b++)if(grid.has((x>>3)+a+':'+((y>>3)+b))){near=true;break;}if(!near)put(x,y,kind===3?5.5:4.6,0,kind===3);}
      for(const k in sets){sets[k].count=n[k];sets[k].instanceMatrix.needsUpdate=true;if(sets[k].instanceColor)sets[k].instanceColor.needsUpdate=true;}all.position.set(shift[0],shift[1],0);},
    /* a tree leans away from what comes through it, and comes up again behind it */
    frame(dt,feet){if(!W.ready||!shown)return;const dirty=new Set(),f=feet.map(([x,y])=>[x-F.w/2-shift[0],F.h/2-y-shift[1]]);
      for(const t of placed){if(t.rock)continue;let want=0,bx=0,by=0;for(const [x,y] of f){const dx=t.x-x,dy=t.y-y,d=Math.hypot(dx,dy),R=5.5+t.r*.75;if(d<R){const k=1-d/R;if(k>want){want=k;bx=d>.3?dx/d:1;by=d>.3?dy/d:0;}}}
        want=Math.min(1,want*1.9);const b=t.b||0;if(!want&&!b)continue;if(want){t.bx=bx;t.by=by;}const c=b+(want-b)*(1-Math.exp(-dt*(want>b?16:3.5)));t.b=c<.004&&!want?0:c;if(t.b)bent.set(t.key,[t.b,t.bx,t.by]);else bent.delete(t.key);stand(t);dirty.add(t.kind);}
      for(const k of dirty)sets[k].instanceMatrix.needsUpdate=true;if(bent.size>400)bent.clear();},
    glide(a,b){shift=[a,b];all.position.set(a,b,0);},get count(){return placed.length;},
    dispose(){F.field.remove(all);for(const k in sets)sets[k].geometry.dispose(),sets[k].material.dispose();}};
  return W;}
const api={create,within};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabWild3D=api;
})(typeof window!=='undefined'?window:globalThis);
