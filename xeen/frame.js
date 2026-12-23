/* What lives on Xeen's stone frame round the view: the bat, gargoyle and heads (they stir for Danger Sense, Spot Secret Doors, Levitate and
   Clairvoyance), the corner stones that light for protection from the elements, the lamps of the party's blessings on the sword, and the compass
   letter for a party with Direction Sense. Pictures from the player's files; where and when, read by us from the CD's program (153c:0f46). Our own code. */
(function(root){
'use strict';
/* s: a screen.js surface. o: {levitate, secret, danger, left, right (0 no, 1 yes, 2 nothing to say), buff(name), busy (a fight or a talk: the corner
   stones move in), letter, tick} */
function draw(s,o){const t=o.tick|0,on=k=>!!o.buff(k);
 s.draw('global.icn',0,8,8);
 s.draw('border.icn',16+(o.levitate?t%12:0),0,82);s.draw('border.icn',28+(o.secret?t%12:0),194,91);s.draw('border.icn',40+(o.danger?t%12:0),107,9);
 const L=o.left==null?2:o.left,R=o.right==null?2:o.right;s.draw('border.icn',L===2?0:(L?0:4)+t%4,0,32);s.draw('border.icn',R===2?8:(R?12:8)+t%4,215,32);
 const c=o.busy?[8,[8,8],[219,8],[8,134],[219,134]]:[0,[2,2],[219,2],[2,134],[219,134]];
 ['fire','electricity','cold','poison'].forEach((k,i)=>s.draw('fecp.brd',c[0]+i*2+(on(k)?1:0),c[i+1][0],c[i+1][1]));
 s.draw('bless.icn',16,33,137);[['bless',0,33],['shield',4,55],['holy',8,160],['hero',12,182]].forEach(([k,f,x])=>{if(on(k))s.draw('bless.icn',f+t%4,x,137);});
 if(o.letter)s.text(0,'\x02\x0c08\x03c\x0b139\t116'+o.letter+'\x0cd\x01');}
const alive=o=>!!(o.levitate||o.secret||o.danger||o.left===0||o.left===1||['bless','shield','holy','hero'].some(k=>o.buff(k)));
root.XeenFrame={draw,alive};
})(window);
