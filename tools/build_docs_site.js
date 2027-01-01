// Builds docs/index.html (the modding guides as one web page) and the two example zips beside it.
// Run: node tools/build_docs_site.js   (after changing docs/MODDING.md, docs/AI-GUIDE.md or the sample game)
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),DOCS=path.join(ROOT,'docs');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const slug=s=>s.toLowerCase().replace(/<[^>]+>/g,'').replace(/[^\w\s-]/g,'').trim().replace(/\s+/g,'-');

/* inline: `code`, **bold**, *italic*, [text](url). Code spans are cut out first so nothing inside them is touched. */
function inline(t){const codes=[];t=t.replace(/`([^`]+)`/g,(m,c)=>{codes.push('<code>'+esc(c)+'</code>');return '\u0000'+(codes.length-1)+'\u0000';});
 t=esc(t).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^\w*])\*(\S(?:[^*]*\S)?)\*(?=[^\w*]|$)/g,'$1<i>$2</i>')
  .replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g,(m,a,h)=>/^(https?:\/\/|#|\.{1,2}\/|[\w-]+(\.html|\/)?(#[\w-]*)?$)/.test(h.replace(/&amp;/g,'&'))?'<a href="'+h+'">'+a+'</a>':a);
 return t.replace(/\u0000(\d+)\u0000/g,(m,k)=>codes[+k]);}

/* block-level markdown for the subset the guides use: headings, paragraphs, lists (bullet, numbered, check),
   tables, code fences, rules (---), quotes (>) and nested list items with indented text or code */
const seenIds=new Set();
function md(src,idPrefix,toc){const L=src.replace(/\r/g,'').split('\n');let i=0,out='';
 const isList=l=>/^\s*([-*]|\d+\.)\s+/.test(l);
 while(i<L.length){const l=L[i];
  if(!l.trim()){i++;continue;}
  if(/^---+\s*$/.test(l)){out+='<hr>\n';i++;continue;}
  if(/^>/.test(l)){const q=[];while(i<L.length&&/^>/.test(L[i]))q.push(L[i++].replace(/^>\s?/,''));out+='<blockquote>'+md(q.join('\n'),idPrefix)+'</blockquote>\n';continue;}
  if(/^```/.test(l)){const lang=l.slice(3).trim();const buf=[];const start=i+1;i++;while(i<L.length&&!/^```/.test(L[i]))buf.push(L[i++]);if(i>=L.length)throw new Error('A code block that starts on line '+start+' is never closed with ```');i++;
   out+='<div class="code"><button class="copy" type="button">Copy</button><pre'+(lang?' data-lang="'+esc(lang)+'"':'')+'><code>'+esc(buf.join('\n')+'\n')+'</code></pre></div>\n';continue;}
  let h=l.match(/^(#{1,4})\s+(.*)$/);if(h){const n=h[1].length,txt=inline(h[2]),id=idPrefix+'-'+slug(h[2]);if(seenIds.has(id))throw new Error('Two headings make the same link: '+id);seenIds.add(id);if(n===2&&toc)toc.push([id,h[2]]);out+='<h'+(n+1)+' id="'+id+'">'+txt+'</h'+(n+1)+'>\n';i++;continue;}
  if(/^\|/.test(l)){const rows=[];while(i<L.length&&/^\|/.test(L[i]))rows.push(L[i++]);if(rows.length<2||!/^\|[\s:|-]+\|?$/.test(rows[1]))throw new Error('A table starting "'+rows[0].slice(0,30)+'" has no |---| line under its header');
   const cells=r=>r.replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|'));
   out+='<div class="tw"><table><thead><tr>'+cells(rows[0]).map(c=>'<th>'+inline(c)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.slice(2).map(r=>'<tr>'+cells(r).map(c=>'<td>'+inline(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>\n';continue;}
  if(isList(l)){const ordered=/^\s*\d+\./.test(l);let items=[];
   let w=0;while(i<L.length&&(isList(L[i])||(L[i].trim()===''&&i+1<L.length&&(isList(L[i+1])||/^\s{2,}\S/.test(L[i+1])))||/^\s{2,}\S/.test(L[i]))){
    const c=L[i],mk=c.match(/^([-*]|\d+\.)\s+/);if(mk){w=mk[0].length;items.push([c.slice(w)]);i++;continue;}
    if(!items.length)break;const lead=c.match(/^ */)[0].length;items[items.length-1].push(c.slice(Math.min(lead,w)));i++;}
   const tag=ordered?'ol':'ul';out+='<'+tag+'>'+items.map(it=>{it=it.slice();
    /* lines that wrap the item's first sentence belong to it, up to a blank line or a new block */
    while(it.length>1&&it[1].trim()&&!/^\s*(```|[-*]\s|\d+\.\s|\||#|>)/.test(it[1]))it.splice(0,2,it[0]+' '+it[1].trim());
    let first=it[0],check='';const m=first.match(/^\[( |x)\]\s+(.*)$/);if(m){check='<input type="checkbox" '+(m[1]==='x'?'checked ':'')+'aria-label="done"> ';first=m[2];}
    const rest=it.slice(1).join('\n');return '<li'+(check?' class="ck"':'')+'>'+check+inline(first)+(rest.trim()?md(rest,idPrefix):'')+'</li>';}).join('')+'</'+tag+'>\n';continue;}
  const para=[];while(i<L.length&&L[i].trim()&&!/^(```|#{1,4}\s|\||>|---+\s*$)/.test(L[i])&&!isList(L[i]))para.push(L[i++].trim());
  out+='<p>'+inline(para.join(' '))+'</p>\n';}
 return out;}

/* a plain zip (stored, no compression), like the map builder writes */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=b=>{let c=0xFFFFFFFF;for(const v of b)c=CRC[(c^v)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function zip(files){const parts=[],cent=[];let off=0;
 for(const [name,text] of Object.entries(files)){const data=Buffer.isBuffer(text)?text:Buffer.from(text,'utf8'),nm=Buffer.from(name,'utf8'),crc=crc32(data);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x0021,12);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(nm.length,26);parts.push(h,nm,data);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x0021,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(nm.length,28);c.writeUInt32LE(off,42);cent.push(c,nm);
  off+=30+nm.length+data.length;}
 const cs=cent.reduce((a,b)=>a+b.length,0),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(cent.length/2,8);e.writeUInt16LE(cent.length/2,10);e.writeUInt32LE(cs,12);e.writeUInt32LE(off,16);
 return Buffer.concat([...parts,...cent,e]);}

// ---- the two example games ----
const sampleDir=path.join(ROOT,'builder','samples','kilnworks-road'),sample={};
for(const f of JSON.parse(fs.readFileSync(path.join(sampleDir,'files.json'),'utf8')))sample[f]=fs.readFileSync(path.join(sampleDir,f));
fs.writeFileSync(path.join(DOCS,'kilnworks-road.zip'),zip(sample));
const ai=fs.readFileSync(path.join(DOCS,'AI-GUIDE.md'),'utf8'),tpl={};
for(const m of ai.matchAll(/\*\*([\w/.]+\.yaml)\*\*[^\n]*\n```yaml\n([\s\S]*?)```/g))tpl[m[1]]=m[2];
if(!tpl['game.yaml'])throw new Error('The AI guide has no template game.yaml');
{const ids=[...tpl['game.yaml'].matchAll(/^\s*-\s*"([\w-]+)"\s*$/gm)].map(m=>m[1]);if(!ids.length)throw new Error('The template game.yaml lists no maps');
 for(const id of ids)for(const f of ['maps/'+id+'.yaml','events/'+id+'.yaml'])if(!tpl[f])throw new Error('The AI guide template is missing '+f+' (check its **'+f+'** label and the yaml block under it)');
 if(Object.keys(tpl).length!==1+ids.length*2)throw new Error('The AI guide template has files that game.yaml does not list');}
fs.writeFileSync(path.join(DOCS,'little-cellar.zip'),zip(tpl));

// ---- the page ----
const toc1=[],toc2=[];
const body1=md(fs.readFileSync(path.join(DOCS,'MODDING.md'),'utf8').replace(/^# .*\n/,''),'format',toc1);
const body2=md(ai.replace(/^# .*\n/,''),'ai',toc2);
const page=`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Making games for the Rabblings Engine</title>
<meta name="description" content="How to make games for the Rabblings Engine: the YAML game format, a guide for AI helpers, and example games to download.">
<!-- made by tools/build_docs_site.js from docs/MODDING.md and docs/AI-GUIDE.md: change those, then run the script -->
<style>
:root{--bg:#140d0a;--card:#22160f;--line:#5a3c24;--ink:#f4e6d0;--dim:#b89c80;--ember:#ff9a2a;--rift:#a676ff}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,Segoe UI,sans-serif}
header{padding:22px 16px 10px;max-width:860px;margin:0 auto}
header h1{margin:0 0 6px;font-size:clamp(24px,5vw,34px);color:var(--ember)}header p{margin:0;color:var(--dim)}
nav.top{position:sticky;top:0;z-index:2;background:rgba(20,13,10,.94);border-bottom:1px solid var(--line)}
nav.top div{max-width:860px;margin:0 auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:8px 16px}
nav.top a{display:block;text-align:center;padding:8px 4px;border:1px solid var(--line);border-radius:8px;color:var(--ink);text-decoration:none;font-size:14px;background:var(--card);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main{max-width:860px;margin:0 auto;padding:0 16px 60px}
section{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px 18px 14px;margin:18px 0;scroll-margin-top:64px}
h2{font-size:24px;color:var(--ember);margin:18px 0 6px}h3{font-size:20px;margin:22px 0 4px;color:#ffd9a8;scroll-margin-top:64px}h4{margin:16px 0 4px;color:#ffd9a8}h5{margin:12px 0 4px}
a{color:#d4b8ff}code{background:#120b08;border:1px solid #3a2818;border-radius:4px;padding:0 4px;font-size:.92em;overflow-wrap:anywhere;white-space:break-spaces}
.code{position:relative;margin:10px 0}.code pre{margin:0;background:#0d0806;border:1px solid #3a2818;border-radius:10px;padding:34px 12px 12px;overflow:auto;font-size:13px;line-height:1.45}
.code pre code{background:none;border:0;padding:0;font-size:inherit;overflow-wrap:normal;white-space:pre}
.copy{position:absolute;top:6px;right:6px;background:#3a2818;color:var(--ink);border:1px solid var(--line);border-radius:7px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer}
.tw{overflow-x:auto;margin:10px 0}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #3a2818;padding:6px 8px;text-align:left;vertical-align:top}th{background:#2c1d13}
li.ck{list-style:none;margin-left:-1.2em}li{margin:3px 0}
.toc{columns:2 220px;font-size:14px;margin:6px 0 4px;padding-left:18px}
.dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
.dl a{display:block;text-decoration:none;color:var(--ink);background:#2c1d13;border:1px solid var(--line);border-radius:12px;padding:12px 14px}.dl a b{color:var(--ember);display:block;font-size:17px}.dl a span{font-size:14px;color:var(--dim)}
@media (max-width:560px){section,h3{scroll-margin-top:116px}nav.top div{grid-template-columns:repeat(2,minmax(0,1fr))}.dl{grid-template-columns:1fr}section{padding:4px 12px 12px}body{font-size:15px}}
</style></head><body>
<header><h1>Making games for the Rabblings Engine</h1><p>The game format, a guide for AI helpers, and two example games to download. Make games in the <a href="../editor/index.html">map editor</a>, by hand, or with an AI helper. Before adding a game to the engine or changing it, read the <a href="rules.html">Master Rules</a>.</p></header>
<nav class="top" aria-label="Sections"><div><a href="#get">Examples</a><a href="#format">Game format</a><a href="#ai">AI helpers</a><a href="../index.html">Engine menu</a></div></nav>
<main>
<section id="get"><h2>Example games</h2>
<p>Each zip opens in the map editor: press <b>Files</b>, then <b>Open a file</b>. Change anything, then press <b>Files</b> and <b>Save a copy</b>.</p>
<div class="dl"><a href="kilnworks-road.zip" download><b>Kilnworks Road</b><span>Three maps: a town, the Old Kiln dungeon (with a lever, key, plate, spawner and teleport puzzle) and the Ash Road. Every file explains its fields.</span></a>
<a href="little-cellar.zip" download><b>The Little Cellar</b><span>The small two-map template from the AI guide: a yard and a cellar with a lever, a gate and a plate.</span></a></div>
<p>The Rabblings art and the engine are under PolyForm Noncommercial 1.0.0: free to use and build on, not for profit.</p></section>
<section id="format"><h2>The game format</h2><ul class="toc">${toc1.map(([id,t])=>'<li><a href="#'+id+'">'+inline(t)+'</a></li>').join('')}</ul>
${body1}</section>
<section id="ai"><h2>Guide for AI helpers</h2><p>Give this section to an AI helper along with what you want to make. For anything beyond a new game in this format, give it <a href="MASTER-RULES.md">the Master Rules</a> too. The copy buttons copy each file exactly.</p><ul class="toc">${toc2.map(([id,t])=>'<li><a href="#'+id+'">'+inline(t)+'</a></li>').join('')}</ul>
${body2}</section>
</main>
<script>
for(const b of document.querySelectorAll('.copy'))b.addEventListener('click',async()=>{const t=b.nextElementSibling.textContent;let ok=false;
 try{await navigator.clipboard.writeText(t);ok=true;}catch(e){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();try{ok=document.execCommand('copy');}catch(e2){}a.remove();}
 b.textContent=ok?'Copied':'Select and copy';setTimeout(()=>b.textContent='Copy',1600);});
</script>
</body></html>
`;
fs.writeFileSync(path.join(DOCS,'index.html'),page);
// ---- the Master Rules page ----
{const src=fs.readFileSync(path.join(DOCS,'MASTER-RULES.md'),'utf8'),ver=(src.match(/Version (\d+\.\d+)/)||[])[1];
 if(!ver)throw new Error('docs/MASTER-RULES.md does not say which version it is');
 const toc=[],body=md(src.replace(/^# .*\n/,''),'rules',toc),css=page.match(/<style>[\s\S]*?<\/style>/)[0].replace('</style>',
  'hr{border:0;border-top:1px solid var(--line);margin:22px 0}blockquote{margin:12px 0;padding:4px 14px;border-left:4px solid var(--ember);background:#2c1d13;border-radius:0 10px 10px 0}\n</style>');
 fs.writeFileSync(path.join(DOCS,'rules.html'),`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rabblings Engine — Master Rules, version ${ver}</title>
<meta name="description" content="The rules for adding a game to the Rabblings Engine or changing it: licence, shared code, modding, saves, review and going live.">
<!-- made by tools/build_docs_site.js from docs/MASTER-RULES.md: never edit this page, replace that file with the new version and run the script -->
${css}</head><body>
<header><h1>Rabblings Engine — Master Rules</h1><p>Version ${ver}. The rules for anyone adding a game to the engine or changing it, people and AI helpers alike. This page is a copy; the master is kept by the engine owner.</p></header>
<nav class="top" aria-label="Sections"><div><a href="#contents">Contents</a><a href="MASTER-RULES.md">Plain text</a><a href="index.html">Making games</a><a href="../index.html">Engine menu</a></div></nav>
<main>
<section id="contents"><h2>Contents</h2><p>Giving these rules to an AI helper? Give it the <a href="MASTER-RULES.md">plain text file</a>, which is the same rules word for word.</p><ul class="toc">${toc.map(([id,t])=>'<li><a href="#'+id+'">'+inline(t)+'</a></li>').join('')}</ul></section>
<section>${body}</section>
</main>
${page.match(/<script>[\s\S]*?<\/script>/)[0]}
</body></html>
`);}
console.log('wrote docs/index.html and docs/rules.html,',Object.keys(sample).length,'sample files,',Object.keys(tpl).length,'template files');
