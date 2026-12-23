/* Named saved games, ten places for each adventure (World of Xeen, Swords of Xeen), kept in this browser beside the automatic save. Our own code. */
(function(root){
'use strict';
const PLACES=10,key=a=>'xeenlab-slots:'+a;
function create(store){
 const get=k=>{try{return store.getItem(k);}catch(e){return null;}},read=a=>{try{const v=JSON.parse(get(key(a))||'null');return Array.isArray(v)?v:[];}catch(e){return [];}};
 /* what is in each place: {name, at} or null. The games themselves are kept one by one, so listing them stays quick */
 function list(a){const L=read(a);return Array.from({length:PLACES},(_,i)=>L[i]&&get(key(a)+':'+i)?L[i]:null);}
 function put(a,i,name,data,more){const L=read(a),old=get(key(a)+':'+i);try{store.setItem(key(a)+':'+i,data);while(L.length<PLACES)L.push(null);L[i]=Object.assign({name:String(name).slice(0,20),at:Date.now()},more);store.setItem(key(a),JSON.stringify(L));return true;}
  catch(e){try{if(old!=null)store.setItem(key(a)+':'+i,old);}catch(x){}return false;}}   /* full: what was there stays */
 return {list,put,data:(a,i)=>get(key(a)+':'+i),PLACES};}
const XeenSaves={create,PLACES};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSaves;else root.XeenSaves=XeenSaves;
})(typeof self!=='undefined'?self:this);
