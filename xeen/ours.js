/* Our own words, for when the player's copy of the game program (XEEN.DAT, or XEEN.EXE for the films) is not there or lacks a line. With it, every one
   of these is passed over for the game's own, found by a piece of a few words (program.js). Wording and arrangement here are ours, not the game's; only
   names (statistics, classes, people, places) are the same. The layout marks are those of screen.js, the %s and %u stand where the game's line has them.
   No other file holds a sentence for these screens: tests/xeen_words.js sees to that. */
(function(root){
'use strict';
const n3=v=>String(v).padStart(3,'0'),x=v=>'\t'+n3(v),y=v=>'\x0b'+n3(v),at=(a,b,t)=>x(a)+y(b)+t,ink=v=>'\x0c'+(v==='d'?v:String(v).padStart(2,'0')),L='\x03l',C='\x03c',R='\x03r',BIG='\x01',SMALL='\x02',
 five=[0,1,2,3,4],many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join(''),title=t=>C+at(0,0,t),
 bar=L=>y(122)+C+L.map(([a,t])=>x(a)+t).join(''),key=(k,rest)=>ink(37)+k+ink('d')+rest;
const INKED='\x0c%02u',f1=(f='%u')=>INKED+f+ink('d'),plain=f=>ink(15)+f+ink('d'),HEROES=['Knight','Paladin','Archer','Cleric','Sorcerer','Robber','Ninja','Barbarian','Druid','Ranger'];
const O={
 /* the hero's page: five rows of four */
 sheetNames:ink(0)+'\r'+L+five.map(i=>[['Might','Lore','Charm','Vigour','Pace'],['Aim','Luck','Age','Level','Armour'],['Health','Magic','Guards','Skills','Medals'],['Learnt','','Gems','Meals','State']].map((c,j)=>c[i]?at([29,80,131,196][j],18+23*i,c[i]):'').join('')).join('')+C+['Things','Glance','Swap','Close'].map((t,i)=>at(290,25+32*i,t)).join('')+L+'%s',
 sheetFigures:L+at(196,41,'%s')+at(0,2,'%s, %s %s %s')+five.map(i=>R+at(53,28+23*i,f1())+x(103)+f1()+L+x(131)+(i===0?f1('%d'):i===1?f1():plain('%u'))+x(196)+[plain('%lu'),plain('%lu'),plain('%lu'),plain('%u day%c'),f1('%s')+x(230)+'%s%s%s%s'+ink('d')][i]).join(''),
 statLine:SMALL+C+'%s\n%lu of %lu\n(%s)'+BIG,ageLine:SMALL+C+'%s\n%u, by nature %u\nDay %u of year %u'+BIG,levelLine:SMALL+C+'%s\n%u of %u\n%u blow%s each time'+BIG,healthLine:SMALL+C+'%s\n%d of %lu'+BIG,pairLine:C+'%s\n%lu of %lu'+BIG,
 guardLine:SMALL+C+'%s'+L+['Fire','Cold','Lightning','Poison','Energy','Magic'].map(t=>'\n'+x(20)+t+x(100)+'%u').join('')+BIG,learntLine:SMALL+C+'%s'+L+'\n'+x(10)+'So far'+x(70)+'%lu\n'+x(10)+'To go'+x(70)+'%s'+BIG,
 purseLine:SMALL+C+'%s\nWith you: %lu\nBanked: %lu'+BIG+L,foodLine:SMALL+C+'%s\n%u in all\nLasts %u day%s'+BIG+L,
 awards:'\r'+BIG+ink('d')+title('%s the %s: honours')+L+SMALL+'\n%s'.repeat(9)+BIG,
 notesBar:'\r'+C+y(21)+[[17,'Things'],[85,'Errands'],[153,'Notes'],[221,'Up'],[255,'Down'],[289,'Close']].map(([a,t])=>x(a)+t).join(''),
 questThings:'\r'+BIG+ink('d')+title('Carried for others')+L+SMALL+('\n'+ink(4)+' - '+ink('d')+'%s').repeat(9),noQuestThings:'\r'+BIG+ink('d')+title('Carried for others')+L+SMALL+'\n\n'+C+'Nothing yet',
 errands:'\r'+BIG+ink('d')+title('Errands')+L+SMALL+'\n%s\n\n%s\n\n%s',noErrands:title('\n\nNothing to do yet'),notes:'\r'+BIG+ink('d')+title('Things to remember')+L+SMALL+('\n%s'+L).repeat(9),noNotes:C+'Nothing yet',
 glanceRow:y(0).slice(0,1)+'%3d'+x(7)+'%u.'+x(27)+'%s'+x(110)+'%c%c%c'+R+x(160)+f1()+L+x(170)+f1('%d')+x(208)+f1()+x(247)+f1()+x(270)+INKED+'%c%c%c%c'+ink('d'),
 glance:'\r'+C+'The party at a glance'+y(12)+L+[[7,'No'],[27,'Who'],[110,'Is'],[144,'Lv'],[176,'HP'],[212,'SP'],[242,'AC'],[270,'Now']].map(([a,t])=>x(a)+t).join('')+'%s'.repeat(8)+C+[['Gold','%lu'],['Gems','%lu'],['Meals for','%u day%s']].map(([t],i)=>at(64+80*i,110,t)).join('')+y(119)+ink(15)+x(64)+'%lu'+x(144)+'%lu'+x(224)+'%u day%s'+ink('d'),
 swapWhom:at(10,5,'Change places with...'),
 /* belongings */
 thingsBarOne:'\r'+SMALL+C+y(21)+[[17,'Arms'],[51,'Mail'],[85,'Rings'],[119,'Other'],[153,'%s'],[289,'Close']].map(([a,t])=>x(a)+t).join(''),thingsBar:'\r'+SMALL+C+y(21)+[[17,'Arms'],[51,'Mail'],[85,'Rings'],[119,'Other'],[153,'%s'],[187,'%s'],[221,'%s'],[255,'%s'],[289,'Close']].map(([a,t])=>x(a)+t).join(''),
 notSold:C+'\n'+x(0)+'Not in this shop.',nothing:C+'\n'+x(0)+'Nothing here.',thingWith:R+x(24)+INKED+'%d:'+L+x(30)+'%s'+R+x(0)+'%lu'+ink('d')+'\n',thing:R+x(24)+INKED+'%d:'+L+x(30)+'%s'+ink('d')+'\n',
 thingsOf:BIG+ink('d')+'\r%s'+at(0,0,'%s: %s the %s%s')+y(11)+SMALL+'%s'.repeat(9)+BIG+ink('d'),thingsToBuy:BIG+ink('d')+'\r'+L+at(0,0,'To buy: %s%s')+R+x(0)+'%lu gold'+L+y(11)+SMALL+'%s'.repeat(9)+BIG+ink('d'),thingsPriced:BIG+ink('d')+'\r'+L+at(0,0,'%s: %s')+R+x(0)+'%s'+L+y(11)+SMALL+'%s'.repeat(9)+BIG+ink('d'),
 whichThing:at(10,5,'%s: which one?'),curseHolds:C+'A curse holds it fast!',curseKeeps:C+'Its curse will not let go of you!',keepThat:C+'Better keep that one.',bagFull:at(0,10,C+'%s can carry no more of those.'),throwAway:at(0,0,L+'Throw %s'+ink('d')+' away for good?'),
 cannotAct:'%s can do nothing now.',noPower:y(5)+C+'%s'+ink('d')+' does nothing of itself.',notForYou:at(0,7,C+'No %s can use the %s.'),allWorn:C+y(7)+'There is no room for another %s!',firstTakeOff:C+y(7)+'First take off the %sand then put on the %s',shopFull:y(5)+C+ink('d')+'%s can carry no more of those.',
 buyThis:L+at(0,0,ink('d')+'%s'+ink('d')+' costs %lu gold. Take it?'),notWanted:y(5)+C+ink('d')+'Nobody here wants %s'+ink('d')+'.',sellThis:L+at(0,0,ink('d')+'%s'+ink('d')+' fetches %lu gold. Let it go?'),notBroken:ink('d')+'There is nothing to mend.',agreed:L+at(0,0,'%s: %s'+ink('d')+', %lu gold. Agreed?'),
 looked:ink('d')+title('A closer look')+L+'\n\n'+y(12)+'%s'+ink('d')+'\n\n%s',whatItDoes:['For','Aim','Harm','Harm by element','Guards against','Armour','Adds to','Power'].map(t=>t+x(110)+'%s').join('\n'),
 whoWill:at(0,0,C+'%s\n\nWho is to\n%s?\n')+at(0,55,'F1 to F%d'),
 /* about the game, the control panel */
 about:'\r'+C+at(0,1,ink(37)+'%s of Xeen'+ink('d')+'\n\nIt is '+ink(37)+'%ssday'+ink('d')+'\n\n'+x(32)+'Hour'+x(72)+'Day'+x(112)+'Year\n'+x(32)+ink(37)+'%d:%02d%c'+x(72)+'%u'+x(112)+'%u'+ink('d')+'%s'),
 panel:BIG+ink(0)+title('How it plays')+R+[[45,22,'Noises'],[124,22,'Keep'],[45,41,'Songs'],[124,41,'Keep'],[45,60,'Open'],[124,60,'Leave'],[84,99,'Lost?'],[45,79,'Words'],[124,79,'Voices']].map(([a,b,t])=>at(a,b,t)).join('')+'%s'+at(0,115,SMALL+'This game: %s'+BIG),
 panelKeys:C+[[62,22,'%s'],[141,22,'it'],[62,41,'%s'],[141,41,'as'],[62,60,'one'],[141,60,'it'],[62,79,'%s'],[141,79,'%s'],[102,98,'Call']].map(([a,b,t])=>at(a,b,t)).join('')+ink('d'),
 noSaveNow:'Not while you fight.',noLoadNow:'Not while you fight.',leaveGame:'Leave this game?',callWizard:'Call the wizard to your aid?',kept:'\r'+C+y(10)+'%s is safely kept.\n\nAny key goes on.',notKept:C+y(10)+'This browser would not keep the save.',
 /* the inn */
 book:'\r'+L+SMALL+ink(0)+[[35,1],[136,1],[35,44],[136,44]].map(([a,b])=>many(4,i=>at(a,b+8*i,'%s'))).join(''),bookBar:SMALL+C+y(106)+x(13)+'Up'+x(48)+'Down'+x(83)+key('D','rop')+x(118)+key('R','est')+x(153)+key('C','all')+x(188)+'e'+key('x','it')+BIG,
 whichHero:L+at(10,5,'%s: which of them?'),sixAtMost:y(7)+'Six is as many as can go!',sendAway:'Send %s the %s away for good?',innFull:'There is no bed left here.',somebodyGoes:'Somebody has to go along.',
 makeNames:ink(4)+L+['Folk'+x(55)+'%s','Sex'+x(55)+'%s','Calling'].map((t,i)=>at(22,148+10*i,t)).join('')+R+many(7,i=>at(215,31+24*i,'%d'))+L+HEROES.map((t,i)=>at(242,20+11*i,'\x0c%2d'+t)).join('')+ink(4)+C+at(265,142,'Can do')+L+at(223,155,'%s')+at(223,170,'%s')+'%s',
 makeKeys:ink(4)+C+SMALL+[['R','oll'],['C','all'],['ESC','']].map(([k,t],i)=>at(144,119+30*i,ink(37)+k+ink(4)+t)).join('')+L+BIG+[['M','i'],['I','n'],['P','e'],['E','n'],['S','p'],['A','c'],['L','u']].map(([k,t],i)=>at(195,[21,45,69,93,116,140,164][i],ink(37)+k+ink(4)+t)).join('')+'%s',
 callingFirst:y(6)+C+'Choose a calling first.'+L,heroName:C+'What is this hero called?\n\n',changeWith:'%s changes with...',
 /* magic */
 noMagic:'This one has no magic.',noSpells:'Not one spell known so far.',allSpells:'Nothing left here\n'+x(10)+'to learn.',spellsOf:'\r%s'+title('What %s can cast').replace(y(0),y(2)),rowNumbers:SMALL+L+y(15)+x(1)+[1,2,3,4,5,6,7,8,9,0].join('\n')+BIG,spellRow:L+'%s'+R+x(0)+'%u, %u',spellPrice:L+'%s'+R+x(0)+'%u',
 spellPage:L+many(10,i=>at(i?10:11,15+9*i,'\x0c%2u%s'+ink('d')+L))+at(4,110,'%s: %lu'+BIG),aboutSpell:C+ink(9)+'%s'+ink('d')+L+'\n\n%s'+C+at(0,100,'Any key goes on'),learnThis:L+at(0,0,ink('d')+'%s  Learn '+ink(9)+'%s'+ink('d')+' for %u gold?'),
 cast:'\r'+SMALL+bar([[13,key('C','ast')],[40,key('N','ext')],[67,'ESC']])+BIG+title('Magic by\n\n%s')+L+'\n\nIn mind'+C+'\n\n'+ink(9)+'%s'+ink('d')+SMALL+L+'\n'+y(82)+'Takes'+R+x(0)+'%u, %u'+L+'\nHas'+R+x(0)+'%u'+BIG,
 notHere:C+y(7)+'%s is of no use here.',tooLittle:C+y(10)+'Too few %s for %s',forWhom:C+y(9)+'For whom?',whichKind:'\r'+C+BIG+'Of what kind?'+SMALL+y(34)+[['Fire',14],['Bolt',44],['Cold',74],['Acid',104]].map(([t,a])=>x(a)+t).join('')+BIG,
 beacon:'\r'+title(BIG+'The beacon\n\nstands in\n\n%s')+L+'\n%d across'+R+x(0)+'%d up'+C+SMALL+y(122)+x(21)+ink(15)+'S'+ink('d')+'et'+x(60)+ink(15)+'R'+ink('d')+'eturn'+BIG,howFar:C+'How far %s?\n1 to 9\n',portal:C+'A door to'+L+'\n'+many(5,i=>'\n'+x(10)+(i+1)+': %s')+C+'\n\nWhich one, 1 to 5?\n\n',
 foes:'Who'+C+x(100)+'Health'+x(140)+'Armour'+x(180)+'Blows'+R+x(0)+'Power%s%s%s',foe:L+'\n%s'+C+x(100)+'%s'+x(140)+'%u'+x(180)+'%u'+R+x(0)+'%s',mapNames:title('%s')+L+at(0,139,'%d across')+R+x(0)+'%d up'+C+x(0)+'%s',
 /* the title and its menus */
 places:ink('d')+BIG+C+at(0,2,'%s a game')+SMALL+L+many(10,i=>at(1,15+9*i,String((i+1)%10))+x(10)+'\x0c%2u%s%s'+ink('d'))+at(4,110,'%s'+BIG),gameName:C+'What shall it be called?'+L+'\n\n',writeOver:'Write over %s?',howHard:at(0,0,C+'How hard shall it be?'),noneKept:ink('d')+'Nothing is kept here yet.',options:'\r'+BIG+C+ink('d')+'What next?\n\n%s of Xeen',optionsWorld:'\r'+BIG+C+ink('d')+'What next?\n\nWorld of Xeen',
 /* the town */
 bank:'\r'+title('The bank')+['It keeps','You carry'].map((t,i)=>C+at(0,24+46*i,t)+L+'\nGold'+R+x(0)+'%s'+L+'\nGems'+R+x(0)+'%s').join('')+SMALL+bar([[13,'Give'],[40,'Take'],[67,'ESC']])+BIG,shop:BIG+'\r'+title('The smith and')+at(39,27,'%s')+L+at(11,55,'Browse')+at(0,90,'Gold')+R+x(0)+'%s'+SMALL+bar([[40,'ESC']])+BIG,
 guild:'\r'+ink(0)+title('The guild%s')+L+at(0,90,'Gold')+R+x(0)+'%s'+SMALL+bar([[40,'ESC']])+BIG,guildMember:C+at(39,27,'%s')+L+at(12,55,'Buy a spell')+at(12,64,'Study one'),membersOnly:'\n\nMembers only.',
 tavern:'\r'+title('The tavern and')+at(39,27,'%s%s')+L+at(0,90,'Gold')+R+x(0)+'%s'+SMALL+bar([[21,'Sign in'],[60,'ESC']])+BIG,tavernList:L+['Drink','Food','Tip','Rumours'].map((t,i)=>at(17,46+9*i,t)).join(''),
 temple:'\r'+title('The temple and')+at(39,27,'%s')+[['Heal','%lu'],['Donate','%lu'],['Uncurse','%s']].map(([t,f],i)=>L+at(0,46+9*i,t)+R+x(0)+f).join('')+L+at(0,90,'Gold')+R+x(0)+'%s'+SMALL+bar([[40,'ESC']])+BIG,
 nothingToLearn:'%s knows it all already!',notYet:'%s: %lu more to learn before level %u.',readyFor:'%s may rise to level %d.'+L+'\n'+y(81)+'Fee'+R+x(0)+'%lu',training:'\r'+C+'The grounds\n\n%s'+L+at(0,90,'Gold')+R+x(0)+'%s'+SMALL+bar([[21,'Train'],[60,'ESC']])+BIG,
 moveMoney:title('%s')+L+'\n\nGold'+R+x(0)+'%s'+L+'\nGems'+R+x(0)+'%s'+SMALL+C+y(96)+x(13)+'Gold'+x(40)+'Gems'+x(67)+'ESC'+BIG,moneyLeft:title('%s')+L+'\n\n\x04077Gold'+R+x(0)+'%s'+L+'\n\x04077Gems'+R+x(0)+'%s'+L+at(0,51,'\x04077\n\x04077'),noneThere:C+y(12)+'There is no %s in the %s!'+L,howMuch:C+at(0,51,'How much?')+L+'\n',
 tooPoor:C+y(12)+'Too little %s in the %s!'+L,goesDown:'\n\nThat goes down well!\n\nAny key',plentyOfFood:y(7)+'You can carry no more food!',drinkFirst:'\n\nBuy a drink first!\n\nAny key',tooDrunk:'\n\nYou would not remember it!\n\nAny key',
 /* fights, locks, rest */
 fight:'\r'+ink(0)+title(SMALL+'Against you%s%s%s'+BIG),onF:'\r'+ink('d')+title('With the F key\n\n%s')+L+'\n\ndoes this:'+R+'\n'+x(0)+'%s'+SMALL+C+y(122)+x(21)+ink(37)+'N'+ink(4)+'ext'+x(60)+'Close'+BIG,spoils:C+'You find\n\n'+R+x(0)+'%lu gold\n%lu gems',takes:at(0,60,C+'%s takes: %s'),bagsFull:y(7)+ink(12)+'Nobody can carry more!'+ink('d')+'\nAny key',
 whoLeaves:L+at(10,5,'Who should leave?'),lastHero:C+'Someone has to stay in the party.',nothingThere:C+y(10)+'There is nothing.',tired:y(12)+'Everyone is tired out.',lockHolds:C+y(10)+'%s cannot open it.\nPress any key.',lockGives:C+y(10)+'%s has it open.\nPress any key.',
 noRestHere:'You would not wake up again here!',restRisk:'Somebody may not live through the night. Sleep all the same?',slept:at(0,0,'Eight hours of sleep.\n%s\n%d food eaten.'),noFood:ink(7)+'There is nothing to eat!'+ink('d'),wholeAgain:'Everyone is whole again.',
 /* the Warzone */
 warMaster:'The master\n'+x(125)+'of the Warzone',warEnough:'You have beaten everything I have. Find another sport!',warLevel:'How strong shall they be, 1 to 10?\n',warCount:'And how many, 1 to 20?\n',
 /* the films */
 darkScore:'\n'+C+'Well done!\n\nThe measure of all you did on the Darkside:\n\n%010lu\n'+L+'\nWrite it down.',worldScore:'\n'+C+'Well done!\n\nThe measure of all you did on Xeen:\n\n%010lu\n'+L+'\nWrite it down.',cloudsScore:ink(23)+L+at(0,0,'This is the score of your journey. Write it down!')+ink(33)+C+at(0,70,'Any key goes on'),
 carryOn:'\nAdventurers,\n\nthis game is kept. More waits to be done before the two halves are whole again.\n\nOpen it once more and go on.',callOut:'So word went to everyone on Xeen.',manyCame:'\nMany came to see it done.',pharaoh:y(26)+'The Dragon Pharaoh led the ceremony.',queen:y(26)+'Queen Kalindra brought the Cube of Power.',prince:y(26)+'Prince Roland brought the Xeen Sceptre.',cubeDown:y(26)+'The Cube was set in its place...',sceptreDown:y(26)+'and the Sceptre upon it.',madeOne:'\nAnd Xeen was whole again.',begin:'\n'.repeat(7)+'Well done!\n\nThe ceremony may start!',
 cast5:ink(0)+C+at(150,179,'Crodo')+at(40,82,'King Burlock')+at(247,82,'Lord Xeen')+at(40,190,'Peasants')+at(258,190,'His pet')};
if(typeof module!=='undefined'&&module.exports)module.exports=O;else root.XeenOurs=O;
})(typeof self!=='undefined'?self:this);
