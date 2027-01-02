// The list of World of Xeen's options for modders, written from the options themselves (xeen/settings.js, xeen/combat.js):
//   node tools/xeen_options.js          writes rulesets/xeen/OPTIONS.md
//   require('./xeen_options.js').text() the same words, for the test that keeps the file current
const fs=require('fs'),path=require('path'),vm=require('vm'),R=path.join(__dirname,'..'),OUT=path.join(R,'rulesets/xeen/OPTIONS.md');
function text(){const el={style:{},classList:{contains:()=>false}},w={document:{body:el,getElementById:()=>null,createElement:()=>el},localStorage:{getItem:()=>null,setItem(){}}};w.window=w;w.globalThis=w;w.self=w;vm.createContext(w);
 for(const f of ['ui/options.js','xeen/settings.js','xeen/combat.js'])vm.runInContext(fs.readFileSync(path.join(R,f),'utf8'),w,{filename:f});
 const cell=t=>String(t).replace(/\|/g,'/'),D=w.XeenCombat.DIFF;
 return `# World of Xeen: its options

Every option on the settings panel, for World of Xeen and Swords of Xeen, with the values it may have: \`c\` is Classic (as the game was made), \`r\` is Rabblings.
Written by \`tools/xeen_options.js\` from the panel itself. These are the names for the \`settings:\` block of a mod's \`metadata.yaml\`, until the engine has one list for every game:

\`\`\`
settings:
  slider: classic       # every option below at once: classic or rabblings; what follows is laid over it
  light: "r"            # or "rabblings"
  panels: "floating"
  diff: "expert"
  required: [light]     # optional: the player is told when he changes one of these
\`\`\`

They hold while the mod is loaded. The player may change any of them (they are marked M in the Rabblings menu, and one button under Mods puts them back); his own settings are kept apart
and come back when the mod is gone. Of several mods the last loaded wins. What is unknown or not allowed is left out and named in the load report with its line. \`keys\`, sound, music, speech
and its text belong to the player: a mod's choice for them is passed over.

| Option | What it is | \`c\` | \`r\` |
|---|---|---|---|
${w.XeenSettings.OPTS.map(o=>`| \`${o.k}\` | ${cell(o.name)} | ${cell(o.c)} | ${cell(o.r)} |`).join('\n')}

\`diff\`, the difficulty, is one of ${Object.keys(D).map(k=>`\`${k}\` (${D[k].name})`).join(', ')}. Monsters whose \`hates\` is 15 (they go for everybody) strike the whole party on \`classic\` and \`expert\`, one hero on \`story\` and \`adventurer\`. \`panels\`, how the panels stand (it counts only with \`screen: r\`), is \`framed\` or \`floating\`. \`torch\` counts only with \`light: r\`, \`foes\` only with \`fight: c\`.

Retired, and still read: \`wide\` (Full screen layout). Its \`c\`, the toolbar, now means \`panels: floating\`, its \`r\` \`panels: framed\`.
`;}
module.exports={text,OUT};
if(require.main===module){fs.writeFileSync(OUT,text());console.log('wrote '+OUT);}
