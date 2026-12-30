/* Rabblings Engine, shared by the flight games: the countryside of world/country.js drawn. Our own code and our own art
   (flight/art/, flight/art/country/, flight/models/scenery/). flight/world.js uses it when it is given a country.

     const K = RabFlyCountry.create(THREE, plan, o)    plan: RabCountry.plan(...); o: {heightAt(x, z), water (its height),
                                     size [w, h] and origin [x, y] of the map (metres), quality() 'low' | 'medium' | 'high',
                                     season 'spring' | 'summer' | 'autumn' | 'winter'}
     K.defines, K.uniforms, K.glsl   for the land's shader: rabCountry(base, col, p, dist, uv, n) lays the fields, hedges,
                                     tracks, farmyards, the season, the front's torn ground and its shell holes over the
                                     ground's own colour (flight/world.js calls it)
     K.group                         the 3D parts: the trenches and stream beds cut into the ground near the camera (the
                                     ground is let through where they are, K.cut), their lines drawn far off, the wire, the
                                     stations' platforms, the crossings' bridges and fords
     K.cut                           {uniforms, glsl}: where the ground is cut away (a picture of the cuts round the camera);
                                     any ribbon laid on the ground uses it too, so a road at a ford dips into the water
     K.bridge(crossing) -> {whole, broken}   a bridge of its type, at its place (the target's two looks)
     K.pack(pack)                    our own small models put into the scenery's pack: the field gate
     K.scatterShader(sh, part)       the season on the trees (spring green, autumn colour, bare in winter) and snow on roofs
     K.season(s) / K.season()        the season, changed at once; K.update(camera, dt, renderer); K.stats(); K.dispose()
     RabFlyCountry.front(THREE, lines, o)   the front alone, along lines a game reads from its own map (at the foot of this file)
   Quality: Low draws no 3D trenches or wire and no shell holes (only the lines far off), fewer gates; Medium and High more
   and further (RabCountry.RULES.quality, kept in world/country.yaml). */
(function(root){
'use strict';
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,'')+'art/';}catch(e){}return 'flight/art/';})();
const CK=()=>root.RabCountry||require('../world/country.js');
const lin=c=>c.map(v=>Math.pow(v/255,2.2));
const KCODE={grass:0,rows:1,furrow:2,stubble:3,snow:4,flower:5};
const SEASON_I={spring:0,summer:1,autumn:2,winter:3};

