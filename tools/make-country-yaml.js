/* Rabblings Engine: writes world/country.yaml from the rules as shipped in world/country.js (RabCountry.RULES), so
   the two never disagree. Our own code.   node tools/make-country-yaml.js */
const fs=require('fs'),path=require('path'),C=require('../world/country.js'),Y=require('../mod/yaml.js');
const flow=v=>Array.isArray(v)?'['+v.map(flow).join(', ')+']':typeof v==='string'?JSON.stringify(v):String(v);
const NOTE={seed:'0: the level\'s own seed. Any other number lays the same level out another way',
  fields:'the fields: regions of country about region metres across, each with its own lie; rows and columns in metres; strips: up to this many to a field; size: how much smaller or larger a region\'s fields run; hedged: the share of field edges hedged (pasture regions to arable); stretch: metres of a row edge hedged or not as one; gap, gate, tree: the share of 10 m hedge pieces left out, made a gate, given a tree; track, lane: half-widths of the farm tracks and lanes; yard: the farmyard\'s radius',
  farms:'a farm at the middle of each region where there is farmland, this share of them (its buildings: groups.farm); orchard trees behind',
  hamlets:'hamlets along the roads: every so many metres, with so many houses, a church now and then, walled gardens behind this share of the cottages; none within keep_off of a town',
  groups:'one map object drawn as a small group: each member [model, along, across (metres from the object, its front to its heading), turn (degrees), chance]; a level may place a farm or a cottage_garden as one object',
  stations:'a station where the railway passes within near_town of a town: platforms platform metres long and a passing loop',
  rivers:'water wider than deep_over metres is deep (boats only); narrower is bank (crossed only at a ford or bridge)',
  crossings:'the bridge (or ford) each kind of way gets over each kind of water, by type (docs/MODEL-FORMAT.md)',
  trenches:'WW1 only: the front wanders this much; no man\'s land, the support and reserve lines, the communication trenches, the wire belt, in metres; craters: how torn the ground is in no man\'s land and at the front, and how far behind it the shell holes go on',
  seasons:'the season\'s look: each crop [name, share, [r, g, b], how it is drawn: grass | rows | furrow | stubble | snow | flower]; pasture [name, share, colour]; grass, the open ground; woods, the picture of the woods; snow, 0..1; leaves, the trees\' leaves (none: as modelled)',
  quality:'how much is drawn at each quality: trees, the share kept; hedges, gates, trenches3d, wire: metres out to which they are drawn in 3D; craters: the shell holes; far: the scenery\'s reach'};
function write(o,ind){let s='';for(const [k,v] of Object.entries(o)){if(v&&typeof v==='object'&&!Array.isArray(v)){s+=ind+k+':\n'+write(v,ind+'  ');}
  else if(Array.isArray(v)&&v.length&&Array.isArray(v[0])){s+=ind+k+':\n'+v.map(x=>ind+'  - '+flow(x)+'\n').join('');}
  else s+=ind+k+': '+(v===null?'null':flow(v))+'\n';}return s;}
let out='# The countryside laid over a Rabblings level (world/country.js): read by every game that draws it (Rabblings Skies).\n# A mod may lay its own over these, key by key: world/country.yaml in the mod.\n# Written by tools/make-country-yaml.js from the rules as shipped; the two must agree (tests/country.js checks).\n';
for(const [k,v] of Object.entries(C.RULES)){out+='\n# '+NOTE[k]+'\n'+write({[k]:v},'');}
const back=Y.parse(out);if(JSON.stringify(back)!==JSON.stringify(C.RULES)){console.error('the YAML does not read back the same');process.exit(1);}
fs.writeFileSync(path.join(__dirname,'..','world','country.yaml'),out);console.log('wrote world/country.yaml, '+out.length+' bytes');
