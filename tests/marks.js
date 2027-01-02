// The version marks (?v=) of the scripts every game shares: node tests/marks.js
// A browser keeps a script under its whole address, so a shared script whose mark differs from page to page may be an old one on some. No page may load a script twice,
// with one mark or two, and the scripts that the pages hand their words to have one mark everywhere.
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),ONE=['fx/fx.js','import/cue.js','import/iso.js','input/pad.js','mod/mods.js','mod/yaml.js','ui/bronze.js','ui/loadscreen.js','ui/menu.js'],use={},bad=[];let pages=0;
(function walk(d){for(const e of fs.readdirSync(path.join(R,d),{withFileTypes:true})){const p=d?d+'/'+e.name:e.name;if(e.isDirectory()){if(!/^(node_modules|\.git)$/.test(e.name))walk(p);continue;}if(!/\.html$/.test(p))continue;
  pages++;const here={};for(const m of fs.readFileSync(path.join(R,p),'utf8').matchAll(/(?:src|href)=["']([^"'?:]+\.(?:js|css))(\?v=[^"']*)?["']/g)){const f=path.posix.normalize(path.posix.join(path.posix.dirname(p),m[1]));
   if(f in here)bad.push(p+' loads '+f+' twice ('+here[f]+', '+(m[2]||'no mark')+')');here[f]=m[2]||'no mark';((use[f]=use[f]||{})[here[f]]=use[f][here[f]]||[]).push(p);}}})('');
for(const f of ONE){const L=Object.entries(use[f]||{});if(L.length>1||L.some(([m])=>m==='no mark'))bad.push(f+' has more than one mark: '+L.map(([m,p])=>m+' in '+p.join(', ')).join('; '));}
if(bad.length){console.log(bad.join('\n'));process.exit(1);}console.log('marks: '+pages+' pages, '+ONE.length+' shared scripts with one mark each, nothing loaded twice');