/* ---------- the land's shader: the fields ---------- */
const GLSL=`
uniform sampler2D uCTab,uCReg,uCGrid,uCWoods,uCFront,uCShell,uCPlough,uCWay,uCWayW;uniform vec4 uCWayM;uniform vec3 uCWayN;uniform float uCMinP,uCMinW,uCRoadside;uniform vec4 uCRegM,uCFr,uCFs,uCFh,uCFy;uniform float uCRG,uCPix,uCSnow,uCSeason,uCWoodsOn,uCFrontOn;
uniform vec3 uCropA[8],uCropP[4],uCGrass,uCMeanA,uCMeanP,uCSunG;uniform float uCropAS[8],uCropAK[8],uCropPS[4];
vec4 cT(vec2 i){return texture2D(uCTab,(mod(i,256.)+.5)/256.);}
float cN(vec2 p){return texture2D(uDet,p).r;}
/* the region: x,y its number, z metres to its edge (the farm track), w its lie; site its farm's place */
vec4 cRegion(vec2 p,out vec2 site,out float style){vec2 g=p/uCRG,gi=floor(g);float b=1e9,s=1e9;vec2 bo=vec2(0.),so=vec2(0.),id=vec2(0.);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=gi+vec2(float(i),float(j));vec4 t=cT(c);vec2 o=c+.15+.7*t.rg,dv=g-o;float d=dot(dv,dv);
    if(d<b){s=b;so=bo;b=d;bo=o;id=c;}else if(d<s){s=d;so=o;}}
  vec4 t=cT(id);site=bo*uCRG;style=t.a;float a=t.b;
  vec2 ri=id-uCRegM.xy;if(ri.x>=0.&&ri.y>=0.&&ri.x<uCRegM.z&&ri.y<uCRegM.w){vec4 RF=texture2D(uCReg,(ri+.5)/uCRegM.zw);if(RF.b>.5)a=RF.g;}   /* a region a main way crosses lies square to it or along it */
  return vec4(id,(s-b)/(2.*max(length(so-bo),1e-6))*uCRG,a*3.14159265);}
/* the ways' grid: the nearest boundary way's number, and its signed distance (+ on its left) */
float cWayK(vec2 p){return floor(texture2D(uCWay,(floor((p-uCWayM.xy)/(uCWayM.zw/uCWayN.xy))+.5)/uCWayN.xy).a*255.+.5);}
/* filtered by hand: a graphics card's own filtering keeps only 8 bits of the result, steps of metres here */
float cWayT(vec2 t){t=clamp(t,vec2(0.),uCWayN.xy-1.);return texture2D(uCWay,(t+.5)/uCWayN.xy).r*255.;}
float cWayD(vec2 p){vec2 f=(p-uCWayM.xy)/(uCWayM.zw/uCWayN.xy)-.5,i=floor(f),u=f-i;
  float c=mix(mix(cWayT(i),cWayT(i+vec2(1.,0.)),u.x),mix(cWayT(i+vec2(0.,1.)),cWayT(i+1.),u.x),u.y);return (c-128.)*uCWayN.z/127.;}
float cCornerF(vec2 m,float k,float sg){return abs(cWayK(m)-k)<.5?cWayD(m):sg*uCWayN.z;}
vec3 cCrop(float u,bool arable,out float kind){float acc=0.;kind=0.;vec3 c=uCropP[0];
  if(arable){c=uCropA[0];kind=uCropAK[0];for(int i=0;i<8;i++){if(u>acc){c=uCropA[i];kind=uCropAK[i];}acc+=uCropAS[i];}}
  else{for(int i=0;i<4;i++){if(u>acc)c=uCropP[i];acc+=uCropPS[i];}}
  return c;}
/* a hedge's darkness at distance d from its line (0..1), pw the ground a pixel covers */
float cHedge(float d,float pw){float w=1.6;return (1.-smoothstep(w-pw*.5,w+pw*.5,d))*min(1.,(w*2.)/max(pw,.001));}
vec3 rabCountry(vec3 base,vec3 col,vec2 p,float dist,vec2 uv,vec3 nrm){
  vec4 G=texture2D(uCGrid,uv);float farm=G.r,frontz=G.b*uCFrontOn;
  float pw=max(.05,dist*uCPix);
  vec3 outc=base;
  /* the woods in the season's own colours, from our pictures */
  ${'#ifdef RAB_WOODS'}
  {float fw=texture2D(uWt,uv).g;if(fw>.01){vec3 wd=pow(texture2D(uCWoods,p/230.).rgb,vec3(2.2))*.82;vec3 wd2=pow(texture2D(uCWoods,mat2(.8,-.6,.6,.8)*p/610.).rgb,vec3(2.2))*.82;outc=mix(outc,mix(wd,wd2,.4),fw*uCWoodsOn*(1.-.5*smoothstep(1500.,9000.,dist)));}}   /* far off, the season's woods lean to the woods' own colour */
  ${'#endif'}
  if(farm>.01){
    vec2 site;float style;vec4 R=cRegion(p,site,style);vec2 id=R.xy;float a=R.w,c=cos(a),s=sin(a);vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);float sc=mix(uCFs.x,uCFs.y,style);
    float H=mix(uCFr.x,uCFr.y,cT(id+vec2(3.,7.)).r)*sc,row=floor(q.y/H);vec4 tr=cT(vec2(row,id.x*7.+id.y*13.+5.));float W=mix(uCFr.z,uCFr.w,tr.r)*sc,off=tr.g*W;
    float qx2=q.x+off,ci=floor(qx2/W),lx=qx2-ci*W,ly=q.y-row*H;vec4 tp=cT(vec2(ci+id.x*57.,row+id.y*57.+31.));float ns=1.+floor(tp.g*(uCFs.z-.01)),sw=W/ns,si=floor(lx/sw),sx=lx-si*sw;
    /* a way across the field splits it: each side its own crop; a piece too small or narrow to farm left rough */
    float wk=cWayK(p),side=0.,rough=0.,wd=cWayD(p);
    if(wk>.5){float sg=wd>=0.?1.:-1.;vec2 m0=vec2(ci*W-off,row*H),gd2=vec2(cWayD(p+vec2(8.,0.))-wd,cWayD(p+vec2(0.,8.))-wd)/8.;   /* the way here as a straight line */
      vec2 k0=vec2(c*m0.x-s*m0.y,s*m0.x+c*m0.y),k1=vec2(c*(m0.x+W)-s*m0.y,s*(m0.x+W)+c*m0.y),k2=vec2(c*(m0.x+W)-s*(m0.y+H),s*(m0.x+W)+c*(m0.y+H)),k3=vec2(c*m0.x-s*(m0.y+H),s*m0.x+c*(m0.y+H));
      vec4 F4=vec4(wd+dot(k0-p,gd2),wd+dot(k1-p,gd2),wd+dot(k2-p,gd2),wd+dot(k3-p,gd2))*sg;
      if(min(min(F4.x,F4.y),min(F4.z,F4.w))<0.){side=sg>0.?1.:0.;float ar=0.;for(int iy=0;iy<4;iy++)for(int ix=0;ix<4;ix++){vec2 t=(vec2(float(ix),float(iy))+.5)/4.;ar+=step(0.,mix(mix(F4.x,F4.y,t.x),mix(F4.w,F4.z,t.x),t.y));}ar*=W*H/16.;   /* the piece's share of the field, by 16 points */
      float wide=max(max(F4.x,F4.y),max(F4.z,F4.w));rough=clamp(step(ar,uCMinP-.001)+step(wide,uCMinW-.001),0.,1.);if(!(ar>=0.))rough=0.;}}
    float cu=cT(vec2(ci*4.+si+id.x*57.+11.+side*101.,row+id.y*57.+17.+side*53.)).r;
    vec2 m=vec2((ci+.5)*W-off,(row+.5)*H),cm=vec2(c*m.x-s*m.y,s*m.x+c*m.y);bool arable=texture2D(uCGrid,(floor((cm-uMap.xy)/uCell)+.5)/(uMap.zw/uCell)).g>.5;
    float kind;vec3 cc=cCrop(cu,arable,kind);
    /* each crop's own surface, fading to its plain colour as the pixels grow */
    float soilK=1.-smoothstep(.3,1.2,pw);vec3 soil=vec3(.11,.075,.045);
    vec2 sd=vec2(c,s)*(si*7.1+ci*3.3);   /* each strip's rows its own way */
    vec3 f=cc*(.88+.24*cN(p/60.+ci*.37+row*.21))*(.9+.2*texture2D(uDet,p*.0011+ci*.13).g);   /* wetter and drier patches, the soil's lie */
    float gd=dot(texture2D(uArtGrass,p/23.+.4).rgb,vec3(.33))/dot(uMGrass,vec3(.33));
    if(kind<.5){f*=mix(1.,gd,soilK*.8);
      /* grazed grass: darker tussocks and rushes in clumps, paler trodden ground by the gate and along the hedges */
      float tu=smoothstep(.55,.8,cN(p/5.3+ci))*smoothstep(.3,.7,cN(p/61.));f*=1.-.22*tu*(1.-smoothstep(.2,1.,pw));
      f=mix(f,f*vec3(1.12,1.08,.9),(1.-smoothstep(3.,9.,min(min(lx,W-lx),min(ly,H-ly))))*.5*cN(p/13.));}
    else if(kind<1.5){bool roots=cu>.5;   /* the grain plain, rippled by the wind; roots (beet, potatoes) in their rows */
      if(roots){float r=sin(q.x*6.2832/.7+ci);f=mix(f,mix(f,soil*1.3,.5),(r*.5+.5)*(1.-smoothstep(.15,.5,pw))*.8);}
      else{f*=1.+.1*(cN(q/vec2(9.,26.)+ci)-.5)*soilK+.06*(cN(p/3.)-.5)*soilK;}
      f*=mix(1.,gd,soilK*.25);}
    else if(kind<2.5){vec3 fu=texture2D(uCPlough,(q+sd)/vec2(20.,23.)).rgb/vec3(.32,.26,.2);   /* our ploughed field, its furrows a metre apart */
      vec3 fb=texture2D(uArtMud,(q+sd)/37.).rgb/uMMud;f*=mix(vec3(1.),fu*mix(vec3(1.),fb,.4),max(.3,soilK));}
    else if(kind<3.5){float r=sin(q.x*6.2832/3.+ci*2.);f*=1.+.05*r*soilK;f*=mix(1.,gd,soilK*.4);
      /* stooks: the sheaves stood up in rows to dry, each with its shadow */
      ${'#ifndef RAB_LOW'}
      vec2 sk=vec2(q.x/7.,q.y/5.5),ski=floor(sk),skf=fract(sk)-.5;vec4 sh2=cT(ski+vec2(ci*3.,row*7.));
      if(sh2.r<.8&&uCSnow<.5){vec2 o2=(sh2.gb-.5)*.4;float sd2=length((skf-o2)*vec2(7.,5.5));float st2=(1.-smoothstep(.55,.55+pw,sd2))*min(1.,1.1/pw);
        float ss=(1.-smoothstep(.6,.6+pw,length((skf-o2)*vec2(7.,5.5)-vec2(.6,.4))))*min(1.,1.1/pw);f*=1.-.35*ss;f=mix(f,cc*1.25,st2);}
      ${'#endif'}
      }
    else if(kind<4.5){vec3 fu=texture2D(uCPlough,(q+sd)/vec2(20.,23.)).rgb/vec3(.32,.26,.2);float ft=dot(fu,vec3(.33));f=mix(f,f*.62,smoothstep(1.0,1.35,ft)*max(.3,soilK));
      f*=.9+.14*cN(p/31.)+.06*(cN(q/vec2(5.,40.))-.5);   /* drifts along the furrows */}
    else{f*=mix(1.,gd,soilK*.6);f*=.9+.2*cN(p/9.);}
    {vec3 rg=uCGrass*vec3(1.06,1.,.82)*(.82+.3*cN(p/6.))*(.9+.2*cN(p/41.));rg=mix(rg,uCGrass*vec3(.55,.62,.5),smoothstep(.6,.75,cN(p/11.+3.))*.5*(1.-smoothstep(.12,.45,pw)));f=mix(f,rg,rough);}   /* brambles: darker green clumps, seen only close to */   /* a corner too small to farm: rough grass, brambles */
    /* each field uneven: damper hollows and drier rises, the soil's own lie */
    f*=.9+.2*smoothstep(.2,.8,cN(p/170.+ci*.11))*(.6+.4*cN(p/23.));
    /* the strips' headlands, the grass margin round the field */
    float ed=min(min(lx,W-lx),min(ly,H-ly)),es=min(sx,sw-sx);
    ${'#ifndef RAB_LOW'}
    /* wheel ruts where the carts turn on the headland, in the ploughed land and the grain */
    if(kind>.5&&kind<4.5&&pw<.8){float wob=(cN(p/31.)-.5)*1.2,rut=max(1.-smoothstep(.12,.12+pw,abs(ed-5.2-wob)),1.-smoothstep(.12,.12+pw,abs(ed-6.7-wob)));f=mix(f,soil*1.1,rut*.45*(1.-smoothstep(.3,.8,pw))*step(.35,cN(p/80.+ci)));}
    ${'#endif'}
    vec3 margin=uCGrass*(.95+.1*gd);
    f=mix(f,mix(f,soil*1.5,.4),(1.-smoothstep(.4,.4+pw,es))*min(1.,.8/pw)*step(1.5,ns));
    f=mix(f,margin,(1.-smoothstep(2.6,2.6+pw,ed))*min(1.,2.6/pw)*.85);
    /* far off, each field is its plain colour, then the mean of them all */
    vec3 mean=mix(uCMeanP,uCMeanA,G.g);f=mix(f,mean,max(smoothstep(W*.12,W*.6,pw),.45*smoothstep(3000.,30000.,dist)));
    /* the hedges: along the rows' edges (stretch by stretch) and the fields' sides; a gap or a gate now and then */
    float hs=mix(uCFh.y,uCFh.x,style),dR=min(ly,H-ly),rb=ly<H*.5?row:row+1.,dC=min(lx,W-lx),cb=lx<W*.5?ci:ci+1.;
    float mR=floor(q.x/10.),mC=floor(q.y/10.);
    float okR=step(cT(vec2(floor(mR*10./uCFh.z)+id.x*31.,rb+id.y*31.+77.)).r,hs-.0001);vec4 gR=cT(vec2(mR+id.x*19.,rb*3.+id.y*19.+5.));okR*=step(uCFh.w,gR.r)*step(uCFy.z,gR.b);
    float okC=step(cT(vec2(cb+id.x*57.,row+id.y*57.+31.)).b,hs-.0001);vec4 gC=cT(vec2(mC+cb*7.+id.x*19.,row*5.+id.y*19.+9.));okC*=step(uCFh.w,gC.r)*step(uCFy.z,gC.b);
    okC*=step(row*H+.5,mC*10.)*step((mC+1.)*10.,(row+1.)*H-.5);
    /* the farm: its yard round its middle, its lane along the row edge nearest, out to the track */
    vec4 RF=texture2D(uCReg,(id-uCRegM.xy+.5)/uCRegM.zw);float hasFarm=step(.5,RF.r)*step(0.,id.x-uCRegM.x)*step(0.,id.y-uCRegM.y)*step(id.x-uCRegM.x,uCRegM.z-1.)*step(id.y-uCRegM.y,uCRegM.w-1.);
    vec2 sq=vec2(c*site.x+s*site.y,-s*site.x+c*site.y);float lr=floor(sq.y/H+.5)*H;vec2 yardC=vec2(c*sq.x-s*lr,s*sq.x+c*lr);float fd=length(p-yardC);
    float lane=hasFarm*step(sq.x-6.,q.x)*(1.-smoothstep(uCFy.y-pw*.5,uCFy.y+pw*.5,abs(q.y-lr)));
    float pastFarm=hasFarm*step(sq.x-16.,q.x),nearYard=hasFarm*step(fd,uCFy.x+12.);
    okR*=1.-pastFarm*step(abs(rb*H-lr),.5);okC*=1.-pastFarm*step(abs(q.y-lr),8.);
    float onFront=step(.5,frontz);
    float hedge=max(cHedge(dR,pw)*okR,cHedge(dC,pw)*okC)*(1.-nearYard)*step(uCFs.w+2.5,R.z)*(1.-onFront)*step(.55,farm);
    /* and along the ways, beside their verges */
    if(wk>.5){float Wk=texture2D(uCWayW,vec2((wk+.5)/256.,.5)).r*255./4.;if(Wk>.5){float sd2=wd>=0.?1.:-1.;
      float okW=step(cT(vec2(floor(p.x/120.)+wk*3.,floor(p.y/120.)+sd2*7.+40.)).r,uCRoadside-.0001);hedge=max(hedge,cHedge(abs(abs(wd)-Wk),pw)*okW*(1.-onFront)*step(.55,farm));}}
    /* their shadow, thrown along the sun */
    vec3 hc=vec3(.032,.05,.02)*(.7+.6*cN(p/7.))*(.85+.3*cN(p/53.));if(uCSnow>.5)hc=mix(hc,vec3(.22,.21,.2),.35);
    float sh=0.;
    ${'#ifndef RAB_LOW'}
    {vec2 ps=q+vec2(c*uCSunG.x+s*uCSunG.y,-s*uCSunG.x+c*uCSunG.y)*3.2;float dR2=min(mod(ps.y,H),H-mod(ps.y,H));sh=(1.-smoothstep(1.2,1.2+pw,dR2))*okR*min(1.,2./pw);}
    ${'#endif'}
    f*=1.-.35*sh*(1.-hedge)*(1.-onFront)*step(.55,farm);
    f=mix(f,hc,hedge);
    /* the tracks between the regions, the farmyard and the lane */
    vec3 dirt=mix(vec3(.17,.14,.1),vec3(.34,.34,.35),uCSnow*.6)*(.9+.2*cN(p/13.));
    float trk=(1.-smoothstep(uCFs.w-pw*.5,uCFs.w+pw*.5,R.z))*min(1.,uCFs.w*2./pw);
    f=mix(f,dirt,max(trk,lane*min(1.,uCFy.y*2./pw)));
    float yr=uCFy.x*(.62+.3*cN(p/41.)),yard=hasFarm*(1.-smoothstep(yr-5.,yr,fd));f=mix(f,mix(dirt*1.1,margin*.8,.35*cN(p/6.)),yard*.85);
    outc=mix(outc,f,smoothstep(.45,.6,farm));}
  /* in the towns and hamlets: gardens and allotments, small plots of grass, vegetables and fruit behind the houses */
  if(G.a>.05){vec2 gp=floor(p/vec2(17.,23.));vec4 gh=cT(gp+vec2(211.,57.));vec2 gl=fract(p/vec2(17.,23.));float ge=min(min(gl.x,1.-gl.x)*17.,min(gl.y,1.-gl.y)*23.);
    vec3 gc=gh.r<.45?uCGrass*(.95+.15*gh.g):gh.r<.7?mix(uCGrass,vec3(.11,.08,.05),.55):gh.r<.85?uCGrass*vec3(.8,.92,.7):uCGrass*1.1;
    gc*=.88+.24*cN(p/3.1);gc=mix(gc,uCGrass*.6,(1.-smoothstep(.4,.4+pw,ge))*min(1.,.8/pw));gc=mix(gc,uCGrass*.95,smoothstep(2.,12.,pw));
    outc=mix(outc,gc,smoothstep(.05,.5,G.a)*(1.-texture2D(uWt,uv).a)*.9);}
  ${'#ifdef RAB_FRONT'}
  /* the front: the fields given up, the ground torn, shell holes everywhere in no man's land and thinning behind */
  if(frontz>.01){
    ${'#ifdef RAB_LOW'}
    vec3 torn=pow(texture2D(uCFront,p/210.).rgb,vec3(2.2))*.9;
    ${'#else'}
    vec2 pr=mat2(.83,-.56,.56,.83)*p;float bl=smoothstep(.35,.65,cN(p/57.));
    vec3 torn=pow(mix(texture2D(uCShell,p/31.).rgb,texture2D(uCShell,pr/47.+.31).rgb,bl),vec3(2.2))*.95;vec3 far2=pow(texture2D(uCFront,p/210.).rgb,vec3(2.2))*.9;
    torn=mix(torn,far2,smoothstep(120.,1200.,dist)*.65);
    ${'#endif'}
    float nz=cN(p/140.)+.5*cN(p/45.)-.75;
    float tz=smoothstep(.62,.9,frontz+.35*nz);                    /* the churned belt of no man's land, its edges ragged */
    float tpatch=smoothstep(.3,.6,frontz)*smoothstep(.25,.45,nz+frontz*.3);   /* behind the lines: patches of torn earth in the grass */
    vec3 rough=mix(outc,uCGrass*vec3(1.08,1.,.85),.55*smoothstep(.1,.4,frontz));   /* the fields given up: rough grass */
    outc=mix(rough,torn,max(tz,tpatch*.8));
    ${'#ifdef RAB_CRATERS'}
    for(int k=0;k<3;k++){float cs=k==0?4.:k==1?9.:19.;vec2 cg=floor(p/cs);vec4 h=cT(cg+vec2(float(k)*101.,37.));if(h.r>frontz*(k==0?.9:k==1?.6:.35))continue;
      float r=cs*(.22+.2*h.g);vec2 cc2=(cg+.5+(h.ba-.5)*(1.-2.*r/cs))*cs;float d=length(p-cc2)/r;if(d>1.15)continue;
      vec2 dir=(p-cc2)/max(.001,length(p-cc2));float lit=dot(dir,uCSunG.xy);
      float bowl=1.-smoothstep(.0,1.,d);vec3 cr=outc*(1.-.45*bowl+.25*lit*bowl*(1.-d));
      if(uCSeason>.5&&uCSeason<2.5&&d<.35&&h.g>.5)cr=mix(cr,vec3(.06,.07,.075),.8*(1.-smoothstep(.25,.35,d)));   /* water in the bottom */
      float rim=smoothstep(.85,1.,d)*(1.-smoothstep(1.,1.15,d));cr=mix(cr,outc*1.18,rim*.6);
      outc=mix(outc,cr,1.-smoothstep(1.4,2.6,pw/r));}
    ${'#endif'}
  }
  ${'#endif'}
  /* snow on the open ground, less on the steep */
  if(uCSnow>.01){float sn=uCSnow*smoothstep(.55,.85,nrm.y)*(1.-texture2D(uWt,uv).a);vec3 sc2=vec3(.48,.5,.55)*(.92+.1*cN(p/17.));
    outc=mix(outc,mix(outc,sc2,.85),sn*(1.-smoothstep(.45,.6,farm))*(1.-texture2D(uWt,uv).g*.6));}
  return outc;}`;

