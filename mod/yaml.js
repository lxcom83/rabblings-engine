/* Rabblings Engine YAML: the small writer and reader every part of the engine shares (the map builder, mods and the
   game rulesets in rulesets/). Block style; text always in double quotes; errors name the line. Our own code. */
(function(root){
'use strict';
/* a small YAML writer and reader for the files this builder makes (block style; text always in double quotes) */
function yaml(v,ind=''){if(Array.isArray(v)){if(!v.length)return ' []';return v.map(x=>'\n'+ind+'-'+(x&&typeof x==='object'?yamlObj(x,ind+'  ',true):' '+scalar(x))).join('');}
 if(v&&typeof v==='object')return yamlObj(v,ind,false);return ' '+scalar(v);}
/* a name of any kind becomes the group's own, __proto__ too, which would otherwise change what the group is */
const own=(o,k,v)=>{if(k==='__proto__')Object.defineProperty(o,k,{value:v,enumerable:true,configurable:true,writable:true});else o[k]=v;};
function yamlObj(o,ind,inList){const keys=Object.keys(o);if(!keys.length)return ' {}';return keys.map((k,i)=>(inList&&i===0?' ':'\n'+ind)+k+':'+yaml(o[k],ind+'  ')).join('');}
function scalar(v){return typeof v==='number'||typeof v==='boolean'||v===null?String(v):JSON.stringify(String(v));}
function parseYaml(text){const raw=text.replace(/\r/g,'').split('\n');
 for(let k=0;k<raw.length;k++)if(/^ *\t/.test(raw[k])&&raw[k].trim()&&!/^\s*#/.test(raw[k]))throw new Error('line '+(k+1)+': this line is indented with a tab; use spaces');
 const L=raw.map((l,n)=>[l.trimEnd(),n+1])   /* trimEnd, not a pattern: a pattern for "spaces at the end" tries again from every space of a long run in the middle of a line */
 .filter(([l])=>l&&!/^\s*#/.test(l));let i=0,cur=0;const at=k=>L[k][0];
 const indent=l=>l.match(/^ */)[0].length;
 /* split "a, b, {c: d}" at top-level commas, minding quotes and brackets */
 const split=t=>{const out=[];let d=0,q=false,b='';for(let k=0;k<t.length;k++){const c=t[k];if(q){b+=c;if(c==='\\'){b+=t[++k]||'';}else if(c==='"')q=false;continue;}
   if(c==='"'){q=true;b+=c;}else if(c==='['||c==='{'){d++;b+=c;}else if(c===']'||c==='}'){d--;b+=c;}else if(c===','&&d===0){out.push(b);b='';}else b+=c;}if(b.trim())out.push(b);return out;};
 const bad=m=>{throw new Error('line '+cur+': '+m);};
 const val=s=>{s=s.trim();
  if(s[0]==='"'){const m=s.match(/^("(?:[^"\\]|\\.)*")\s*(#.*)?$/);if(!m)bad('the text in quotes is not closed properly');try{return JSON.parse(m[1]);}catch(e){bad('the text in quotes is not written properly');}}
  {let q=false;for(let k=0;k<s.length;k++){const c=s[k];if(q){if(c==='\\')k++;else if(c==='"')q=false;}else if(c==='"')q=true;else if(c==='#'&&k>0&&/\s/.test(s[k-1])){s=s.slice(0,k).trim();break;}}}   /* a note after a value, outside quotes */
  if(s[0]==='['){if(s[s.length-1]!==']')bad('a [ list is not closed with ]');return split(s.slice(1,-1)).map(val);}
  if(s[0]==='{'){if(s[s.length-1]!=='}')bad('a { group is not closed with }');const o={};for(const part of split(s.slice(1,-1))){const m=part.trim().match(/^([A-Za-z_][\w]*|"[^"\\]+"):(.*)$/);if(!m)bad('cannot read "'+part.trim().slice(0,30)+'" inside { } (expected name: value)');own(o,m[1].replace(/"/g,''),val(m[2]));}return o;}
  if(s==='true'||s==='false')return s==='true';if(s==='null'||s==='')return null;if(/^-?\d+(\.\d+)?$/.test(s))return +s;return s;};
 const tag=(o,n)=>{if(o&&typeof o==='object')Object.defineProperty(o,'__line',{value:n,enumerable:false});return o;};
 function block(ind){if(i>=L.length)return null;const l=at(i);if(indent(l)<ind)return null;
  if(l.trim().startsWith('-'))return seq(indent(l));return map(indent(l));}
 function seq(ind){const out=tag([],L[i][1]);while(i<L.length&&indent(at(i))===ind&&at(i).trim().startsWith('-')){const n=L[i][1],rest=at(i).trim().slice(1).trim();cur=n;
   if(!rest){i++;out.push(block(ind+1));}else if(/^[A-Za-z_][\w]*:/.test(rest)){L[i]=[' '.repeat(ind+2)+rest,n];out.push(map(ind+2));}else{i++;out.push(val(rest));}}return out;}
 function map(ind){const out=tag({},L[i][1]),lines=Object.create(null);Object.defineProperty(out,'__lines',{value:lines,enumerable:false});while(i<L.length&&indent(at(i))===ind&&!at(i).trim().startsWith('-')){cur=L[i][1];const m=at(i).trim().match(/^([A-Za-z_][\w]*):(.*)$/);if(!m)bad('cannot read "'+at(i).trim().slice(0,40)+'" (expected name: value)');i++;lines[m[1]]=cur;
   const rest=m[2].replace(/^\s+#.*$/,'');
   if(rest.trim()==='')own(out,m[1],(i<L.length&&indent(at(i))===ind&&at(i).trim().startsWith('-'))?seq(ind):block(ind+1));   /* a list may sit level with its name */
   else own(out,m[1],val(rest));}
  if(i<L.length&&indent(at(i))>ind){cur=L[i][1];bad('this line is indented more than the lines above it');}return out;}
 const r=block(0);if(i<L.length){cur=L[i][1];bad('cannot read from here on (check the indentation)');}return r;}
const RabYaml={write:(v,ind)=>yaml(v,ind||''),writeObj:(o,ind,inList)=>yamlObj(o,ind||'',!!inList),scalar,parse:parseYaml};
if(typeof module!=='undefined'&&module.exports)module.exports=RabYaml;else root.RabYaml=RabYaml;
})(typeof self!=='undefined'?self:this);
