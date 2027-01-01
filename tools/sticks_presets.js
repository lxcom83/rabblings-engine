/* Rabblings Engine: copies input/sticks.yaml into ui/sticks.js (its built-in copy, for pages opened from disk).
   node tools/sticks_presets.js   (tests/sticks.js checks the two are the same) */
'use strict';
const fs=require('fs'),path=require('path'),Y=require('../mod/yaml.js');
const root=path.join(__dirname,'..'),y=Y.parse(fs.readFileSync(path.join(root,'input/sticks.yaml'),'utf8'));
const f=path.join(root,'ui/sticks.js'),s=fs.readFileSync(f,'utf8');
const out=s.replace(/\/\*PRESETS\*\/[\s\S]*?\/\*END\*\//,'/*PRESETS*/'+JSON.stringify(y.presets)+'/*END*/');
fs.writeFileSync(f,out);console.log('ui/sticks.js: '+y.presets.length+' layouts');
