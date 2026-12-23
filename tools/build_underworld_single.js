/* Packs the Underworld player into one HTML file that opens anywhere, even without a server: scripts, rulesets and button art inside, no game data.
   Usage: node tools/build_underworld_single.js <three r128 three.min.js> <output.html> */
'use strict';
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),[three,out]=process.argv.slice(2);if(!out){console.error('usage: node tools/build_underworld_single.js <three.min.js> <output.html>');process.exit(1);}
const rd=f=>fs.readFileSync(path.join(root,f),'utf8'),safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--');
let h=rd('underworld/index.html');const icons={};for(const m of h.matchAll(/data-icon="([^"]+)"/g))icons[m[1]]='data:image/webp;base64,'+fs.readFileSync(path.join(root,'ui/skins/bronze',m[1]+'.webp')).toString('base64');
const R={};for(const g of ['uw1','uw2']){R[g]={};for(const f of require('../underworld/rules.js').FILES)R[g][f]=rd('rulesets/underworld/'+g+'/'+f+'.yaml');}
h=h.replace(/<script src="([^"]+)"><\/script>/g,(m,s)=>{const t=/three/.test(s)?fs.readFileSync(three,'utf8'):rd(path.join('underworld',s));const extra=/skin\.js$/.test(s)?'\nRabSkin.url=(g,n)=>('+JSON.stringify(icons)+')[g+"/"+n]||"";':/rules\.js$/.test(s)?'\nwindow.UW_RULES='+JSON.stringify(R)+';':'';return '<script>'+safe(t+extra)+'</script>';});
fs.writeFileSync(out,h);console.log(out,Math.round(h.length/1024)+' KB');
