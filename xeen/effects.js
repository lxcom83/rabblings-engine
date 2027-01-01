/* Xeen's AdLib effects: which of the numbered sounds inside the game's own sound driver goes with what, and which picture flies. The sounds themselves are
   played by music.js, straight from the driver file (promus) in the player's INTRO.CC, SWRD.CC or XEEN.CC. The numbers were read by us from the CD's
   WORLD\XEEN.DAT (every call of 07ff:081e). Our own code. */
(function(root){
'use strict';
const N={kill:4,enchant:13,charge:14,wrong:15,miss:6,step:[8,7],door:10,scream:11,heal:30,item:20,no:21,drunk:28,fell:38,light:39,stairs:44,gate:45,wall:46,open:47,arrow:49,away:51,gold:54,blow:60};
/* harm to a hero, by kind: plain, magic, fire, electricity, cold, poison, energy, sleep (1b98:2d0d and 2667:14fd say the same) */
const BLOW=[29,27,22,23,24,26,25,38];
/* what a monster sends from afar, by the kind of its harm: the sound (2787) and the picture pow<n>.icn (2780) */
const SHOT=[49,18,13,14,15,17,16],SHOT_PIC=[12,14,0,4,8,10,13];
/* spells: the sound, and the picture if it flies (the routines at 2964) */
const SPELL={'Acid Spray':[17,10],'Awaken':[30],'Beast Master':[18,7],'Bless':[30],'Clairvoyance':[20],'Cold Ray':[15,8],'Create Food':[20],'Cure Disease':[30],'Cure Paralysis':[30],'Cure Poison':[30],'Cure Wounds':[30],'Dancing Sword':[18,14],
 'Day of Protection':[20],'Day of Sorcery':[20],'Deadly Swarm':[13,15],'Detect Monster':[20],'Divine Intervention':[20],'Dragon Sleep':[18,7],'Elemental Storm':[13,0],'Energy Blast':[16,13],'Etherealize':[51],'Fantastic Freeze':[15,8],'Fiery Flail':[13,2],
 'Finger of Death':[18,14],'Fire Ball':[13,0],'First Aid':[30],'Flying Fist':[18,14],'Frost Bite':[0,8],'Golem Stopper':[16,6],'Heroism':[30],'Holy Bonus':[30],'Holy Word':[18,13],'Hypnotize':[18,7],'Identify Monster':[20],'Implosion':[18,6],'Incinerate':[22,1],
 'Inferno':[13,1],'Insect Spray':[17,10],'Jump':[51],'Levitate':[20],'Light':[39],'Lightning Bolt':[14,3],"Lloyd's Beacon":[51],'Magic Arrow':[49,11],'Mass Distortion':[18,6],'Mega Volts':[14,4],'Moon Ray':[16,13],"Nature's Cure":[30],'Pain':[18,14],
 'Poison Volley':[49,11],'Power Cure':[30],'Power Shield':[20],'Prismatic Light':[18,14],'Prot. from Elements':[20],'Raise Dead':[30],'Resurrect':[30],'Revitalize':[30],'Shrapmetal':[16,15],'Sleep':[18,7],'Sparks':[14,5],'Star Burst':[13,15],'Stone to Flesh':[30],
 'Sun Ray':[16,13],'Super Shelter':[30],'Suppress Disease':[20],'Suppress Poison':[20],'Teleport':[51],'Time Distortion':[51],'Town Portal':[51],'Toxic Cloud':[17,10],'Turn Undead':[18,13],'Walk on Water':[20],'Wizard Eye':[20]};   /* Wizard Eye's sound is (ours): its call was not found, and one routine with this sound has no caller */
/* Elemental Storm throws its kind when it is cast: fire, electricity, cold or poison */
const STORM=[[13,0],[14,5],[15,9],[17,10]];
/* ctx: {on(), driver() -> the driver file's bytes, music} */
function create(ctx){let foot=0;
 const play=n=>{const d=n>0&&ctx.on()&&ctx.driver();return d?ctx.music.fx(d,n):false;};
 return {N,play,step:()=>play(N.step[foot^=1]),blow:k=>play(BLOW[k|0]||BLOW[0]),
  spell(n){const s=n==='Elemental Storm'?STORM[Math.floor(Math.random()*4)]:SPELL[n]||[0];play(s[0]);return s;}};}
const api={create,N,BLOW,SHOT,SHOT_PIC,SPELL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.XeenEffects=api;
})(typeof self!=='undefined'?self:this);