/* ---------- where the ground is cut away: a picture round the camera ---------- */
const CUT_GLSL=`uniform sampler2D uCut;uniform vec4 uCutW;
float rabCut(vec3 wp){if(uCutW.w<.5)return 0.;vec2 u=(vec2(wp.x,wp.z)-uCutW.xy)/uCutW.z;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return step(.5,texture2D(uCut,u).r);}`;

function create(THREE,P,o){o=o||{};const T=THREE,R=P.rules,Q=o.quality||(()=>'high'),heightAt=o.heightAt||(()=>0),water=o.water||0;let season=o.season||'summer';
  const group=new T.Group();group.name='rab-country';
  /* raw: the host's renderer works in the pictures' own colours (not linear light); chalk: the spoil is white chalk */
  const tone=o.raw?c=>c.map(v=>v/255):lin,SRGB=o.raw?null:T.sRGBEncoding;
  const doc=!!root.document;
  /* the table and the region flags */
  const tab=new T.DataTexture(P.table,256,256,T.RGBAFormat);tab.magFilter=tab.minFilter=T.NearestFilter;tab.generateMipmaps=false;tab.needsUpdate=true;
  const RG=R.fields.region,[gw,gh]=P.gridSize,ox=o.origin?o.origin[0]:0,oy=o.origin?o.origin[1]:0,cell=o.cell||100;
  const i0=Math.floor(ox/RG)-1,j0=Math.floor(oy/RG)-1,ni=Math.ceil(gw*cell/RG)+3,nj=Math.ceil(gh*cell/RG)+3,reg=new Uint8Array(ni*nj*4);
  for(let j=0;j<nj;j++)for(let i=0;i<ni;i++){const r=P.regionAt(i0+i,j0+j);reg[(j*ni+i)*4]=r.farm?255:0;reg[(j*ni+i)*4+3]=255;}
  /* the regions a main way crosses: their lie (G, eighths of a turn's half in 255ths) and that they have one (B) */
  for(let j=0;j<nj;j++)for(let i=0;i<ni;i++){if(P.aligned&&P.aligned(i0+i,j0+j)){const a=P.angleOf(i0+i,j0+j);reg[(j*ni+i)*4+1]=Math.round(a/Math.PI*255);reg[(j*ni+i)*4+2]=255;}}
  const regT=new T.DataTexture(reg,ni,nj,T.RGBAFormat);regT.magFilter=regT.minFilter=T.NearestFilter;regT.generateMipmaps=false;regT.needsUpdate=true;
  const WGd=P.wayGrid,wayT=new T.DataTexture(WGd.data,WGd.n[0],WGd.n[1],T.LuminanceAlphaFormat);wayT.magFilter=wayT.minFilter=T.NearestFilter;wayT.generateMipmaps=false;wayT.needsUpdate=true;
  const ww=new Uint8Array(256);for(let k=0;k<256;k++)ww[k]=Math.min(255,Math.round(WGd.widths[k]*4));const wayW=new T.DataTexture(ww,256,1,T.LuminanceFormat);wayW.magFilter=wayW.minFilter=T.NearestFilter;wayW.generateMipmaps=false;wayW.needsUpdate=true;
  const gridT=new T.DataTexture(P.grid,gw,gh,T.RGBAFormat);gridT.magFilter=T.LinearFilter;gridT.minFilter=T.LinearFilter;gridT.generateMipmaps=false;gridT.needsUpdate=true;
  /* our pictures, by season */
  const L=doc&&T.TextureLoader?new T.TextureLoader():null,tex={};
  const load=(k,f)=>{if(!L)return null;if(tex[k])return tex[k];const t=L.load(BASE+f);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;tex[k]=t;return t;};
  const F=R.fields,U={uCTab:{value:tab},uCReg:{value:regT},uCGrid:{value:gridT},uCRegM:{value:new T.Vector4(i0,j0,ni,nj)},uCRG:{value:RG},
    uCFr:{value:new T.Vector4(F.rows[0],F.rows[1],F.columns[0],F.columns[1])},uCFs:{value:new T.Vector4(F.size[0],F.size[1],F.strips,F.track)},
    uCFh:{value:new T.Vector4(F.hedged.arable,F.hedged.pasture,F.stretch,F.gap)},uCFy:{value:new T.Vector4(F.yard,F.lane,F.gate,0)},
    uCPix:{value:.0016},uCSnow:{value:0},uCSeason:{value:1},uCWoods:{value:null},uCWoodsOn:{value:0},uCFront:{value:null},uCShell:{value:null},uCFrontOn:{value:P.front?1:0},
    uCropA:{value:Array.from({length:8},()=>new T.Vector3())},uCropAS:{value:new Array(8).fill(0)},uCropAK:{value:new Array(8).fill(0)},
    uCropP:{value:Array.from({length:4},()=>new T.Vector3())},uCropPS:{value:new Array(4).fill(0)},uCGrass:{value:new T.Vector3()},uCMeanA:{value:new T.Vector3()},uCMeanP:{value:new T.Vector3()},
    uCSunG:{value:new T.Vector3(.5,.5,0)},uCPlough:{value:null},
    uCWay:{value:wayT},uCWayW:{value:wayW},uCWayM:{value:new T.Vector4(ox,oy,WGd.n[0]*WGd.cell,WGd.n[1]*WGd.cell)},uCWayN:{value:new T.Vector3(WGd.n[0],WGd.n[1],WGd.range)},
    uCMinP:{value:R.fields.min_piece},uCMinW:{value:R.fields.min_width},uCRoadside:{value:R.fields.roadside},uSeasonLeaf:{value:new T.Vector4(0,0,0,0)},uSnowRoof:{value:0}};
  if(P.front){U.uCShell.value=load('shell','country/shell-torn.jpg');}
  U.uCPlough.value=load('plough','country/plough.jpg');
  function setSeason(s){season=SEASON_I[s]!=null?s:'summer';const S=R.seasons[season];
    const A=S.arable.slice(0,8),tot=A.reduce((a,c)=>a+c[1],0)||1,PP=S.pasture.slice(0,4),tp=PP.reduce((a,c)=>a+c[1],0)||1;
    const mA=[0,0,0],mP=[0,0,0];
    A.forEach((c,i)=>{const l=lin(c[2]);U.uCropA.value[i].set(...l);U.uCropAS.value[i]=c[1]/tot;U.uCropAK.value[i]=KCODE[c[3]]||0;for(let k=0;k<3;k++)mA[k]+=l[k]*c[1]/tot;});
    for(let i=A.length;i<8;i++){U.uCropAS.value[i]=0;}
    PP.forEach((c,i)=>{const l=lin(c[2]);U.uCropP.value[i].set(...l);U.uCropPS.value[i]=c[1]/tp;for(let k=0;k<3;k++)mP[k]+=l[k]*c[1]/tp;});for(let i=PP.length;i<4;i++)U.uCropPS.value[i]=0;
    U.uCMeanA.value.set(...mA);U.uCMeanP.value.set(...mP);U.uCGrass.value.set(...lin(S.grass));U.uCSnow.value=S.snow||0;U.uCSeason.value=SEASON_I[season];U.uSnowRoof.value=S.snow||0;
    if(S.woods&&S.woods!=='summer'){U.uCWoods.value=load('woods-'+S.woods,'country/woods-'+S.woods+'.jpg');U.uCWoodsOn.value=U.uCWoods.value?1:0;}else U.uCWoodsOn.value=0;
    if(P.front){U.uCFront.value=load('front-'+(season==='summer'?'spring':season),'country/front-'+(season==='summer'?'spring':season)+'.jpg');}
    const lf=S.leaves;U.uSeasonLeaf.value.set(lf?Math.pow(lf[0]/255,2.2):0,lf?Math.pow(lf[1]/255,2.2):0,lf?Math.pow(lf[2]/255,2.2):0,lf?(season==='winter'?1:season==='autumn'?.75:.35):0);
    for(const m of mats)m.color&&m.userData.season&&m.userData.season(season);}
  const defines=()=>{const q=Q(),d=q==='low'?{RAB_LOW:''}:{RAB_WOODS:''};if(P.front){d.RAB_FRONT='';if(R.quality[q]&&R.quality[q].craters)d.RAB_CRATERS='';}return d;};

  /* ---------- the cuts: trenches and streams let into the ground near the camera ---------- */
  const QR=()=>R.quality[Q()]||R.quality.high;
  const cutTexN=512,cutPx=new Uint8Array(cutTexN*cutTexN);let cutT=null;
  if(T.LuminanceFormat){cutT=new T.DataTexture(cutPx,cutTexN,cutTexN,T.LuminanceFormat);cutT.magFilter=cutT.minFilter=T.LinearFilter;cutT.generateMipmaps=false;cutT.needsUpdate=true;}
  const CU={uCut:{value:cutT},uCutW:{value:new T.Vector4(0,0,1,0)}};
  /* the profiles across a cut: [offset across (m), height over the ground (m), texture v, material] from its left edge to its right */
  const PROF={
    front:[[-3.6,0,0,'earth'],[-2.3,.75,.25,'earth'],[-1.25,.62,.4,'bags'],[-1.05,-.05,.5,'rev'],[-.8,-2.05,.9,'board'],[.8,-2.05,1.1,'rev'],[1.05,-.15,1.5,'earth'],[1.5,.42,1.65,'earth'],[2.5,.38,1.8,'earth'],[3.5,0,2,null]],
    support:[[-3.2,0,0,'earth'],[-2,.55,.25,'earth'],[-1.15,.45,.4,'bags'],[-.95,-.05,.5,'rev'],[-.7,-1.9,.9,'board'],[.7,-1.9,1.1,'rev'],[.95,-.1,1.5,'earth'],[1.4,.35,1.65,'earth'],[2.4,.3,1.8,'earth'],[3.2,0,2,null]],
    reserve:[[-3,0,0,'earth'],[-1.8,.45,.25,'earth'],[-1.05,.35,.4,'earth'],[-.9,-.05,.5,'rev'],[-.65,-1.8,.9,'board'],[.65,-1.8,1.1,'rev'],[.9,-.1,1.5,'earth'],[1.3,.3,1.65,'earth'],[2.2,.25,1.8,'earth'],[3,0,2,null]],
    communication:[[-2.4,0,0,'earth'],[-1.5,.35,.2,'earth'],[-.75,.2,.4,'earth'],[-.6,-.05,.5,'rev'],[-.45,-1.7,.9,'board'],[.45,-1.7,1.1,'rev'],[.6,-.05,1.5,'earth'],[1.5,.35,1.8,'earth'],[2.4,0,2,null]],
    stream:null};
  const hole={front:1.35,support:1.25,reserve:1.15,communication:.85};
  /* the lines of every cut, bucketed by 128 m tiles */
  const cuts=[],wires=P.wire.slice();for(const t of P.trenches)cuts.push({id:t.id,kind:t.line,points:t.points,hw:hole[t.line]||1});
  /* the streams and the canal: their beds let into the ground, the water in them, shallow over a ford's gravel */
  for(const ch of P.channels||[]){const w=ch.width/2,canal=ch.kind==='canal';
    const prof=canal?[[-w-3.4,.06,0,'tow'],[-w-.4,.08,.2,'stone'],[-w,.1,.3,'stone'],[-w,-1.7,.6,'bed'],[w,-1.7,.9,'stone'],[w,.1,1.2,'stone'],[w+.4,.08,1.3,'earth'],[w+1.4,0,1.4,null]]
      :[[-w-2.4,0,0,'bank'],[-w-.6,-.45,.3,'bank'],[-w+.3,-1,.45,'bed'],[w-.3,-1,.55,'bed'],[w+.6,-.45,.7,'bank'],[w+2.4,0,1,null]];
    const d=CK().lengths(ch.points);cuts.push({id:ch.id,kind:ch.kind,points:ch.points,hw:canal?w+.9:w+1.7,prof,water:canal?-.45:-.6,ww:canal?w:w+.2,along:d,fords:ch.at.filter(a=>a.kind==='ford')});}
  const TILE=128,tiles=new Map(),tkey=(i,j)=>i*100003+j;
  /* the long front's work (a new stretch of trench, the cuts' picture, the wire) is done a little each frame, so no frame
     waits for it: jobs are generators, run in turn for a few milliseconds; a countryside laid out once does them at once */
  const now=()=>typeof performance!=='undefined'?performance.now():Date.now(),SLICE=3,jobs=new Map();
  const drain=it=>{let r;while(!(r=it.next()).done);return r.value;};
  const job=(name,make,done)=>{if(!jobs.has(name))jobs.set(name,{it:make(),done});};
  function pump(ms){const t0=now();if(used>ms)return;for(const [name,j] of jobs){let r;do{r=j.it.next();}while(!r.done&&now()-t0<ms-used);if(!r.done)return;jobs.delete(name);if(j.done)j.done(r.value);if(now()-t0>=ms-used)return;}}
  let used=0;
  const bucket=(c,ci)=>{for(let k=0;k+1<c.points.length;k++){const [ax,ay]=c.points[k],[bx,by]=c.points[k+1];const i=Math.floor((ax+bx)/2/TILE),j=Math.floor((ay+by)/2/TILE),kk=tkey(i,j);let a=tiles.get(kk);if(!a)tiles.set(kk,a=[]);a.push([ci,k]);}};
  cuts.forEach(bucket);
  /* materials of the cuts: our pictures, tinted by the season */
  const mats=[];
  const mat=(file,colour,o2)=>{const m=new T.MeshLambertMaterial(Object.assign({color:colour||0xffffff},o2||{}));const t=file?load(file,file):null;if(t){m.map=t;if(SRGB)t.encoding=SRGB;}
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,CU);sh.fragmentShader=CUT_GLSL+'\n'+sh.fragmentShader;};mats.push(m);return m;};
  const M={bank:mat('country/mud-bank.jpg',0xa09482),bed:mat('country/gravel.jpg',0x8a8478),tow:mat('country/gravel.jpg',0xb0a898),water:null,
    earth:mat(o.chalk?'country/sandbags.jpg':'country/shell-torn.jpg',o.chalk?0xd4c8a8:0xb8a890),bags:mat('country/sandbags.jpg',0xd8ccb0),rev:mat('country/revetment.jpg',0x857563),board:mat('country/duckboards.jpg',0x6e6252)};
  for(const k of ['earth','bags']){M[k].userData.season=s=>{M[k].color.setHex(s==='winter'?0xf0f0f2:k==='earth'?(o.chalk?0xd4c8a8:0xb8a890):0xd8ccb0);};}
  M.stone=null;   /* the canal's walls: the platforms' stone (below) */
  /* the water: dark, taking the sky's light, the sun glinting on it */
  {const m=new T.MeshPhongMaterial({color:0x6f8a96,specular:0x9aa8b4,shininess:90,transparent:true,opacity:.9});const t=load('country/river-water.jpg','country/river-water.jpg');if(t){m.map=t;if(T.sRGBEncoding)t.encoding=T.sRGBEncoding;}
    m.userData.season=s=>{m.color.setHex(s==='winter'?0xa8b4bc:0x6f8a96);};mats.push(m);M.water=m;}
  const MI={earth:0,bags:1,rev:2,board:3,bank:4,bed:5,tow:6,water:7,stone:8},MLIST=[M.earth,M.bags,M.rev,M.board,M.bank,M.bed,M.tow,M.water,null];
  /* one cut's 3D shape over a run of its points */
  function sweep(c,k0,k1,out){const prof=c.prof||PROF[c.kind]||PROF.support,P0=c.points,wet=c.water!=null;
    const n=prof.length,ext=wet?2:0;let base=out.pos.length/3;
    for(let k=k0;k<=k1;k++){const a=P0[Math.max(0,k-1)],b=P0[Math.min(P0.length-1,k+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,[x,y]=P0[k];
      const s=c.along?c.along[k]:(out.along+=k>k0?Math.hypot(P0[k][0]-P0[k-1][0],P0[k][1]-P0[k-1][1]):0);
      /* at a ford the bed comes up, the water over it a hand deep */
      let fz=1;if(c.fords&&c.fords.length)for(const f of c.fords){const t=Math.abs(s-f.s);if(t<14)fz=Math.min(fz,.3+.7*Math.max(0,(t-6)/8));}
      const gm=heightAt(x,-y);
      for(let i=0;i<n;i++){const [off,hy,v]=prof[i],px=x+nx*off,py=y+ny*off,g=wet?Math.min(heightAt(px,-py),gm+.4):heightAt(px,-py);out.pos.push(px,g+(hy<0?hy*fz:hy),-py);out.uv.push(s/(wet?6:2.4),v*1.2);}
      if(wet){const wl=gm+c.water*(fz<1?Math.max(.35,fz):1)+(fz<1?(1-fz)*.25:0);for(const o of [-c.ww,c.ww]){out.pos.push(x+nx*o,wl,-(y+ny*o));out.uv.push(s/9,(o>0?1:0)*c.ww/4.5);}}}
    const st=n+ext,rows=k1-k0+1;for(let r=0;r+1<rows;r++){for(let i=0;i+1<n;i++){let m=prof[i][3];if(!m)continue;if(m==='bed'&&c.fords&&c.fords.length){}const a=base+r*st+i,b=a+1,cc=a+st,d=cc+1;(out.idx[MI[m]]||(out.idx[MI[m]]=[])).push(a,cc,b,b,cc,d);}
      if(wet){const a=base+r*st+n,b=a+1,cc=a+st,d=cc+1;(out.idx[MI.water]||(out.idx[MI.water]=[])).push(a,cc,b,b,cc,d);}}}
  const built=new Map();
  function buildTile(i,j){const list=tiles.get(tkey(i,j));if(!list)return null;const out={pos:[],uv:[],idx:[],along:0};
    /* the runs of consecutive pieces of each cut in this tile */
    const by=new Map();for(const [ci,k] of list){let a=by.get(ci);if(!a)by.set(ci,a=[]);a.push(k);}
    for(const [ci,ks] of by){ks.sort((a,b)=>a-b);let s=ks[0],e=ks[0];for(let q=1;q<=ks.length;q++){if(q<ks.length&&ks[q]===e+1){e=ks[q];continue;}out.along=s*1.5;sweep(cuts[ci],s,Math.min(e+1,cuts[ci].points.length-1),out);if(q<ks.length){s=e=ks[q];}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(out.pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(out.uv,2));
    const idx=[];out.idx.forEach((a,m)=>{if(!a)return;g.addGroup(idx.length,a.length,m);for(const v of a)idx.push(v);});g.setIndex(idx);g.computeVertexNormals();
    const mesh=new T.Mesh(g,MLIST);mesh.name='rab-cut-'+i+'_'+j;mesh.receiveShadow=true;group.add(mesh);return mesh;}
  /* the cut picture: each cut's hole, soft at its edge so the linear look-up gives a smooth line */
  let win=null;
  let back=null;
  function* paintCuts(cx,cz,size){const N=cutTexN,mpp=size/N,x0=cx-size/2,y0=-cz-size/2;if(!back)back=new Uint8Array(cutPx.length);back.fill(0);let done=0;
    const ti0=Math.floor(x0/TILE)-1,ti1=Math.floor((x0+size)/TILE)+1,tj0=Math.floor(y0/TILE)-1,tj1=Math.floor((y0+size)/TILE)+1;
    for(let tj=tj0;tj<=tj1;tj++)for(let ti=ti0;ti<=ti1;ti++){const list=tiles.get(tkey(ti,tj));if(!list)continue;
      for(const [ci,k] of list.slice()){const c=cuts[ci];if(!c)continue;const p0=c.points[k],p1=c.points[k+1],hw=c.hw,R2=hw+mpp*1.5,parts=Math.max(1,Math.ceil(Math.hypot(p1[0]-p0[0],p1[1]-p0[1])/12));
        /* a long link (the outside of a bend) a piece at a time: its whole box would be a great square of dots */
        for(let part=0;part<parts;part++){const at=t=>[p0[0]+(p1[0]-p0[0])*t,p0[1]+(p1[1]-p0[1])*t],a=at(part/parts),b=at((part+1)/parts);
        const ia=Math.max(0,Math.floor((Math.min(a[0],b[0])-R2-x0)/mpp)),ib=Math.min(N-1,Math.floor((Math.max(a[0],b[0])+R2-x0)/mpp)),ja=Math.max(0,Math.floor((Math.min(a[1],b[1])-R2-y0)/mpp)),jb=Math.min(N-1,Math.floor((Math.max(a[1],b[1])+R2-y0)/mpp));
        const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1;
        for(let jj=ja;jj<=jb;jj++)for(let ii=ia;ii<=ib;ii++){const x=x0+(ii+.5)*mpp,y=y0+(jj+.5)*mpp,t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l)),d=Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t);
          const v=Math.max(0,Math.min(255,Math.round((.5+(hw-d)/(mpp*2))*255)));const q=jj*N+ii;if(v>back[q])back[q]=v;}done+=Math.max(0,(ib-ia+1)*(jb-ja+1))+20;if(done>6000){done=0;yield;}}}}
    /* the picture's rows go with z (south), its first row the window's north edge: flip */
    yield;for(let r=0;r<N;r++){cutPx.set(back.subarray((N-1-r)*N,(N-r)*N),r*N);if(!(r&127))yield;}
    if(cutT)cutT.needsUpdate=true;CU.uCutW.value.set(x0,cz-size/2,size,1);}
  /* ---------- the lines of the trenches far off: a dark trench between two pale banks of spoil, laid on the ground ---------- */
  const ribCam={value:new T.Vector3()};
  const ribbonMat=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  ribbonMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,CU);if(o.chalk)sh.uniforms.uRibCam=ribCam;   /* three.js gives this kind of material no camera place of its own */
    sh.vertexShader='varying vec3 vRW;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vRW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=(o.chalk?'uniform vec3 uRibCam;\n':'')+'varying vec3 vRW;\n'+CUT_GLSL+'\n'+sh.fragmentShader.replace('void main() {','void main() {\n if(rabCut(vRW)>.5)discard;'+(o.chalk?'\n if(uCutW.w>.5&&length(vRW-uRibCam)<280.)discard;':''));};ribbonMat.customProgramCacheKey=()=>'rab-country-ribbon'+(o.chalk?'-chalk':'');   /* chalk: near to, the cuts alone */mats.push(ribbonMat);
  if(o.chalk&&season==='winter')ribbonMat.color.setHex(0x8d7c68);   /* on the front, white spoil is lost against snow: dug earth shows dark */
  const ribbons=[];
  /* step: how many points a soft line takes together (0: as they are, the traverses seen); chalk: white spoil, spread */
  function* ribbonJob(trenches,wire,channels,soften,chalk){const made=[];{const CH=2000,by=new Map();const add=(key,P,cols,ragged)=>{let r=by.get(key);if(!r)by.set(key,r={P:[],C:[]});const s=heightAt;
      /* thrown spoil lies unevenly: its width swells and thins along the line */
      const swell=(x,y)=>ragged?1+.34*Math.sin(x*.093+y*.041)+.26*Math.sin(x*.027-y*.071):1;
      for(const [o1,o2,c] of cols)for(let k=0;k+1<P.length;k++){const a=P[k],b=P[k+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,wa=swell(a[0],a[1]),wb=swell(b[0],b[1]);
        const q=[[a[0]+nx*o1*wa,a[1]+ny*o1*wa],[b[0]+nx*o1*wb,b[1]+ny*o1*wb],[b[0]+nx*o2*wb,b[1]+ny*o2*wb],[a[0]+nx*o2*wa,a[1]+ny*o2*wa]].map(([x,y])=>[x,s(x,-y)+.3,-y]);
        for(const i of [0,1,2,0,2,3]){r.P.push(...q[i]);r.C.push(...c);}}};
    /* the lines smoothed (a moving mean) and every few metres: the bays are too small to see from far off */
    const soft=(P,step)=>{step=Math.max(1,Math.round(step*soften));if(step<2)return P;const out=[];for(let k=0;k<P.length;k+=step){let sx=0,sy=0,n=0;for(let j=Math.max(0,k-step);j<=Math.min(P.length-1,k+step);j++){sx+=P[j][0];sy+=P[j][1];n++;}out.push([sx/n,sy/n]);}if(out.length<2)return P;return out;};
    const dark=tone([36,30,25]),spoil=tone([168,150,122]),spoilW=tone([224,222,222]);
    const lime=tone([184,172,142]),pale=tone([140,124,96]);
    for(const t of trenches){const P1=soft(t.points,t.line==='front'?10:t.line==='support'?8:t.line==='reserve'?5:2),wid=t.line==='communication'?.7:1.1;const mid=P1[Math.floor(P1.length/2)],key=Math.floor(mid[0]/CH)+','+Math.floor(mid[1]/CH);
      yield;if(!chalk){add(key,P1,[[-wid,wid,dark],[-wid-2.6,-wid,spoil],[wid,wid+2.2,spoil]]);continue;}
      /* white spoil, as an aerial photograph shows it: a bright bank each side and a paler spread beyond */
      const w=t.line==='communication'?1:t.line==='reserve'?1.5:1.9,cols=[[-w,w,dark],[-w-2.8,-w,lime],[w,w+2.6,lime],[-w-6.5,-w-2.8,pale],[w+2.6,w+5.5,pale]];for(let k0=0;k0+1<P1.length;k0+=100){if(k0)yield;add(key,P1.slice(k0,k0+101),cols,true);}}
    const wcol=tone([70,84,84]),bcol=tone([84,76,62]),scol=tone([150,146,136]);
    for(const ch of channels||[]){const P1=ch.points.filter((p,i)=>i%2===0||i===ch.points.length-1),w=ch.width/2,mid=P1[Math.floor(P1.length/2)];
      /* in pieces of 2 km, so each is culled on its own */
      for(let k=0;k+1<P1.length;k+=160){const part=P1.slice(k,Math.min(P1.length,k+161)),m2=part[Math.floor(part.length/2)],key='w'+Math.floor(m2[0]/CH)+','+Math.floor(m2[1]/CH);
        add(key,part,ch.kind==='canal'?[[-w,w,wcol],[-w-.6,-w,scol],[w,w+.6,scol],[-w-3.4,-w-.6,lin([126,118,98])]]:[[-w,w,wcol],[-w-2,-w,bcol],[w,w+2,bcol]]);}void mid;}
    for(const wl of wire){yield;const P1=soft(wl.points,4),mid=P1[Math.floor(P1.length/2)],key=Math.floor(mid[0]/CH)+','+Math.floor(mid[1]/CH),w=wl.width;
      if(!chalk){add(key,P1,[[-w/2,w/2,tone([92,84,74])]]);continue;}
      /* a belt of wire reads from above as broken dark strands, not as a road */
      for(let k=0;k+1<wl.points.length;k+=3){const part=wl.points.slice(k,k+3),row=((k/3)%3-1)*w*.34;add(key,part,[[row-.7,row+.7,tone([74,62,50])]],true);}}
    for(const [k,r] of by){yield;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(r.P,3));g.setAttribute('color',new T.Float32BufferAttribute(r.C,3));g.computeVertexNormals();
      const m=new T.Mesh(g,ribbonMat);m.name='rab-trench-lines-'+k;m.renderOrder=1;m.userData.spoil=r.C;made.push(m);}}return made;}
  const addRibbons=made=>{for(const m of made){group.add(m);ribbons.push(m);}return made;};
  const makeRibbons=(...a)=>addRibbons(drain(ribbonJob(...a)));
  makeRibbons(P.trenches,P.wire,P.channels,1,false);
  /* works added and taken away as the plane goes along a long front (front(), below): only the pieces of the 3D cuts they
     touch are made again, the old ones shown until the new are ready */
  const stale=new Set();let dirty=false,wireDirty=false;
  function touched(points){for(let k=0;k+1<points.length;k++)stale.add(tkey(Math.floor((points[k][0]+points[k+1][0])/2/TILE),Math.floor((points[k][1]+points[k+1][1])/2/TILE)));dirty=true;}
  function* addWorksJob(w,soften){const h={cuts:[],ribbons:[],wire:w.wire};
    const made=yield* ribbonJob(w.trenches,w.wire,null,soften,true);
    for(const t of w.trenches){const ci=cuts.length;cuts.push({id:t.id,kind:t.line,points:t.points,hw:hole[t.line]||1});bucket(cuts[ci],ci);h.cuts.push(ci);touched(t.points);yield;}
    h.ribbons=addRibbons(made);wires.push(...w.wire);wireDirty=true;return h;}
  const addWorks=(w,soften)=>drain(addWorksJob(w,soften));
  function removeWorks(h){const gone=new Set(h.cuts);for(const ci of h.cuts)if(cuts[ci])touched(cuts[ci].points);
    for(const k of stale){const a=tiles.get(k);if(!a)continue;const b=a.filter(([ci])=>!gone.has(ci));if(!b.length)tiles.delete(k);else if(b.length<a.length)tiles.set(k,b);}
    for(const ci of h.cuts)cuts[ci]=null;while(cuts.length&&!cuts[cuts.length-1])cuts.pop();
    for(const m of h.ribbons){group.remove(m);m.geometry.dispose();const i=ribbons.indexOf(m);if(i>=0)ribbons.splice(i,1);}for(const w of h.wire){const i=wires.indexOf(w);if(i>=0)wires.splice(i,1);}wireDirty=true;}
  /* ---------- the wire: pickets in four rows, leaning every way, near the camera ---------- */
  const wireG=new T.Group();wireG.name='rab-wire';group.add(wireG);let wireAt=null;
  const postGeo=new T.BoxGeometry(.09,1.25,.09);postGeo.translate(0,.62,0);const postMat=new T.MeshLambertMaterial({color:0x4a3a2a});mats.push(postMat);
  function* wireJob(cx,cz,R2){const posts=[];let done=0;for(const wl of wires.slice()){for(let k=0;k+1<wl.points.length;k++){const a=wl.points[k];if(Math.hypot(a[0]-cx,-a[1]-cz)>R2)continue;if(!(++done&7))yield;const b=wl.points[k+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
        for(const row of [-wl.width*.35,-wl.width*.12,wl.width*.12,wl.width*.35]){const n=Math.max(1,Math.round(l/2.2));for(let s=0;s<n;s++){const t=(s+.5*(row===0?1:0))/n,x=a[0]+dx*t+nx*row,y=a[1]+dy*t+ny*row,j=((x*13.1+y*7.7)%1+1)%1;posts.push([x+(j-.5)*.6,y+(j*7%1-.5)*.6,j]);}}}}
    let im=null;if(posts.length){im=new T.InstancedMesh(postGeo,postMat,posts.length);const m4=new T.Matrix4(),qq=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),sc=new T.Vector3();
      for(let i=0;i<posts.length;i++){const [x,y,j]=posts[i];e.set((j-.5)*.9,j*6.28,(j*3%1-.5)*.9);qq.setFromEuler(e);m4.compose(v.set(x,heightAt(x,-y),-y),qq,sc.set(1,.8+.4*j,1));im.setMatrixAt(i,m4);if(!(i&255))yield;}im.name='rab-wire-posts';}
    for(const c of wireG.children.slice()){wireG.remove(c);if(c.dispose)c.dispose();}if(im)wireG.add(im);
    /* the tangle between them: no single strand reads from the air, so a low dark smear of wire along each row (the belt's
       ribbon below, far off), and the pickets leaning every way */}
  /* ---------- the stations' platforms ---------- */
  const stoneMat=mat('country/stone.jpg',0xc8c2b4);MLIST[8]=stoneMat;
  for(const st of P.stations){const a=st.heading*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a),nx=uy,ny=-ux;
    for(const side of [1,-1]){const off=side*(st.side>0?4.6:4.6)+(side===(st.side>0?1:-1)?0:-5.5*(st.side>0?1:-1)*0),x=st.x+nx*off*st.side*side,y=st.y+ny*off*st.side*side;
      const g=new T.BoxGeometry(3.6,1.2,st.platform);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.5,uv.getY(i)*st.platform/4);
      const m=new T.Mesh(g,stoneMat);m.position.set(x,heightAt(x,-y)+.3,-y);m.rotation.y=-a;m.name='rab-platform';group.add(m);}}
  /* ---------- the bridges by their type ---------- */
  const woodMat=mat('country/revetment.jpg',0x9a8a74),ironMat=new T.MeshLambertMaterial({color:0x3e4448}),gravelMat=mat('country/gravel.jpg',0xd0c8b8),floatMat=new T.MeshLambertMaterial({color:0x4b5a3c});mats.push(ironMat,floatMat);
  const box=(g,w,h,l,x,y,z,m,rx)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,l),m);b.position.set(x,y,z);if(rx)b.rotation.x=rx;g.add(b);return b;};
  function bridge(c){const a=c.heading*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a),len=c.length,wid=c.width,hl=len/2,e1=heightAt(c.x-ux*hl,-(c.y-uy*hl)),e2=heightAt(c.x+ux*hl,-(c.y+uy*hl));
    const top=c.type==='pontoon'?water+.9:Math.max(e1,e2,water+(c.type==='footbridge'?2.5:4))+.6,whole=new T.Group(),broken=new T.Group();
    const W0=water,deep=top-W0;
    if(c.type==='stone-arch'){/* a deck on piers with arches between: the piers stand in the water, their cutwaters upstream */
      box(whole,wid,1.4,len,0,top,0,stoneMat);box(whole,.5,1,len,wid/2-.25,top+1.2,0,stoneMat);box(whole,.5,1,len,-wid/2+.25,top+1.2,0,stoneMat);
      const n=Math.max(3,Math.round(len/28));for(let i=1;i<n;i++){const z=-hl+i*len/n;box(whole,wid*1.05,deep+3,3.4,0,(top+W0-3)/2,z,stoneMat);}
      for(let i=0;i<n;i++){const z=-hl+(i+.5)*len/n,sp=len/n-3.4;const ar=new T.Mesh(new T.CylinderGeometry(sp/2,sp/2,wid*1.02,12,1,true,0,Math.PI),stoneMat);ar.rotation.z=Math.PI/2;ar.rotation.y=Math.PI/2;ar.position.set(0,top-.7,z);ar.scale.set(1,1,Math.min(1,deep/(sp/2)));whole.add(ar);}}
    else if(c.type==='rail'||c.type==='iron-girder'){/* a deck on stone piers, iron trusses either side */
      box(whole,wid,1,len,0,top,0,ironMat);const n=Math.max(2,Math.round(len/45));for(let i=1;i<n;i++)box(whole,wid*1.1,deep+3,4,0,(top+W0-3)/2,-hl+i*len/n,stoneMat);
      for(const sx of [-1,1]){box(whole,.35,.4,len,sx*wid/2,top+4.2,0,ironMat);box(whole,.35,.4,len,sx*wid/2,top+.6,0,ironMat);
        const m=Math.round(len/6);for(let i=0;i<m;i++){const z=-hl+(i+.5)*len/m;const d=box(whole,.25,4.6,.25,sx*wid/2,top+2.4,z,ironMat);d.rotation.x=(i%2?1:-1)*.62;}}}
    else if(c.type==='pontoon'){/* boats moored side by side with a plank road across */
      box(whole,wid,.35,len,0,top,0,woodMat);const n=Math.round(len/6);for(let i=0;i<n;i++)box(whole,wid+2.4,1.1,2.6,0,W0+.25,-hl+(i+.5)*len/n,floatMat);}
    else if(c.type==='footbridge'||c.type==='timber-trestle'){box(whole,wid,.4,len,0,top,0,woodMat);for(const sx of [-1,1])box(whole,.15,1,len,sx*wid/2,top+.8,0,woodMat);
      const n=Math.max(2,Math.round(len/8));for(let i=0;i<=n;i++)for(const sx of [-1,1])box(whole,.35,deep+2,.35,sx*wid*.4,(top+W0-2)/2,-hl+i*len/n,woodMat);}
    else if(c.kind==='ford'){/* gravel laid across the bed, the water shallow over it */const g=new T.Mesh(new T.PlaneGeometry(wid,len),gravelMat);g.rotation.x=-Math.PI/2;g.position.y=Math.min(e1,e2)-.1;whole.add(g);}
    else if(c.kind==='level-crossing'){/* white gates either side of the line */const gm=new T.MeshLambertMaterial({color:0xe8e4da});mats.push(gm);for(const sz of [-6,6])for(const sx of [-1,1]){box(whole,wid/2-.3,1.2,.18,sx*wid/4,(e1+e2)/2+1,sz,gm);box(whole,.3,1.6,.3,sx*(wid/2+.2),(e1+e2)/2+.8,sz,gm);}}
    else{box(whole,wid,1.2,len,0,top,0,stoneMat);}
    /* the broken look: the middle third gone, its pieces tilted into the water */
    whole.traverse(n=>{if(!n.isMesh)return;const z=n.position.z;if(Math.abs(z)>len*.17){const b2=n.clone();b2.material=n.material;broken.add(b2);}});
    if(c.kind==='bridge'){const m=new T.Mesh(new T.BoxGeometry(wid,1.2,len*.3),c.type==='pontoon'?woodMat:c.type==='rail'||c.type==='iron-girder'?ironMat:stoneMat);m.position.set(0,(top+W0)/2-1,len*.02);m.rotation.x=-.35;broken.add(m);}
    const g=new T.Group();g.add(whole,broken);broken.visible=false;g.position.set(c.x,0,-c.y);g.rotation.y=-a;g.name='bridge-'+c.type;
    return {group:g,whole,broken,top,len,wid,a};}
  /* ---------- our own small models for the scenery: the field gate ---------- */
  const SW=(c,ir)=>[(c+.5)/8,(ir+.5)/8];   /* a swatch of the scenery's picture (column, row from the top) */
  function boxesGeo(uvAt,build){const parts=[];const add=(w,h,d,x,y,z,rz)=>{const g=new T.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);g.translate(x,y,z);parts.push(g);};build(add);return merge(parts,uvAt);}
  function gateGeo(){return boxesGeo(SW(4,0),add=>{add(.16,1.3,.16,-1.8,.65,0);add(.16,1.3,.16,1.8,.65,0);for(const y of [.35,.7,1.05])add(3.4,.1,.05,0,y,0);add(3.6,.1,.05,0,.7,0,.29);});}   /* timber */
  /* a 5 m piece of dry-stone wall, a little uneven, its coping stones on top */
  function wallGeo(){return boxesGeo(SW(2,3),add=>{add(5.05,1.05,.55,0,.52,0);add(5.05,.16,.7,0,1.12,0);});}
  function merge(parts,uvAt){
    let n=0;for(const g of parts)n+=g.attributes.position.count;const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=new Float32Array(n*3),idx=[];let o2=0;
    for(const g of parts){const p=g.attributes.position,q=g.attributes.normal;for(let i=0;i<p.count;i++){pos.set([p.getX(i),p.getY(i),p.getZ(i)],(o2+i)*3);nor.set([q.getX(i),q.getY(i),q.getZ(i)],(o2+i)*3);uv.set(uvAt,(o2+i)*2);col.set([.9,.88,.84],(o2+i)*3);}
      const ix=g.index;for(let i=0;i<ix.count;i++)idx.push(ix.getX(i)+o2);o2+=p.count;g.dispose();}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(pos,3));G.setAttribute('normal',new T.BufferAttribute(nor,3));G.setAttribute('uv',new T.BufferAttribute(uv,2));G.setAttribute('color',new T.BufferAttribute(col,3));G.setIndex(idx);return G;}
  function pack(p){if(!p||!p.kinds||p.kinds.gate)return;const g=gateGeo();p.kinds.gate={info:{size:[3.8,.3,1.3],group:'farm',about:'a five-bar field gate between its posts (flight/country.js)'},near:g,far:g};
    const w=wallGeo();p.kinds.wall={info:{size:[5.05,.7,1.2],group:'farm',about:'a 5 m piece of dry-stone wall: gardens and farmyards (flight/country.js)'},near:w,far:w};}
  /* the season on the trees and snow on the roofs, for the scenery's materials (flight/scatter.js) */
  function scatterShader(sh,part){sh.uniforms.uSeasonLeaf=U.uSeasonLeaf;sh.uniforms.uSnowRoof=U.uSnowRoof;
    sh.vertexShader='varying float vUpW;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n vUpW=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal).y;\n#else\n vUpW=normalize(mat3(modelMatrix)*objectNormal).y;\n#endif');
    sh.fragmentShader='varying float vUpW;uniform vec4 uSeasonLeaf;uniform float uSnowRoof;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 {vec3 c=diffuseColor.rgb;float leaf=smoothstep(.0,.05,c.g-max(c.r,c.b)*.95)*step(dot(c,vec3(.33)),.35);
  if(uSeasonLeaf.w>.01){float l=dot(c,vec3(.3,.59,.11));vec3 to=uSeasonLeaf.rgb*(l/.06+.3)*.5;diffuseColor.rgb=mix(c,to,leaf*uSeasonLeaf.w);}
  if(uSnowRoof>.01)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.88,.92),uSnowRoof*smoothstep(.45,.8,vUpW)*(1.-leaf*.5));}`);}

  /* ---------- once a frame ---------- */
  let frame=0;const sunV=new T.Vector3();
  function update(camera,dt,renderer,all){frame++;const t1=now();used=0;const p=camera.position,qr=QR();ribCam.value.copy(p);
    if(renderer&&camera.isPerspectiveCamera){const h=renderer.getDrawingBufferSize?renderer.getDrawingBufferSize(new T.Vector2()).y:540;U.uCPix.value=2*Math.tan(camera.fov*Math.PI/360)/Math.max(200,h);}
    /* the cuts round the camera: only low enough to see into them */
    const R3=qr.trenches3d||0,agl=p.y-heightAt(p.x,p.z);
    if(R3>0&&(cuts.length||win)&&agl<R3*1.4&&cutT){const size=Math.min(R3*2,1024),snap=64,cx=Math.round(p.x/snap)*snap,cz=Math.round(p.z/snap)*snap;
      if((!win||win.cx!==cx||win.cz!==cz||win.size!==size||dirty)&&!jobs.has('cuts')){const to={cx,cz,size};dirty=false;
        job('cuts',()=>paintCuts(cx,cz,size),()=>{win=to;if(cutT)cutT.needsUpdate=true;CU.uCutW.value.set(cx-size/2,cz-size/2,size,1);
          /* the 3D pieces inside the window, built a few a frame; those outside dropped */
          const x0=cx-size/2,y0=-cz-size/2,want=[];for(let j=Math.floor(y0/TILE);j<=Math.floor((y0+size)/TILE);j++)for(let i=Math.floor(x0/TILE);i<=Math.floor((x0+size)/TILE);i++)if(tiles.has(tkey(i,j)))want.push([tkey(i,j),i,j]);
          const keys=new Set(want.map(w=>w[0]));for(const [k,m] of built)if(!keys.has(k)){group.remove(m);m.geometry.dispose();built.delete(k);}
          win.want=want.filter(([k])=>!built.has(k)||stale.has(k));stale.clear();});}
      if(win&&win.want&&win.want.length){const t0=now();do{const [k,i,j]=win.want.shift(),old=built.get(k),m=buildTile(i,j);if(old){group.remove(old);old.geometry.dispose();built.delete(k);}if(m)built.set(k,m);}while(win.want.length&&now()-t0<SLICE/2);}}
    else{if(win){win=null;CU.uCutW.value.w=0;for(const [k,m] of built){group.remove(m);m.geometry.dispose();}built.clear();}jobs.delete('cuts');stale.clear();dirty=false;}
    /* the wire, near enough to see its posts */
    const WR=qr.wire||0;if(WR>0&&(wires.length||wireAt)&&agl<WR*1.5){const cx=Math.round(p.x/100)*100,cz=Math.round(p.z/100)*100;if((!wireAt||wireAt[0]!==cx||wireAt[1]!==cz||wireDirty)&&!jobs.has('wire')){wireAt=[cx,cz];wireDirty=false;job('wire',()=>wireJob(cx,cz,WR));}wireG.visible=true;}
    else wireG.visible=false;
    used=P.front&&!all?now()-t1:0;pump(P.front&&!all?SLICE:1e9);
    /* the sun's way across the ground, for the hedges' shadows and the shell holes' lit rims */
    const sun=root.RabFlyLook&&root.RabFlyLook.lights?null:null;void sun;}
  function setSun(dir){U.uCSunG.value.set(-dir.x,dir.z,0).normalize();}
  function stats(){let tris=0;for(const m of built.values())tris+=m.geometry.index.count/3;return {cuts:cuts.length,cutTiles:built.size,cutTris:tris,ribbons:ribbons.length,wire:wireG.children.length?wireG.children[0].count:0,window:win?win.size:0,season};}
  function dispose(){for(const m of built.values())m.geometry.dispose();for(const r of ribbons)r.geometry.dispose();for(const m of mats)m.dispose();for(const k in tex)tex[k].dispose();tab.dispose();regT.dispose();gridT.dispose();wayT.dispose();wayW.dispose();if(cutT)cutT.dispose();postGeo.dispose();}
  setSeason(season);
  return {group,uniforms:U,glsl:GLSL,defines,cut:{uniforms:CU,glsl:CUT_GLSL},bridge,pack,scatterShader,season:s=>{if(s===undefined)return season;setSeason(s);},update,setSun,stats,dispose,plan:P,addWorks,addWorksJob,removeWorks,job,busy:n=>jobs.has(n)};}

/* ---------- another game's own ground, with our countryside on its open land ----------
   forGround(THREE, G, kindOf, o) -> K, as create's, from a ground as flight/land.js takes it (G: {n, nd, cell, height(x, y),
   square(x, y)}) and the kind of each of its pictures (kindOf(key): 'open' | 'fields' | 'woods' | ... as
   redbaron/rbground.js names them). Its open land and farmland get our fields and hedges, its woods our woods; the rest
   (villages, roads, rivers, the front) stay the game's own pictures. K.ground holds what that game's shader needs beside
   K.uniforms: {uWt, uMap, uCell} (the land's weights, where it lies, its square). o: {season, era, quality, seed} */
const TYPE_OF={open:'grass',fields:'fields',woods:'forest',lake:'forest',hills:'rock',aero:'concrete',scarred:'mud',village:'town',road:'concrete',rail:'concrete',river:'water',trench:'mud',wrecked:'mud'};
function forGround(THREE,G,kindOf,o){o=o||{};const T=THREE,n=G.n,nd=G.nd,cell=G.cell,LV=root.RabLevel||require('../levels/level.js'),TY=LV.TYPES;
  const heights=new Float32Array((n+1)*(nd+1));for(let j=0;j<=nd;j++)for(let i=0;i<=n;i++)heights[j*(n+1)+i]=G.height(i,j);
  const types=new Uint8Array(n*nd),memo=new Map();for(let j=0;j<nd;j++)for(let i=0;i<n;i++){const sq=G.square(i,j),key=sq&&sq.key;let t=memo.get(key);if(t===undefined){t=TY.indexOf(TYPE_OF[kindOf(key)]||'concrete');memo.set(key,t);}types[j*n+i]=t;}
  const level={format:'rabblings-level/1',id:'ground',land:{size:[n,nd],cell,origin:[0,0],water:-1e4,heights,types,typeNames:TY.slice(),generator:{seed:o.seed||1918}},lines:[],places:[],objects:[]};
  const P=CK().plan(level,{era:o.era||null,seed:o.seed||1918,rules:Object.assign({},o.rules||{},{hamlets:{every:1e9,houses:[0,0],church:0,r:1,keep_off:0},farms:{share:0,buildings:[],orchard:0,away_from_roads:0}})});
  const K=create(T,P,{heightAt:(x,z)=>0,water:-1e4,origin:[0,0],cell,quality:o.quality,season:o.season});
  const wts=new Uint8Array(n*nd*4),W={fields:0,forest:1,grass:2,water:3};for(let k=0;k<n*nd;k++){const c=W[TY[types[k]]];if(c!=null)wts[k*4+c]=255;}
  const wt=new T.DataTexture(wts,n,nd,T.RGBAFormat);wt.magFilter=T.LinearFilter;wt.minFilter=T.LinearFilter;wt.generateMipmaps=false;wt.needsUpdate=true;
  K.ground={uWt:{value:wt},uMap:{value:new T.Vector4(0,0,n*cell,nd*cell)},uCell:{value:cell}};const d0=K.dispose;K.dispose=()=>{d0();wt.dispose();};return K;}

/* ---------- a front on another game's own ground ----------
   front(THREE, lines, o) -> K: the living front along lines the game reads from its own map: each {points: [[x, y]] (map
   metres, x east, y north)}. The trenches, wire and their spoil are made a stretch at a time near the camera
   (world/country.js frontLine); the churned ground, craters and no man's land are drawn by the game's own ground shader
   with K.ground (uniforms) and K.glsl:
     vec3 rabFrontGame(vec3 col, vec2 wp, sampler2D grass, float cell)   before the game's grain: where the game drew its
                                                                        own front (o.mask) lay its grass instead
     vec3 rabFront(vec3 col, vec2 wp, float dist, sampler2D det)         after it: the ragged front itself
   wp is the world's (x, z). K.cut: where to discard the ground for the trenches near the camera.
   o: {size: [w, d] metres, heightAt(x, z), ok(x, y) (a trench may lie at map x, y), mask: {n, nd, data: Uint8Array} 255 where
       the game's picture is its front, quality(), season, seed, rules (over world/country.yaml's)} */
const FRONT_GLSL=`
uniform sampler2D uFMap,uFTab,uFShell;uniform vec4 uFM;uniform float uFSun,uFSnow,uFPix,uFReach,uFHoles;
vec4 fT(vec2 i){return texture2D(uFTab,(mod(i,256.)+.5)/256.);}
/* the front's map: metres to the line, the game's half width of churned land there, and where the game drew its front */
vec3 fAt(vec2 p){vec2 f=vec2(p.x,-p.y)/uFM.xy*uFM.zw-.5,i=floor(f),u=f-i;i+=.5;vec2 t=1./uFM.zw;
  vec4 a=texture2D(uFMap,i*t),b=texture2D(uFMap,(i+vec2(1.,0.))*t),c=texture2D(uFMap,(i+vec2(0.,1.))*t),d=texture2D(uFMap,(i+1.)*t);
  vec4 wx=vec4((1.-u.x)*(1.-u.y),u.x*(1.-u.y),(1.-u.x)*u.y,u.x*u.y);
  float dist=dot(wx,vec4(a.r*65280.+a.g*255.,b.r*65280.+b.g*255.,c.r*65280.+c.g*255.,d.r*65280.+d.g*255.))*.25;
  return vec3(dist,dot(wx,vec4(a.b,b.b,c.b,d.b))*255.*32.,dot(wx,vec4(a.a,b.a,c.a,d.a)));}
