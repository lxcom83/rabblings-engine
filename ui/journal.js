/* Rabblings Engine: the shared journal's memory. Our own code.
   Holds what the game has told the player (conversations, scenes, quests) and the player's own notes, so any game can
   offer one searchable log. It never draws; the screen for it is still to be agreed. The game feeds it; it never
   learns a game's name.

     const J = RabJournal.create()
     J.add({key, kind, title, text, at, place})   kind: 'talk' | 'scene' | 'quest' | 'event' (anything short is kept).
                                 key, when given, is the game's own name for the entry: adding the same key again
                                 adds the new text to that entry instead of making a second one. Returns the entry id.
     J.done(keyOrId, true|false)  mark a quest finished or open again
     J.note(text, {about, place}) the player's own note, optionally about an entry; returns its id
     J.edit(id, text) / J.remove(id)   only the player's own notes can be changed or removed
     J.list({kind, open, place})  newest first
     J.search(words)              entries and notes holding every word (case and accents ignored), newest first
     J.toJSON() / RabJournal.fromJSON(obj) -> {journal, notes}   the one saved form for any game
     J.adopt(texts, kind)         bring in a game's older journal (a list of strings), once, oldest first */
(function(root){
'use strict';
const FORMAT='rabblings-journal',VERSION=1,MAX_TEXT=8000,MAX_ITEMS=5000;
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const clip=(s,n)=>(typeof s==='string'?s:typeof s==='number'||typeof s==='boolean'?String(s):'').slice(0,n);

function create(){let items=[],next=1,clock=0;
  const byKey=k=>items.find(e=>e.key!=null&&e.key===k);
  const find=k=>typeof k==='number'?items.find(e=>e.id===k):byKey(String(k));
  const stamp=at=>{clock++;return {seq:clock,at:at==null?null:at};};
  const trim=()=>{if(items.length>MAX_ITEMS){const keep=items.filter(e=>e.own||e.kind==='quest'),rest=items.filter(e=>!(e.own||e.kind==='quest'));items=keep.concat(rest.slice(rest.length-(MAX_ITEMS-keep.length))).sort((a,b)=>a.seq-b.seq);}};
  const J={
    add(e){e=e||{};const key=e.key==null?null:String(e.key),old=key!=null?byKey(key):null,text=clip(e.text,MAX_TEXT);
      if(old){if(text&&!old.text.split('\n').includes(text))old.text=clip(old.text?old.text+'\n'+text:text,MAX_TEXT);if(e.title)old.title=clip(e.title,200);Object.assign(old,stamp(e.at));return old.id;}
      const it=Object.assign({id:next++,key,kind:clip(e.kind||'event',24),title:clip(e.title,200),text,place:e.place==null?null:clip(e.place,120),done:false,own:false},stamp(e.at));
      items.push(it);trim();return it.id;},
    done(k,v){const e=find(k);if(!e)return false;e.done=v!==false;return true;},
    note(text,o){o=o||{};const about=o.about!=null?find(o.about):null;
      const it=Object.assign({id:next++,key:null,kind:'note',title:'',text:clip(text,MAX_TEXT),place:o.place==null?(about?about.place:null):clip(o.place,120),about:about?about.id:null,done:false,own:true},stamp(o.at));
      items.push(it);trim();return it.id;},
    edit(id,text){const e=items.find(x=>x.id===id);if(!e||!e.own)return false;e.text=clip(text,MAX_TEXT);return true;},
    remove(id){const i=items.findIndex(x=>x.id===id);if(i<0||!items[i].own)return false;items.splice(i,1);return true;},
    list(f){f=f||{};return items.filter(e=>(!f.kind||e.kind===f.kind)&&(f.open==null||(f.open?!e.done:e.done))&&(!f.place||e.place===f.place)).sort((a,b)=>b.seq-a.seq).map(e=>Object.assign({},e));},
    search(words){const w=fold(words).split(/\s+/).filter(Boolean);if(!w.length)return J.list();
      return items.filter(e=>{const t=fold(e.title+' '+e.text+' '+(e.place||''));return w.every(x=>t.includes(x));}).sort((a,b)=>b.seq-a.seq).map(e=>Object.assign({},e));},
    adopt(texts,kind){let n=0;for(const t of texts||[]){if(t==null||t==='')continue;J.add({kind:kind||'event',text:String(t)});n++;}return n;},
    get size(){return items.length;},
    toJSON(){return {format:FORMAT,version:VERSION,items:items.map(e=>{const o={kind:e.kind,text:e.text,seq:e.seq};if(e.key!=null)o.key=e.key;if(e.title)o.title=e.title;if(e.place!=null)o.place=e.place;if(e.at!=null)o.at=e.at;if(e.done)o.done=true;if(e.own)o.own=true;if(e.about!=null)o.about=e.about;o.id=e.id;return o;})};},
    _load(list){const ids=new Set(items.map(e=>e.id));for(const o of list.slice(-MAX_ITEMS*2)){   /* never more than twice what the journal keeps; ids looked up in a set */if(!o||typeof o!=='object')continue;const it={id:o.id|0||next,key:typeof o.key==='string'||typeof o.key==='number'?String(o.key):null,kind:clip(o.kind||'event',24),title:clip(o.title,200),text:clip(o.text,MAX_TEXT),
        place:o.place==null?null:clip(o.place,120),done:!!o.done,own:!!o.own,about:o.about==null?null:o.about|0,seq:o.seq|0,at:typeof o.at==='string'||typeof o.at==='number'?o.at:null};
      if(ids.has(it.id))it.id=next;ids.add(it.id);items.push(it);next=Math.max(next,it.id+1);clock=Math.max(clock,it.seq);}items.sort((a,b)=>a.seq-b.seq);trim();}};
  return J;}

function fromJSON(o){const J=create(),notes=[];
  if(!o||typeof o!=='object'||o.format!==FORMAT||!Array.isArray(o.items)){notes.push('The journal in this save could not be read, so it starts empty.');return {journal:J,notes};}
  if((o.version|0)>VERSION)notes.push('This journal was made by a newer engine (version '+o.version+'); what could be read is kept.');
  if(o.items.length>MAX_ITEMS*2)notes.push('This journal held '+o.items.length+' entries; only the newest '+(MAX_ITEMS*2)+' were read.');
  J._load(o.items);return {journal:J,notes};}

const api={create,fromJSON,FORMAT,VERSION};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabJournal=api;
})(typeof window!=='undefined'?window:globalThis);
