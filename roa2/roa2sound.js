/* Star Trail's sound, from the player's own files, on the shared audio modules (audio/opl.js, audio/miles.js,
   audio/voc.js, audio/mixer.js).
     music      FX.DAT's Miles XMI songs on the AdLib chip, with STAR.DAT's SAMPLE.AD instrument bank
     effects    FX.DAT's VOC sounds (CLICK, MONEY, DIALOG ...)
     speech     SPEECH.DAT and SPEECHCD.DAT: MSPnn / FSPnn are the spell formulas, spoken by a male or female
                caster (clip nn is spell nn in the game's own spell list, so Astral Theft, spell 13, says
                "Rapina Magica"); ELSURn / ALATZn are the tavern introduction's voices.
   Every file but STAR.DAT is optional: without FX.DAT the game is silent, without SPEECH.DAT it does not speak.
   ROA2SOUND.create(mixer) -> {use(files), place(kind), level(name), battle(), travel(), camp(), effect(name),
                               spell(id, female), voice(name), has} */
(function(root){
'use strict';
const pad=n=>String(n).padStart(2,'0');
// which song plays where: the song names are the game's own, one per kind of place and per town or dungeon
const PLACE_SONG={temple:'TEMPLE',healer:'HEALER',inn:'INN',smith:'SMITH',tavern:'TAVERN',shop:'SHOP',
  status:'STATUS',options:'OPTIONS',automap:'AUTOMAP',diary:'DIARY',disk:'DISKMENU',create:'GENERATE',brothel:'BROTHEL'};
const LEVEL_SONG=[[/^KVIRASIM/,'KVIRASIM'],[/^GASHOK/,'GASHOK'],[/^FINSTER/,'FINSTER'],[/^LOWANGEN/,'LOWANGEN'],
  [/^TIEFHUS/,'TIEFHUS'],[/^TJOLMAR/,'TJOLMAR'],[/^PHEXTEMP/,'PHEXTEMP'],[/^BLUT/,'BLUT'],[/^BINGE/,'BINGE'],
  [/^FINAL/,'FINAL'],[/^NATURE/,'SWAMP']];
function create(mixer){
  let star=null,fx=null,speech=[],cache=new Map(),levelSong=null,lastVoice=null;
  const voc=(dat,name)=>{const k=name;if(cache.has(k))return cache.get(k);let v=null;
    try{const b=dat.get(name);if(b&&b.length)v=root.RabVOC.readVoc(b);}catch(e){v=null;}cache.set(k,v);return v;};
  const song=name=>{if(!fx)return null;try{const b=fx.get(name+'.XMI');return b&&b.length?b:null;}catch(e){return null;}};
  const playSong=name=>{const b=song(name);if(b)mixer.music(name,b);};
  const api={
    // files: {star, fx, speech, speechcd} opened .DAT archives (ROA2.openDat); any but star may be missing
    use(files){star=files.star||null;fx=files.fx||null;speech=[files.speech,files.speechcd].filter(Boolean);cache=new Map();
      if(star){try{mixer.setBank(root.RabMiles.readBank(star.get('SAMPLE.AD')));}catch(e){}}},
    get lastVoice(){return lastVoice;},
    get has(){return {music:!!(fx&&star),speech:speech.length>0};},
    place(kind){const s=PLACE_SONG[kind];if(s)playSong(s);},
    // back out in the street or a dungeon: that place's own song
    level(name){const n=String(name||'').toUpperCase();const m=LEVEL_SONG.find(([re])=>re.test(n));levelSong=m?m[1]:null;if(levelSong)playSong(levelSong);},
    back(){if(levelSong)playSong(levelSong);},
    battle(){playSong('QCOMBAT');},
    travel(){playSong('GMTRAVEL');},
    camp(){playSong('CAMP');},
    song:playSong,
    effect(name){if(!fx)return;const v=voc(fx,String(name).toUpperCase().replace(/\.VOC$/,'')+'.VOC');if(v)mixer.sound(v.samples,v.rate,'effect');},
    // a voice clip by name, from SPEECH.DAT or SPEECHCD.DAT; resolves when it has finished
    voice(name){const n=String(name).toUpperCase().replace(/\.VOC$/,'')+'.VOC';
      for(const d of speech){const v=voc(d,n);if(v){lastVoice=n;return mixer.sound(v.samples,v.rate,'speech');}}return Promise.resolve();},
    // a caster speaking the spell's formula: spell ids count from 1 in the game's list
    spell(id,female){if(!(id>=1&&id<=85))return Promise.resolve();return api.voice((female?'FSP':'MSP')+pad(id));}};
  return api;}
root.ROA2SOUND={create,PLACE_SONG,LEVEL_SONG};
if(typeof module!=='undefined'&&module.exports)module.exports=root.ROA2SOUND;
})(typeof window!=='undefined'?window:globalThis);
