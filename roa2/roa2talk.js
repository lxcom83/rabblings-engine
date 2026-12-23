// Realms of Arkania 2 (Star Trail): conversations. The game's talk files (*.TLK) are plain-text scripts; this reads them
// and plays a conversation the way we understand the game does. Written from our own notes in FORMATS.md
// ("Conversations"). No THREE needed; works in the browser and in node.
(function(root){
'use strict';
const T437=(typeof module!=='undefined'&&module.exports)?require('./roa2text.js'):root.ROA2TEXT;  // DOS letters (umlauts); plain bytes if absent
const tch=x=>T437?T437.ch(x):String.fromCharCode(x);
const latin1=b=>{let s='';for(const x of b)s+=tch(x);return s;};   // name kept; decodes code page 437
const talkText=b=>latin1(b);
const split0=b=>{const out=[];let s=0;for(let i=0;i<b.length;i++)if(!b[i]){out.push(latin1(b.subarray(s,i)));s=i+1;}if(s<b.length)out.push(latin1(b.subarray(s)));return out;};

// ---------- TOPICS.TOP: one topic a line, KEY "Label" ----------
function readTopics(bytes){const out=[];
  for(const line of latin1(bytes).split(/\r?\n/)){const m=/^\s*([A-Z_0-9]+)\s+"([^"]*)"/.exec(line);if(m)out.push({key:m[1],label:m[2]});}
  return out;}

// ---------- a talk file ----------
// Header comments list what the file's action and condition numbers mean ("3 - Dwarvenpit : Topic Finsterkoppen on").
// Then PIC, TOLERANCE and NAME (a comment after the name gives the role), then TOPIC blocks of rows:
// condition, action, and either a quoted text (continued over following quoted lines) or LIST, LIST_TRUE, LIST_FALSE,
// NOTMORE or NULL. END closes the file. A few .TLK files are not text; isTalk tells them apart.
const isTalk=b=>{const t=latin1(b.subarray(0,Math.min(b.length,4000)));return /\bTOPIC\b/.test(t)&&/\bNAME\b/.test(t);};
function parseTalk(text){
  const t={picture:null,tolerance:null,name:'',role:'',actions:{},conditions:{},topics:{},order:[]};
  let mode=null,topic=null,row=null;
  for(const raw of text.split(/\r?\n/)){
    const line=raw.replace(/\t/g,' ');
    if(/^\s*#/.test(line)){
      if(/Action Buttons/i.test(line))mode='actions';else if(/Condition ?Buttons/i.test(line))mode='conditions';
      const m=/^\s*#\s*(-?\d+)\s*[-:]\s*(.+?)\s*$/.exec(line);
      if(m&&mode)t[mode][m[1]]=m[2].replace(/\s+/g,' ');continue;}
    const body=line.replace(/\s+#.*$/,'').trim();if(!body)continue;
    let m;
    if((m=/^PIC\s+(\d+)/.exec(body))){t.picture=+m[1];continue;}
    if((m=/^TOLERANCE\s+(\d+)/.exec(body))){t.tolerance=+m[1];continue;}
    if((m=/^NAME\s+"([^"]*)"/.exec(body))){t.name=m[1];const c=/#\s*(.+)$/.exec(line);if(c)t.role=c[1].trim();continue;}
    if((m=/^TOPIC\s+(\S+)/.exec(body))){topic=m[1];if(!t.topics[topic]){t.topics[topic]=[];t.order.push(topic);}row=null;continue;}
    if(body==='END'){topic=null;continue;}
    if((m=/^(-?\d+)\s+(-?\d+)\s*(.*)$/.exec(body))&&topic){
      const rest=m[3].trim();row={condition:+m[1],action:+m[2]};
      const q=/^"(.*)"\s*$/.exec(rest);if(q)row.text=q[1];else row.answer=rest.split(/\s+/)[0]||'NULL';
      t.topics[topic].push(row);continue;}
    if((m=/^"(.*)"\s*$/.exec(body))&&row&&row.text!=null){row.text+=(row.text&&!/[\s-]$/.test(row.text)?' ':'')+m[1];continue;}}
  return t;}
// Topics a file's actions switch on ("Topic ROGOLAN on"); these stay hidden until someone mentions them.
function unlocks(t){const out={};for(const [n,d] of Object.entries(t.actions)){const m=/Topic\s+(\S+)\s+on/i.exec(d);if(m)out[n]=m[1].toUpperCase();}return out;}

// ---------- STDTALKS.LTX: the standard lines ----------
// Our reading of its layout: 16 lines for running out of patience, 16 greetings, 16 "I don't know", 16 "nothing more",
// 8 goodbyes and 8 cold refusals; then, for Elves, Dwarves and Orcs, 4 questions and 8 + 8 answers (the first eight are
// the "true" list, the next eight the "false" list); for Weather, Lodgings, Food and Travel, 4 questions and 8 answers;
// then one question each for the story topics, in TOPICS.TOP order from ZWERGENBINGE on.
function readStandard(bytes,topics){
  const s=split0(bytes),cut=(a,n)=>s.slice(a,a+n),std={fedUp:cut(0,16),greetings:cut(16,16),dontKnow:cut(32,16),nothingMore:cut(48,16),
    goodbyes:cut(64,8),refusals:cut(72,8),lists:{},questions:{}};
  let o=80;
  for(const k of ['ELVES','DWARVES','ORCS']){std.questions[k]=cut(o,4);std.lists[k]={true:cut(o+4,8),false:cut(o+12,8)};o+=20;}
  for(const k of ['WEATHER','LODGE','FOOD','TRAVEL']){std.questions[k]=cut(o,4);std.lists[k]={true:cut(o+4,8),false:[]};o+=12;}
  const first=topics.findIndex(t=>t.key==='ZWERGENBINGE');
  if(first>=0)for(let i=first;i<topics.length&&o<s.length&&!/^Dummy/.test(s[o]);i++,o++)std.questions[topics[i].key]=[s[o]];
  return std;}

// ---------- a conversation ----------
// What we do (our reading of the scripts):
// - The person greets with their INTRO text, or a standard greeting.
// - Each time a topic is asked, the next unseen row (remembered per person between conversations) whose condition holds is used; a row with a condition (number > 0)
//   goes before a plain one. Rows that are lists can be used again.
// - Conditions: if the file says "percent", the condition holds half the time; if it says the party must be in the
//   town concerned, it holds when the topic is the town we are in; otherwise it holds once an action of that number has
//   happened in this file's conversations.
// - LIST answers come from the standard lists (true and false mixed); LIST_TRUE and LIST_FALSE from one of them; for a
//   topic without standard lists, LIST means "I don't know". NOTMORE gives "nothing more" and drops the topic. NULL
//   gives "I don't know".
// - Actions: -1 offers lodgings, -2 offers food, 99 and 98 end the conversation, other numbers are the file's own story
//   actions (named in its header); those that switch a topic on do so for every later conversation.
// - opts.cond(n) may answer a condition itself (true/false; null leaves it to the rules above), and opts.onAction(n)
//   hears each story action: the story scripts tie them to the program's own flags.
// - After TOLERANCE questions the person runs out of patience and the conversation ends.
const TOWN_TOPIC={KVIRASIM:'KVIRASIM',GASHOK:'GASHOK',FINSTER:'FINSTERKOPPEN',LOWANGEN:'LOWANGEN',TIEFHUS:'TIEFHUSEN',TJOLMAR:'TJOLMAR'};
const pick=(a,rng)=>a&&a.length?a[Math.floor(rng()*a.length)]:'';
function startTalk(talk,std,topics,opts={}){
  const rng=opts.rng||Math.random,state=opts.state||{flags:{},unlocked:{}},hidden=new Set(opts.hidden||[]);
  state.seen=state.seen||{};const mem=state.seen[talk.name]=state.seen[talk.name]||{rows:{},dropped:[]};
  const c={talk,std,topics,rng,state,town:opts.town||null,cond:opts.cond||null,onAction:opts.onAction||null,asked:0,seen:mem.rows,dropped:{has:k=>mem.dropped.includes(k),add:k=>{if(!mem.dropped.includes(k))mem.dropped.push(k);}},over:false,lines:[],offers:[]};
  const intro=talk.topics.INTRO&&talk.topics.INTRO.find(r=>r.text);
  c.lines.push({who:talk.name,text:intro?intro.text:pick(std.greetings,rng)});
  // opts.extra: topics everyone can be asked about, as on the original's own list (in TOPICS.TOP order); whoever has no
  // rows for one does not know
  c.extra=opts.extra||null;const own=()=>talk.order.filter(k=>!['INTRO','GETOFF','IGNORANCE'].includes(k)&&!c.dropped.has(k)&&(!hidden.has(k)||state.unlocked[k]));
  c.available=()=>{const o=own();if(!c.extra)return o;const all=new Set([...o,...c.extra.filter(k=>!c.dropped.has(k))]);return topics.map(t=>t.key).filter(k=>all.has(k)).concat(o.filter(k=>!topics.some(t=>t.key===k)));};
  return c;}
const label=(c,k)=>{const t=c.topics.find(t=>t.key===k);return t?t.label:k;};
function question(c,k){const q=c.std.questions[k];return q&&q.length?pick(q,c.rng):'<'+label(c,k)+'?>';}
function holds(c,cond,k){if(!cond)return true;const d=c.talk.conditions[cond]||'';
  if(c.cond){const v=c.cond(cond);if(v!=null)return !!v;}
  if(/percent/i.test(d))return c.rng()<0.5;
  if(/concerned city|in the city|local/i.test(d))return !!c.town&&TOWN_TOPIC[c.town]===k;
  return !!c.state.flags[c.talk.name+'#'+cond];}
function listAnswer(c,k,kind){const L=c.std.lists[k];
  if(!L)return pick(c.std.dontKnow,c.rng);
  if(kind==='LIST_TRUE')return pick(L.true,c.rng);if(kind==='LIST_FALSE')return pick(L.false.length?L.false:L.true,c.rng);
  return pick([...L.true,...L.false],c.rng);}
function ask(c,k){
  if(c.over||!c.available().includes(k))return null;
  c.lines.push({who:'party',text:question(c,k)});c.asked++;
  if(c.talk.tolerance!=null&&c.asked>c.talk.tolerance){c.lines.push({who:c.talk.name,text:pick(c.std.fedUp,c.rng)});c.over=true;return c;}
  if(c.extra&&!c.talk.topics[k]){const ig=(c.talk.topics.IGNORANCE||[]).filter(r=>r.text);c.lines.push({who:c.talk.name,text:ig.length?pick(ig,c.rng).text:pick(c.std.dontKnow,c.rng)});return c;}
  const rows=c.talk.topics[k]||[],seen=c.seen[k]=c.seen[k]||new Set();
  const open=rows.map((r,i)=>[r,i]).filter(([r,i])=>(!seen.has(i)||(r.answer&&/^LIST/.test(r.answer)))&&holds(c,r.condition,k));
  const fresh=open.filter(([r,i])=>!seen.has(i)),pool=fresh.length?fresh:open;
  const best=pool.find(([r])=>r.condition>0)||pool[0];
  if(!best){c.lines.push({who:c.talk.name,text:pick(c.std.nothingMore,c.rng)});return c;}
  const [r,i]=best;seen.add(i);
  if(r.text!=null&&r.text!=='')c.lines.push({who:c.talk.name,text:r.text});
  else if(r.answer&&/^LIST/.test(r.answer))c.lines.push({who:c.talk.name,text:listAnswer(c,k,r.answer)});
  else if(r.answer==='NOTMORE'){c.lines.push({who:c.talk.name,text:pick(c.std.nothingMore,c.rng)});c.dropped.add(k);}
  else if(r.answer==='NULL'&&r.action!==99)c.lines.push({who:c.talk.name,text:pick(c.std.dontKnow,c.rng)});
  act(c,r.action);return c;}
function act(c,a){if(!a)return;
  if(a===-1){c.offers.push('lodging');c.lines.push({who:'note',text:'(offers the party a place to stay)'});return;}
  if(a===-2){c.offers.push('food');c.lines.push({who:'note',text:'(offers the party food and drink)'});return;}
  if(a===99||a===98){c.over=true;c.lines.push({who:'note',text:'(ends the conversation)'});return;}
  c.state.flags[c.talk.name+'#'+a]=true;const d=c.talk.actions[a];if(c.onAction)c.onAction(a);
  const on=unlocks(c.talk)[a];if(on)c.state.unlocked[on]=true;
  c.lines.push({who:'note',text:'(story: '+(d||'action '+a)+')'});
  if(d&&/boot|throw .*out|terminate|end of dialog/i.test(d))c.over=true;}
function leave(c){if(c.over)return c;const g=c.talk.topics.GETOFF&&c.talk.topics.GETOFF.find(r=>r.text);
  c.lines.push({who:c.talk.name,text:g?g.text:pick(c.std.goodbyes,c.rng)});c.over=true;return c;}

// ---------- which talk belongs where ----------
// Town talk files are named by the town and the place's number in that town: KVIR01 is Kvirasim's place 1 (its
// temple), TIEF27 Tiefhusen's place 27, LOW08 Lowangen's place 8. A letter after the number (TIEF12B) is a later
// version of the same person. Taverns also have customers (TAVLOW*, TAVGAS*), and markets traders (MARKET*).
const TOWN_PREFIX={KVIRASIM:'KVIR',GASHOK:'GASH',FINSTER:'FINS',LOWANGEN:'LOW',TIEFHUS:'TIEF',TJOLMAR:'TJOL'};
function townTalks(star,town){const p=TOWN_PREFIX[town];if(!p)return [];const re=new RegExp('^'+p+'(\\d\\d)([A-Z]?)\\.TLK$','i'),out=[];
  for(const e of star.list){const m=re.exec(e.name);if(!m||!e.size)continue;const b=star.get(e.name);if(!b||!isTalk(b))continue;
    out.push({file:e.name,place:+m[1],version:m[2]||'',talk:parseTalk(latin1(b))});}
  return out.sort((a,b)=>a.place-b.place||a.version.localeCompare(b.version));}
// The topics that some file switches on, across all talk files: hidden until switched on.
function hiddenTopics(talks){const s=new Set();for(const t of talks)for(const k of Object.values(unlocks(t)))s.add(k);return [...s];}

// ---------- binary talk files (Lowangen's houses and a few more) ----------
// u16 partner count, then 12 bytes a partner: u32 (a pointer the game fills in), u16 first string, u16 name string
// (counted from the file's first string; 0xffff none), u16 head picture, u16 ?. Then for each partner a u16 state count and
// 8-byte states: text (counted from the partner's first string; 0xff none), flags (0x80: the program code does
// something on this state), three answer texts (0 none), three next states. A state with no answers goes on to its
// first next state; 0xff ends the talk. Then u16 text length, u16 string count, and the NUL-separated strings.
const isBinaryTalk=b=>{if(!b||b.length<20)return false;const u=o=>b[o]|b[o+1]<<8,n=u(0);if(!n||n>16)return false;let o=2+12*n;
  for(let i=0;i<n;i++){if(o+2>b.length)return false;o+=2+8*u(o);}return o+4<=b.length&&o+4+u(o)===b.length;};
function parseBinaryTalk(b){const u=o=>b[o]|b[o+1]<<8,n=u(0),partners=[];let o=2;
  for(let i=0;i<n;i++,o+=12)partners.push({first:u(o+4),name:u(o+6)===0xffff?null:u(o+6),head:u(o+8),states:[]});
  for(const p of partners){const k=u(o);o+=2;for(let i=0;i<k;i++,o+=8){const t=b[o],f=b[o+1],answers=[];
    for(let a=0;a<3;a++)if(b[o+2+a])answers.push({text:b[o+2+a],to:b[o+5+a]});
    p.states.push({text:t===0xff?null:t,action:!!(f&0x80)||t===0xff,answers,next:b[o+5]});}}
  const len=u(o);o+=4;return {binary:true,partners,strings:split0(b.subarray(o,o+len))};}
// a binary talk's string, by partner and its own number
const talkString=(t,p,n)=>n==null?null:t.strings[t.partners[p].first+n];

// One talk file by name, parsed (null when it is missing or not a text script).
function talkFile(star,name){const b=star.get(name);return b&&b.length&&isTalk(b)?parseTalk(latin1(b)):null;}
function binaryTalkFile(star,name){const b=star.get(name);return b&&isBinaryTalk(b)?parseBinaryTalk(b):null;}
const api={talkText,talkFile,binaryTalkFile,isBinaryTalk,parseBinaryTalk,talkString,readTopics,isTalk,parseTalk,unlocks,readStandard,startTalk,ask,leave,townTalks,hiddenTopics,TOWN_PREFIX,label};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2TALK=api;
})(typeof window!=='undefined'?window:globalThis);
