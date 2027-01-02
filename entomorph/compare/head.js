// headless helper: node -e "const {S}=require('/root/t/head.js')..."
if(process.env.COV){const F=require('fs'),M=require('module'),o=M._extensions['.js'],seen=globalThis.COVSET=new Set();M._extensions['.js']=(m,f)=>{if(!f.endsWith('entomorph/script.js'))return o(m,f);const a=F.readFileSync(f,'utf8'),b=a.replace("function*step(){const at=M.pc,op=u8();","function*step(){const at=M.pc,op=u8();COVSET.add(M.files[M.files.length-1]+':'+at);");if(a===b)throw Error('cov');m._compile(b,f);};process.on('exit',()=>{F.mkdirSync('/tmp/cov',{recursive:true});F.writeFileSync('/tmp/cov/'+process.pid+'_'+Date.now(),[...seen].join('\n'));});}
const fs=require('fs'),E='/root/rabblings-engine/',I='/root/ento/iso/';
const Y=require(E+'mod/yaml.js'),Ru=require(E+'entomorph/rules.js'),Sim=require(E+'entomorph/sim.js'),{O}=require(E+'entomorph/things.js');
const T={};for(const f of Ru.FILES)T[f]=fs.readFileSync(E+'rulesets/entomorph/'+f+'.yaml','utf8');
const rules=Ru.parse(Y,T),scripts=fs.readdirSync(I+'GPLS').filter(f=>/^GPL\d+\.COD/.test(f)).map(f=>+f.match(/\d+/)[0]);
const files=p=>{try{return new Uint8Array(fs.readFileSync(I+p));}catch(e){return null;}};
const make=(o)=>Sim.create(Object.assign({files,rules,scripts},o||{}));
const run=(S,n)=>{for(let i=0;i<n;i++)if(!S.step())return i;return n;};
module.exports={make,run,O,Sim,rules,files,scripts};
const D=require(E+'render/paint8.js'),Sc=require(E+'entomorph/scene.js'),png=require('/root/t/png.js');
const mk0=module.exports.make;module.exports.make=o=>{const S=mk0(o);Sc.add(S,D);S.P=D.surface(640,480);S.shot=f=>{S.paintAll(S.P);png('/root/ento/shots/'+f+'.png',S.P,S.world.palette);};return S;};

const Pa=require(E+'entomorph/panels.js'),Fr=require(E+'entomorph/front.js');const mk1=module.exports.make;module.exports.make=o=>{const S=mk1(o);Pa.add(S,D);Fr.add(S);S.shot=f=>{png('/root/ento/shots/'+f+'.png',S.show(),S.screenPal);};return S;};
