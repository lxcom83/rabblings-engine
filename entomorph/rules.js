/* Entomorph: turns the ruleset (rulesets/entomorph/*.yaml, and any mods laid over it) into the tables the game reads as S.R.
     EntoRules.FILES                       the files a page has to fetch
     EntoRules.build({motion, spells, items, looks, play}) -> R     each given as the parsed file, or as its text with a parser
     EntoRules.parse(yaml, texts) -> the same from texts, with RabYaml */
(function(root){
'use strict';
const FILES=['motion','spells','items','looks','play'];
function list(d,f,k){const l=d&&d[k];if(!Array.isArray(l)||!l.length)throw new Error('The ruleset file entomorph/'+f+'.yaml has no list called '+k+'.');return l;}
function build(D){const R={motion:{},spells:[],items:[]};
  for(const k of list(D.motion,'motion','kinds')){const m=R.motion[k.id]={rows:k.rows,starts:{},dirs:{}};for(const [s,r,d] of k.states){m.starts[s]=r;m.dirs[s]=d;}}
  R.spells=list(D.spells,'spells','spells').map(s=>Object.assign({},s));R.items=list(D.items,'items','items').map(s=>Object.assign({},s));
  R.windows=list(D.looks,'looks','windows');R.unseen=Uint8Array.from(list(D.looks,'looks','unseen').flat());if(R.unseen.length!==256)throw new Error('The ruleset file entomorph/looks.yaml needs 256 numbers under unseen.');
  const P=D.play||{};R.play={};for(const k in P)if(!['format','version','game'].includes(k))R.play[k]=P[k];
  for(const k of ['start','hero','camera','swing','charge','health'])if(!R.play[k])throw new Error('The ruleset file entomorph/play.yaml has no part called '+k+'.');
  return R;}
const parse=(yaml,T)=>{const D={};for(const f of FILES){const v=yaml.parse(T[f]);D[f]=v;}return build(D);};
const api={FILES,build,parse};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoRules=api;
})(typeof window!=='undefined'?window:globalThis);