float fN(sampler2D det,vec2 p){return texture2D(det,p).r;}
vec3 rabFrontGame(vec3 col,vec2 p,sampler2D grass,float cell){float m=fAt(p).z;if(m<.004)return col;
  vec2 uv=vec2(p.x,-p.y)/(cell*2.);return mix(col,texture2D(grass,uv).rgb,smoothstep(.02,.3,m));}
vec3 rabFront(vec3 col,vec2 p,float dist,sampler2D det){vec3 F=fAt(p);float d=F.x,w=F.y;if(d>w*2.+1500.||w<1.)return col;
  float pw=max(.05,dist*uFPix);
  /* ragged: the edges wander at three sizes, and it swells and narrows along its length */
  float n1=fN(det,p/5200.)-.5,n2=fN(det,p/1500.+.37)-.5,n3=fN(det,p/420.+.71)-.5,n4=fN(det,p/110.+.13)-.5;
  float wd=w*(1.+1.1*n1),dd=max(0.,d+n2*1500.+n3*520.+n4*140.);
  float torn=1.-smoothstep(wd*.42,wd*.78,dd);                 /* bare churned earth */
  float patchy=1.-smoothstep(wd*.6,wd*1.3,dd+n3*700.);        /* torn patches in the grass behind */
  float nml=1.-smoothstep(380.,620.,d+n3*260.+n4*120.);       /* no man's land, between the fire trenches */
  float near=1.-smoothstep(900.,4000.,dist);
  vec3 shell=texture2D(uFShell,p/96.).rgb,shell2=texture2D(uFShell,mat2(.8,-.6,.6,.8)*p/370.+.29).rgb;
  /* the churned earth in its own brown, the picture giving its grain */
  float grain=dot(mix(shell2,shell,near*.65),vec3(.33));vec3 dirt=vec3(.265,.192,.13)*(.35+1.45*grain);
  dirt=mix(dirt,dirt*vec3(.86,.84,.83),nml)*(1.+.45*n2+.3*n3+.2*n4);
  vec3 rough=mix(col,col*vec3(1.06,.93,.8),smoothstep(0.,.7,patchy));
  vec3 c=mix(rough,dirt,max(torn,patchy*smoothstep(.02,.16,n3*.7+n4*.5)));
  /* chalk thrown up: pale mottling along the trench lines, what shows of them from high up */
  float chalk=(1.-smoothstep(120.,520.,abs(d-560.)))*(.35+.9*max(0.,n4+n3*.5+.15))*smoothstep(uFReach*.5,uFReach,dist);
  c=mix(c,vec3(.68,.62,.48),clamp(chalk,0.,1.)*.55*step(.5,w));
  /* shell holes at three sizes, thickest in no man's land */
  float dens=max(nml,max(torn*.6,patchy*.28));
  for(int k=0;k<3;k++){if(uFHoles<.5&&k<2)continue;float cs=k==0?13.:k==1?34.:96.;vec2 cg=floor(p/cs),id=cg+vec2(float(k)*101.,37.);vec4 h=fT(id);if(h.r>dens*(k==0?.85:k==1?.6:.3))continue;
    float r=cs*(.18+.2*h.g);vec2 o=(cg+.5+(h.ba-.5)*(1.-2.*r/cs))*cs;float q=length(p-o)/r;if(q>1.35)continue;
    float lit=dot((p-o)/max(.001,length(p-o)),vec2(uFSun,.5));
    vec3 cr=c*(1.-(1.-smoothstep(0.,1.,q))*(.5-.3*lit*(1.-q)));
    if(h.g>.62&&uFSnow<.5)cr=mix(cr,vec3(.2,.22,.2),.75*(1.-smoothstep(.2,.45,q)));   /* water in the bottom */
    cr=mix(cr,vec3(.6,.55,.44),smoothstep(.75,1.,q)*(1.-smoothstep(1.,1.35,q))*.4*(.6+.4*lit));
    c=mix(c,cr,1.-smoothstep(.7,2.2,pw/r));}
  c=mix(c,vec3(.8,.82,.86),uFSnow*(.55+.6*n3)*(1.-nml*.55)*max(torn,patchy));
  return c;}`;
/* metres to the lines, and the half width, on a grid of res metres: each piece of line stamps the places near it */
function frontMap(works,size,mask,T){const n=Math.min(1024,Math.ceil(size[0]/120)),nd=Math.min(1024,Math.ceil(size[1]/120)),rx=size[0]/n,ry=size[1]/nd,D=new Float32Array(n*nd).fill(1e9),W=new Float32Array(n*nd);
  for(const F of works){const P=F.points,hw=F.half;for(let k=0;k+1<P.length;k+=3){const a=P[k],b=P[Math.min(P.length-1,k+3)],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1,h=hw(F.along[k]),R=h*2+1800;
    const i0=Math.max(0,Math.floor((Math.min(a[0],b[0])-R)/rx)),i1=Math.min(n-1,Math.floor((Math.max(a[0],b[0])+R)/rx)),j0=Math.max(0,Math.floor((Math.min(a[1],b[1])-R)/ry)),j1=Math.min(nd-1,Math.floor((Math.max(a[1],b[1])+R)/ry));
    for(let j=j0;j<=j1;j++){const y=(j+.5)*ry;for(let i=i0;i<=i1;i++){const x=(i+.5)*rx,t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l)),ex=x-a[0]-dx*t,ey=y-a[1]-dy*t,q=ex*ex+ey*ey,o=j*n+i;if(q<D[o]*D[o]){D[o]=Math.sqrt(q);W[o]=h;}}}}}
  const px=new Uint8Array(n*nd*4);for(let j=0;j<nd;j++)for(let i=0;i<n;i++){const o=j*n+i,v=Math.min(65535,Math.round(D[o]*4));px[o*4]=v>>8;px[o*4+1]=v&255;px[o*4+2]=Math.min(255,Math.round(W[o]/32));
    if(mask){const mi=Math.min(mask.n-1,Math.floor((i+.5)/n*mask.n)),mj=Math.min(mask.nd-1,Math.floor((j+.5)/nd*mask.nd));px[o*4+3]=mask.data[mj*mask.n+mi];}}
  const t=new T.DataTexture(px,n,nd,T.RGBAFormat);t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return {tex:t,n,nd,D,W};}
function front(THREE,lines,o){const T=THREE,C=CK(),size=o.size,seed=o.seed||1918,R=C.rules(o.rules);let season=o.season||'summer';
  const works=lines.map((l,i)=>{const F=C.frontLine(l.points,{seed:seed+i*977,rules:o.rules,ok:o.ok});F.half=l.half?(s=>l.half[Math.max(0,Math.min(l.half.length-1,Math.round(s/F.length*(l.half.length-1))))]):()=>3000;return F;});
  const stub={rules:R,table:C.makeTable(seed),gridSize:[1,1],grid:new Uint8Array(4),regionAt:()=>({farm:false}),aligned:()=>false,angleOf:()=>0,wayGrid:{data:new Uint8Array(2),n:[1,1],cell:1,range:1,widths:[]},trenches:[],wire:[],channels:[],stations:[],front:true};
  const K=create(T,stub,{heightAt:o.heightAt,water:-1e4,origin:[0,0],cell:size[0],quality:o.quality,season,raw:o.raw,chalk:true});
  const M=frontMap(works,size,o.mask,T),tabT=new T.DataTexture(stub.table,256,256,T.RGBAFormat);tabT.magFilter=tabT.minFilter=T.NearestFilter;tabT.generateMipmaps=false;tabT.needsUpdate=true;
  let shell=null;if(root.document&&T.TextureLoader){shell=new T.TextureLoader().load(BASE+'country/shell-torn.jpg');shell.wrapS=shell.wrapT=T.RepeatWrapping;shell.anisotropy=8;}
  const U={uFMap:{value:M.tex},uFTab:{value:tabT},uFShell:{value:shell},uFM:{value:new T.Vector4(size[0],size[1],M.n,M.nd)},uFSun:{value:.6},uFSnow:{value:season==='winter'?.7:0},uFPix:{value:.0016},uFReach:{value:6000},uFHoles:{value:1}};
  /* the stretches of line near the camera: made one a frame, the nearest first; those left behind taken away */
  const made=new Map(),REACH={low:3500,medium:6000,high:8000},NEAR={low:0,medium:1900,high:2400};
  const mids=works.map(F=>Array.from({length:F.chunks},(_,k)=>C.pointAt(F.points,F.along,Math.min(F.length,(k+.5)*F.chunk))));
  const kids=K.update;
  function stream(camera,all){const p=camera.position,q=(o.quality&&o.quality())||'high';U.uFHoles.value=R.quality[q]&&R.quality[q].craters?1:0;const agl=p.y-o.heightAt(p.x,p.z),reach=REACH[q]||8000,near=agl<1500?(NEAR[q]||0):0;U.uFReach.value=Math.max(2000,reach-agl);
    const want=[];for(let l=0;l<works.length;l++)for(let k=0;k<mids[l].length;k++){const m=mids[l][k],d=Math.hypot(m[0]-p.x,-m[1]-p.z,agl);if(d<reach+1500)want.push({key:l+':'+k,l,k,d,fine:d<near});}
    want.sort((a,b)=>a.d-b.d);const keep=new Map(want.map(w=>[w.key,w]));
    for(const [key,h] of made){const w=keep.get(key);if(!w||(w.fine!==h.fine&&(w.fine||w.d>near+500))){if(!w){K.removeWorks(h.h);made.delete(key);}}}
    for(const w of want){const h=made.get(w.key);if(h&&(h.fine===w.fine||(h.fine&&w.d<near+500)))continue;
      const swap=x=>{const old=made.get(w.key);if(old)K.removeWorks(old.h);made.set(w.key,{fine:w.fine,h:x});};
      if(all){const g=works[w.l].steps(w.k);let r;while(!(r=g.next()).done);swap(K.addWorks(r.value,w.fine?0:1));continue;}
      if(!K.busy('stretch'))K.job('stretch',function*(){const x=yield* works[w.l].steps(w.k);const it=K.addWorksJob(x,w.fine?0:1);return yield* it;},swap);break;}}
  let primed=false;   /* the first look is laid at once, as a mission is loading; what comes later is spread over frames */
  K.update=(camera,dt,renderer,all)=>{stream(camera,all||!primed);primed=true;if(renderer&&camera.isPerspectiveCamera){const h=renderer.getDrawingBufferSize?renderer.getDrawingBufferSize(new T.Vector2()).y:540;U.uFPix.value=2*Math.tan(camera.fov*Math.PI/360)/Math.max(200,h);}kids(camera,dt,renderer,all);};
  const d0=K.dispose;K.dispose=()=>{d0();M.tex.dispose();tabT.dispose();if(shell)shell.dispose();};
  K.ground=U;K.glsl=FRONT_GLSL;K.works=works;K.map=M;K.ready=()=>!!(shell&&shell.image);
  const s0=K.stats;K.stats=()=>Object.assign(s0(),{stretches:made.size,lines:works.length,length:Math.round(works.reduce((a,F)=>a+F.length,0))});
  return K;}

const api={create,forGround,front,GLSL,CUT_GLSL,FRONT_GLSL,KCODE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyCountry=api;
})(typeof window!=='undefined'?window:globalThis);
