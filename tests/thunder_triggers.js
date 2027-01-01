// Thunderscape trigger rules (thunder/triggers.js): conditions, the order they are tested in, else marks, world values, learning by doing.
const TR=require('../thunder/triggers.js');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m);}};
const party=[{name:'A',number:0,hp:10,st:[12,14,10,10,10],race:'human',gender:'m',skills:{lock_picking:20}},{name:'Theros',number:1,hp:0,st:[15,10,10,10,10],skills:{}}];
const world=o=>Object.assign({sx:5,sy:7,z:100,facing:0,vars:{3:4,10:65535,11:-1},party,active:0,held:null,block:0,thing:0,rnd:()=>0.5,mode:0,
  raceNo:()=>1,sexNo:()=>1,skillTest:()=>false,statTest:()=>false,carries:()=>false,doorState:()=>0,alive:()=>false},o||{});
const trig=(conds,s)=>({conds:conds.map(([type,...a])=>({type,a:a.concat(Array(10).fill(0)).slice(0,10)})),s:Object.assign({click:0,cx:-1,cy:-1,held:null,block:null},s||{}),events:[]});
const sq=(x,y)=>y*256+x;
// square, companions
ok(TR.check(trig([[1,sq(5,7)]]),world()).ok,'condition 1: the party stands on its square');
ok(!TR.check(trig([[1,sq(6,7)]]),world()).ok,'condition 1: another square fails');
ok(TR.check(trig([[2,1]]),world()).ok,'condition 2: companion 1 is in the party');
{const r=TR.check(trig([[2,7,12]]),world());ok(!r.ok&&r.mark===12,'condition 2: missing companion gives its else mark: '+JSON.stringify(r));}
ok(TR.check(trig([[3,1]]),world()).ok,'condition 3: companion 1 is down');
// the first failing condition stops the test, and its mark is the one used
{const r=TR.check(trig([[28,3,5],[2,7,12]]),world());ok(!r.ok&&r.mark===0,'a failing flag test stops before the companion test');}
{const r=TR.check(trig([[28,3,4],[2,7,12]]),world());ok(!r.ok&&r.mark===12,'... and when it passes, the next one is tested');}
// clicks
ok(!TR.check(trig([[4]]),world()).ok,'condition 4 waits for a click on a north wall');
ok(TR.check(trig([[4]],{click:TR.CLICK.wall}),world()).ok,'condition 4: a north wall was clicked');
ok(!TR.check(trig([[5]],{click:TR.CLICK.wall}),world()).ok,'condition 5 waits for the west wall, not the north one');
ok(TR.check(trig([[6]],{click:TR.CLICK.flat}),world()).ok,'condition 6: the floor was clicked');
ok(TR.check(trig([[7]],{click:TR.CLICK.door}),world()).ok,'condition 7: a door was clicked');
ok(TR.check(trig([[9]],{click:TR.CLICK.item}),world()).ok,'condition 9: an item on the floor was clicked');
ok(TR.check(trig([[11,sq(48,38),7]],{click:TR.CLICK.wall,cx:48,cy:38,held:7}),world()).ok,'condition 11: item 7 used on the north wall of 48,38');
ok(!TR.check(trig([[11,sq(48,38),7]],{click:TR.CLICK.wall,cx:48,cy:38,held:8}),world()).ok,'condition 11: another item does not count');
ok(!TR.check(trig([[11,sq(48,38),7]],{click:TR.CLICK.wall,cx:48,cy:38,held:null}),world()).ok,'condition 11: an empty hand does not count');
ok(TR.check(trig([[37,4]],{click:TR.CLICK.block,block:4}),world()).ok,'condition 37: block 4 was clicked');
ok(!TR.check(trig([[37,4]],{click:TR.CLICK.block,block:5}),world()).ok,'condition 37: another block does not count');
ok(TR.check(trig([[40,9,4]],{click:TR.CLICK.block,block:4,held:9}),world()).ok,'condition 40: item 9 used on block 4');
// flags and world values
ok(TR.check(trig([[29,3,5]]),world()).ok&&!TR.check(trig([[29,3,4]]),world()).ok,'condition 29: a flag below a value');
ok(TR.check(trig([[30,3,3]]),world()).ok&&!TR.check(trig([[30,3,4]]),world()).ok,'condition 30: a flag above a value');
ok(TR.check(trig([[28,10,65535]]),world()).ok&&TR.check(trig([[28,11,65535]]),world()).ok,'condition 28: a flag holding -1 matches 65535 (16-bit)');
ok(TR.check(trig([[29,11,0]]),world()).ok,'condition 29 compares signed: -1 is below 0');
ok(TR.flag(251,world())===5&&TR.flag(252,world())===7&&TR.flag(253,world())===100,'flags 251-253: the party\'s square and height');
ok(TR.flag(65536-3,world())===4,'a minus sign is dropped when reading a flag');
{const v=TR.flag(306,world({rnd:()=>0.99}));ok(v===6,'flag 306: a random number from 1 to 6: '+v);}
// facing and height
ok(TR.facingOk(10,0,0,1)&&!TR.facingOk(40,0,0,1)&&TR.facingOk(110,100,100,1),'condition 33: facing within 16 of the direction');
ok(!TR.facingOk(250,0,0,1),'condition 33: as in the program, the range does not reach across 0');
ok(TR.facingOk(100,160,96,1)&&!TR.facingOk(200,160,96,1),'condition 34: facing within a range');
ok(TR.check(trig([[36,40,60]]),world({z:100})).ok&&!TR.check(trig([[36,51,60]]),world({z:100})).ok,'condition 36: the height less 50 within a range');
// tests with else marks
{const r=TR.check(trig([[19,129,12,30,5]]),world());ok(!r.ok&&r.mark===5,'condition 19: a failed skill test gives its else mark');}
ok(TR.check(trig([[19,129,12,30,5]]),world({skillTest:(w,s,d)=>w===129&&s===12&&d===30})).ok,'condition 19 passes who, skill and difficulty');
{const r=TR.check(trig([[39,128,180,3]]),world());ok(!r.ok&&r.mark===3,'condition 39: not carrying the item gives its else mark');}
ok(TR.check(trig([[41,12]]),world()).ok&&!TR.check(trig([[41,12]]),world({alive:t=>t===12})).ok,'condition 41: no creature of the kind is left');
// who a test is about
ok(TR.whoList(128,world()).length===1,'128 means anyone standing (the fallen do not count)');
ok(TR.whoList(129,world())[0]===party[0],'129 means the active character');
// learning by doing
{const m={skills:{sword:20}};let up=0;for(let i=0;i<5&&!up;i++)up=TR.practise(m,'sword',30,()=>0.999)?i+1:0;
 ok(up===2&&m.skills.sword===21&&m.practice.sword===0,'practice of up to 2x30-20 a use; the skill rises when practice passes 3x20: after '+up+' uses, '+m.skills.sword);}
{const m={skills:{sword:70}};ok(!TR.practise(m,'sword',30,()=>0.999)&&!(m.practice&&m.practice.sword),'nothing is learned against a difficulty under half the skill');}
{const m={skills:{}};ok(!TR.practise(m,'sword',30,()=>0.5),'a skill of 0 is never learned by doing');}
ok(TR.SCRIPT_SKILL[12]===11&&TR.SCRIPT_SKILL[18]===14,'script skill numbers follow the program\'s table');
console.log(bad?bad+' of '+n+' failed':'all '+n+' passed');process.exit(bad?1:0);
