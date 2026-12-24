// The games' words stay in the player's files. This looks at every string in xeen/*.js:
//   node tests/xeen_words.js                    a piece used to find a line of the program is four words at most; what stands in for a missing line is in xeen/ours.js, not beside the search
//   node tests/xeen_words.js <game folder> ...  also reads those games' programs and archives, and names every run of six words that is in them and in ours (names in lists are let through)
const fs=require('fs'),path=require('path'),X=require('../xeen/xeen.js'),D=path.join(__dirname,'../xeen');let n=0;const bad=[];
const plain=t=>t.replace(/\x0c(?:d|\d\d|%0?2?[du])|[\x04\x07\x09\x0b](?:\d{3}|%\d*d)|\x03[lcr]|[\x01\x02\x06\x08\x0d]/g,' ').replace(/%[+0-9]*l?[a-z]/g,' '),words=t=>(plain(t).toLowerCase().match(/[a-z][a-z']*/g)||[]);
/* the strings of a program, comments and patterns left out, each with what stands just before it */
/* the text a quoted piece of our code stands for */
const unquote=raw=>raw.slice(1,-1).replace(/\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|\r?\n|[\s\S])/g,(m,e)=>e[0]==='x'?String.fromCharCode(parseInt(e.slice(1),16)):e[0]==='u'&&e.length>1?String.fromCodePoint(parseInt(e.replace(/[u{}]/g,''),16)):({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',v:'\v',0:'\0','\n':'','\r\n':''})[e]??e);
function strings(s){const out=[];let i=0,line=1,last='';while(i<s.length){const c=s[i];if(c==='\n')line++;
  if(c==='/'&&s[i+1]==='/'){while(i<s.length&&s[i]!=='\n')i++;continue;}if(c==='/'&&s[i+1]==='*'){const j=s.indexOf('*/',i+2);line+=(s.slice(i,j).match(/\n/g)||[]).length;i=j+2;continue;}
  if(c==='/'&&/[=(,:!&|?{};\n+]$|return$/.test(last.trimEnd()||'(')){let j=i+1,cls=false;for(;j<s.length&&s[j]!=='\n';j++){if(s[j]==='\\')j++;else if(s[j]==='[')cls=true;else if(s[j]===']')cls=false;else if(s[j]==='/'&&!cls)break;}i=j+1;last='x';continue;}
  if(c==="'"||c==='"'||c==='`'){let j=i+1;for(;j<s.length&&s[j]!==c;j++)if(s[j]==='\\')j++;const raw=s.slice(i,j+1);let v=raw;try{v=unquote(c==='`'?raw.replace(/\$\{[^`]*?\}/g,' '):raw);}catch(e){}out.push({v:String(v),line,before:s.slice(Math.max(0,i-24),i),raw:c!=='`'});line+=(raw.match(/\n/g)||[]).length;i=j+1;last='x';continue;}
  last=(last+c).slice(-12);i++;}return out;}
const files=fs.readdirSync(D).filter(f=>/\.js$/.test(f)),all=[];
for(const f of files)for(const s of strings(fs.readFileSync(path.join(D,f),'utf8'))){n++;all.push(Object.assign(s,{f}));const k=words(s.v).length;
 if(/(?:\bW|\.word|\.words|\bsay|\.say|\btell|\bcase)\($/.test(s.before)&&/\bW\($|words?\($/.test(s.before)&&k>4)bad.push(f+':'+s.line+' looks for a line by '+k+' words; four are enough');
 if(f!=='ours.js'&&/[\x03\x0b\x0c]|\t\d{3}/.test(s.v)&&k>4)bad.push(f+':'+s.line+' has '+k+' words laid out for a window; they belong in ours.js, in our own wording');}
if(n<2000||!all.some(s=>s.f==='ours.js'&&words(s.v).length>4))bad.push('the strings were not read: '+n);
const dirs=process.argv.slice(2);
if(dirs.length){const N=6,G=new Set(),add=t=>{const w=words(t);for(let i=0;i+N<=w.length;i++)G.add(w.slice(i,i+N).join(' '));},bin=b=>{let s='';for(let i=0;i<=b.length;i++){const c=b[i];if(i<b.length&&(c>=32&&c<127||c>0&&c<14))s+=String.fromCharCode(c);else{if(s.length>11)add(s);s='';}}};
 for(const d of dirs)for(const f of fs.readdirSync(d)){if(!/\.(EXE|DAT|CC|CUR)$/i.test(f))continue;const b=new Uint8Array(fs.readFileSync(path.join(d,f)));if(/\.(EXE|DAT)$/i.test(f)){bin(b);continue;}const c=X.readCC(b,f);for(const id of c.entries.keys()){let p=null;try{p=c.getId(id);}catch(e){}if(!p||p.length<20||p.length>200000)continue;let t=0;for(const v of p)if(v>=32&&v<127||v<14)t++;if(t/p.length>.93)bin(p);}}
 const NAMES=new Set('class race sex knight paladin archer cleric sorcerer robber ninja barbarian druid ranger fire cold electricity poison energy magic acid human elf dwarf gnome clouds of xeen darkside world might and'.split(' '));
 const look=(t,where)=>{const w=words(t);for(let i=0;i+N<=w.length;i++){const r=w.slice(i,i+N);if(G.has(r.join(' '))&&!r.every(x=>NAMES.has(x)||x.length===1)){bad.push(where+' has a run of the game\'s own words: '+r.slice(0,2).join(' ')+' ...');return;}}};
 for(const s of all)look(s.v,s.f+':'+s.line);const root=path.join(__dirname,'..');for(const d of ['xeen','rulesets/xeen','rulesets/xeen-swords','tests','tools'])for(const f of fs.readdirSync(path.join(root,d)))if(/\.(md|yaml|html|py)$/.test(f)||(d==='tests'||d==='tools')&&/^xeen/.test(f))fs.readFileSync(path.join(root,d,f),'utf8').split('\n').forEach((l,i)=>/^\s+name:/.test(l)||look(l,d+'/'+f+':'+(i+1)));
 console.log(G.size+' runs of '+N+' words read from the games');}
if(bad.length){console.log(bad.slice(0,40).join('\n'));console.log(bad.length+' to put right');process.exit(1);}
console.log('xeen words: '+n+' strings, none of them the games\' own lines');
