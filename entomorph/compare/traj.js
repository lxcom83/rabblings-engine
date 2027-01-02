// traj.js W S THING FROM TO : original and ours, one thing's record side by side (changed bytes only)
const fs=require('fs');let s=fs.readFileSync('/root/t/playc.js','utf8');const [,,W,Q,T,A,B]=process.argv;
const c=`{const e=D.at[k];if(e&&e.now>=${A}&&e.now<=${B}&&e.objs[${T}]){const h=Buffer.from(e.objs[${T}][1],'hex');const f=[8,10,12,14,18,24,40,42,44,46,48,50,54,56,60,64,66,84,86,88,90,92,94,96,98,100];console.log(e.now,k,'O',f.map(q=>h.length>q+1?h.readInt16LE(q):'').join(' '));console.log(e.now,k,'M',f.map(q=>S.w(${T},q)).join(' '));}}`;
s=s.replace('if(D.at[k])bad=test(D.at[k],k);',c+';if(D.at[k])test(D.at[k],k);');
process.argv=['node','playc.js',W,Q,'f'];const f='/root/t/_t.js';fs.writeFileSync(f,s);require(f);
