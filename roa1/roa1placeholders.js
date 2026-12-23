/* Blade of Destiny: clean placeholders for the parts being rebuilt from the program itself (Lucas, 23 Dec 2026).
   The talks, the dungeon features, the road events and the endings come from BLADEM.EXE's own code; each is decoded and
   proved (roa1/EVIDENCE.md) before it replaces its placeholder here. Until then a placeholder does the least the game
   can go on with and says plainly that this part is not decoded yet, instead of guessing at the story.
   Our own code; nothing here comes from any other project.
   Exports the names the scene code calls: ROA1DUNGEONS, ROA1TALKS, ROA1ENDINGS, ROA1EVENTS. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const R=node?require('./roa1.js'):root.ROA1,P=node?require('./roa1places.js'):root.ROA1PLACES;
const NOT_YET='This part of Blade of Destiny is not decoded yet.';
const say=(c,t)=>c&&c.ui&&c.ui.say?c.ui.say(t):Promise.resolve();
const AHEAD=[[0,-1],[1,0],[0,1],[-1,0]];
// game text 48 is the first skill (UNARMED), so LOCKS (text 96) is skill 48; FORAMEN (text 134) is spell 28 (text 107 is spell 1)
const SKILL_LOCKS=48,SPELL_FORAMEN=28,TOWN_DASPOTA=(R.TOWN_NAMES||[]).findIndex(n=>/daspota/i.test(n))+1||-1;
const best=(c,score)=>{const L=P&&P.fit?P.fit(c.state):[];return L.reduce((a,h)=>!a||score(h)>score(a)?h:a,null);};

const ROA1DUNGEONS={
  restore:(S,map)=>map,tick:()=>{},gas:()=>false,
  // the square ahead, when it holds a door: its data entry (force, pick, spell) or true
  doorAhead(G){const [dx,dy]=AHEAD[G.dir&3],x=G.x+dx,y=G.y+dy,L=G.map&&G.map.levels[G.level];if(!L||x<0||y<0||x>15||y>15)return null;
    return (L[y*16+x]>>4)===R.DTILE.DOOR?(G.map.doorAt(G.level,x,y)||true):null;},
  findChests:()=>[],introOf:()=>null,wonIn:()=>{},arrive:async()=>{},kit:c=>c,flagsOf:()=>({}),
  // Doors: the dungeon's own data file lists each door with three numbers (force, pick, spell). OUR RULE UNTIL THE
  // PROGRAM'S DOOR ROUTINE IS DECODED: a listed door with any of them set is locked; breaking it tests the strongest
  // hero's strength, picking it the best LOCKS skill, the spell needs a caster with FORAMEN; each number is the test's
  // penalty. Opening turns the square into an open door.
  async door(c,mode){const G=c.here,[dx,dy]=AHEAD[G.dir&3],x=G.x+dx,y=G.y+dy,L=G.map.levels[G.level],i=y*16+x;
    if(x<0||y<0||x>15||y>15||!L)return true;
    const open=()=>{L[i]=(R.DTILE.OPEN_DOOR<<4)|(L[i]&15);return true;};
    const d=G.map.doorAt(G.level,x,y),locked=d&&(d.force||d.pick||d.spell);
    if(!locked||mode==='free')return open();
    if(!mode)return null;
    let ok=false;
    if(mode==='force'){const h=best(c,h=>P.value?P.value(h,'strength'):0);ok=h&&P.testAttribute(h,'strength',d.force|0,c.rnd)>0;}
    else if(mode==='pick'){const h=best(c,h=>(h.skills||[])[SKILL_LOCKS]|0);ok=h&&P.testSkill(h,SKILL_LOCKS,d.pick|0,c.places&&c.places.skills,c.rnd)>0;}
    else if(mode==='spell'){const h=best(c,h=>(h.spells||[])[SPELL_FORAMEN]|0);ok=h&&((h.spells||[])[SPELL_FORAMEN]|0)>0&&h.astral>=5;if(ok)h.astral-=5;}
    if(ok)return open();await say(c,'It does not give way.');return null;},
  async chest(){return false;},async lever(c){await say(c,NOT_YET);},
  // resting: the clock moves on; healing while resting is the places module's (a full night's rest is decoded later)
  async rest(c){await say(c,NOT_YET);},
  // splitting the party in dungeons comes with the dungeon routines
  others:()=>[],mergeable:()=>[],merge:()=>false,split:()=>false,switchTo:()=>null,hands:async()=>false,leverHere:()=>false};

const ROA1TALKS={
  DASPOTA:TOWN_DASPOTA,tick:()=>{},
  findTalks:()=>({base:0,first:0,daspota:[]}),
  talk:async c=>say(c,NOT_YET),ruin:async c=>say(c,NOT_YET),informer:async c=>say(c,NOT_YET),harbour:async c=>say(c,NOT_YET),
  tavern:async c=>say(c,'The tavern is busy tonight, but nobody has anything to say to you yet. '+NOT_YET),
  daspota:async c=>say(c,NOT_YET),special:async()=>false,citizen:async c=>say(c,NOT_YET),house:async c=>say(c,NOT_YET),
  street:async()=>{},farewell:async()=>{},join:()=>{},part:()=>{},showMap:async c=>say(c,NOT_YET)};

const ROA1ENDINGS={finale:async c=>say(c,NOT_YET),hyggelik:()=>null,skull:()=>null,late:async()=>{}};

// road events: a crossing goes straight over (its story comes later); meetings and road stops say so
const ROA1EVENTS={
  async crossing(c,north){await say(c,NOT_YET);return [null,null];},
  async meeting(c){await say(c,NOT_YET);},async run(c){await say(c,NOT_YET);return {};},deadShip:async()=>false};

const api={ROA1DUNGEONS,ROA1TALKS,ROA1ENDINGS,ROA1EVENTS,NOT_YET};
if(node)module.exports=api;else Object.assign(root,api);
})(typeof window!=='undefined'?window:globalThis);
