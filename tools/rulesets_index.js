/* Rabblings Engine: writes rulesets/index.json, the list of every game's ruleset files that the loading screen's Rules
   download fetches (a page cannot list a folder). Our own files only: the YAML rulesets and their READMEs.
     node tools/rulesets_index.js          write it
     node tools/rulesets_index.js --check  say whether it is up to date (tests/shared.js does the same) */
'use strict';
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','rulesets'),KEEP=/\.(ya?ml|md)$/i;
function build(){const games={};
  for(const d of fs.readdirSync(ROOT,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort()){
    const files=[],walk=(rel)=>{for(const e of fs.readdirSync(path.join(ROOT,d,rel),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      const r=rel?rel+'/'+e.name:e.name;if(e.isDirectory())walk(r);else if(KEEP.test(e.name))files.push(r);}};
    walk('');if(files.length)games[d]={files};}
  return {format:'rabblings-rulesets-index',version:1,games};}
const text=()=>JSON.stringify(build(),null,1)+'\n';
if(require.main===module){const out=path.join(ROOT,'index.json');
  if(process.argv.includes('--check')){const ok=fs.existsSync(out)&&fs.readFileSync(out,'utf8')===text();console.log(ok?'rulesets/index.json is up to date':'rulesets/index.json is out of date: run node tools/rulesets_index.js');process.exit(ok?0:1);}
  fs.writeFileSync(out,text());console.log('wrote rulesets/index.json');}
module.exports={build,text};
