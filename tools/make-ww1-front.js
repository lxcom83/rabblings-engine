/* Makes data/ww1-front.json: a simplified Western Front, the line at each of a few dates, as [latitude, longitude] points
   from the North Sea to the Swiss border, and notable aerodromes by period. Our own simplification, written from
   published histories and maps (docs/WW1-ROSTER.md lists the sources): a few dozen points a line, good to a few
   kilometres, enough to say which side of the wire a place was on in a given month. Not a survey.
     node tools/make-ww1-front.js      (writes the file; the same every time)
   The lines are built from stretches that changed at different times, so a stretch that did not move is written once. */
const fs=require('fs'),path=require('path');
/* ---------- the stretches, north to south ---------- */
const S={
 /* Flanders: the coast at Nieuport, the Yser, the Ypres salient, down to Armentières */
 flanders15:[[51.14,2.74],[51.03,2.86],[50.93,2.86],[50.89,2.92],[50.85,2.95],[50.81,2.90],[50.76,2.90],[50.70,2.92]],
 flanders17a:[[51.14,2.74],[51.03,2.86],[50.93,2.86],[50.89,2.92],[50.85,2.96],[50.81,2.95],[50.77,2.95],[50.71,2.94]],   /* after Messines, June 1917 */
 flanders17b:[[51.14,2.74],[51.03,2.86],[50.95,2.90],[50.93,2.96],[50.905,3.01],[50.88,3.02],[50.85,3.00],[50.82,2.97],[50.77,2.95],[50.71,2.94]],   /* after Passchendaele */
 /* the Lys salient of April 1918: Kemmel, Bailleul and Merville lost, Ypres held close, Hazebrouck held */
 lys18:[[51.14,2.74],[51.03,2.86],[50.92,2.86],[50.86,2.93],[50.83,2.88],[50.78,2.80],[50.75,2.70],[50.71,2.62],[50.66,2.58],[50.60,2.60],[50.55,2.70],[50.53,2.76]],
 /* Artois: Armentières to Arras, by La Bassée, Loos, Lens and Vimy */
 artois15:[[50.70,2.92],[50.62,2.86],[50.56,2.79],[50.53,2.76],[50.46,2.79],[50.40,2.78],[50.33,2.79],[50.29,2.82]],
 artois17:[[50.71,2.94],[50.62,2.86],[50.56,2.79],[50.53,2.76],[50.45,2.82],[50.38,2.86],[50.31,2.90],[50.27,2.90],[50.22,2.88]],   /* Vimy taken, Monchy-le-Preux, April-May 1917 */
 artois18:[[50.53,2.76],[50.46,2.80],[50.38,2.86],[50.31,2.88],[50.29,2.84]],
 /* the Somme country: Arras to the Oise, by Gommecourt, Thiepval, Fricourt, the river at Frise, Roye and Lassigny */
 somme15:[[50.29,2.82],[50.22,2.70],[50.15,2.65],[50.10,2.65],[50.05,2.69],[49.99,2.72],[49.97,2.80],[49.93,2.83],[49.85,2.77],[49.72,2.71],[49.60,2.84],[49.52,2.93],[49.46,3.02]],
 /* after the Somme battles, November 1916: the line pushed east past Le Sars, Gueudecourt, Sailly-Saillisel, to Péronne's edge */
 somme16:[[50.29,2.82],[50.22,2.70],[50.15,2.65],[50.10,2.66],[50.08,2.72],[50.07,2.79],[50.06,2.85],[50.02,2.91],[49.97,2.91],[49.92,2.91],[49.88,2.86],[49.82,2.78],[49.72,2.71],[49.60,2.84],[49.52,2.93],[49.46,3.02]],
 /* the Hindenburg Line (Siegfriedstellung) after the withdrawal of February-March 1917: Arras's edge, Bullecourt,
    Havrincourt, Saint-Quentin, La Fère, to the Aisne at Laffaux */
 hind17:[[50.26,2.83],[50.22,2.87],[50.19,2.92],[50.14,3.02],[50.10,3.10],[50.05,3.14],[50.00,3.15],[49.95,3.20],[49.86,3.25],[49.76,3.35],[49.66,3.38],[49.58,3.33],[49.52,3.33],[49.46,3.43]],
 hind17b:[[50.22,2.88],[50.19,2.92],[50.14,3.02],[50.10,3.10],[50.05,3.14],[50.00,3.15],[49.95,3.20],[49.86,3.25],[49.76,3.35],[49.66,3.38],[49.58,3.33],[49.52,3.33],[49.46,3.43]],
 /* the Michael salient of March-April 1918: Albert and Montdidier lost, Amiens and Villers-Bretonneux held */
 michael18:[[50.29,2.84],[50.22,2.77],[50.15,2.70],[50.10,2.62],[50.00,2.63],[49.94,2.58],[49.87,2.53],[49.80,2.48],[49.72,2.50],[49.64,2.56],[49.58,2.72],[49.52,2.93],[49.50,3.00]],
 michael18b:[[50.29,2.84],[50.22,2.77],[50.15,2.70],[50.10,2.62],[50.00,2.63],[49.94,2.58],[49.87,2.53],[49.80,2.48],[49.72,2.50],[49.64,2.56],[49.55,2.78],[49.50,2.92],[49.46,3.02]],   /* with the Matz, June 1918 */
 /* the Aisne: Soissons to Craonne */
 aisne15:[[49.46,3.02],[49.40,3.30],[49.42,3.55],[49.44,3.79]],
 aisne17:[[49.46,3.43],[49.43,3.55],[49.44,3.79]],
 aisne17b:[[49.46,3.43],[49.50,3.48],[49.47,3.70],[49.44,3.79]],   /* after La Malmaison, October 1917: north of the Ailette */
 aisne18a:[[49.50,3.00],[49.50,3.30],[49.50,3.48],[49.47,3.70],[49.44,3.79]],
 /* the Marne salient at its height, July 1918: Soissons, Château-Thierry on the Marne, Reims held */
 marne18:[[49.46,3.02],[49.38,3.12],[49.25,3.12],[49.12,3.25],[49.04,3.40],[49.06,3.60],[49.10,3.80],[49.18,3.88],[49.22,4.00],[49.27,4.10]],
 /* on the Aisne and the Vesle after the Second Marne, September 1918 */
 vesle18:[[49.66,3.38],[49.55,3.32],[49.45,3.35],[49.38,3.55],[49.32,3.70],[49.30,3.90],[49.27,4.10]],
 hind18:[[50.22,2.88],[50.19,2.92],[50.14,3.02],[50.10,3.10],[50.05,3.14],[50.00,3.15],[49.95,3.20],[49.86,3.25],[49.76,3.35],[49.66,3.38]],
 /* Champagne and the Argonne: Craonne, Reims, Perthes, to the Meuse above Verdun */
 champagne:[[49.44,3.79],[49.40,3.92],[49.30,4.06],[49.23,4.30],[49.18,4.60],[49.20,4.89],[49.24,5.03],[49.29,5.22]],
 champagne18:[[49.27,4.10],[49.23,4.30],[49.18,4.60],[49.20,4.89],[49.24,5.03],[49.29,5.22]],
 /* Verdun: before February 1916, at the German high tide (Douaumont, Fleury), and after the French autumn battles */
 verdun15:[[49.29,5.22],[49.29,5.29],[49.25,5.42],[49.15,5.52],[49.07,5.59]],
 verdun16:[[49.29,5.22],[49.23,5.28],[49.21,5.38],[49.20,5.44],[49.17,5.47],[49.07,5.59]],
 verdun17:[[49.29,5.22],[49.25,5.30],[49.22,5.40],[49.20,5.47],[49.07,5.59]],
 /* the Saint-Mihiel salient, Lorraine and the Vosges, to the Swiss border */
 lorraine:[[49.07,5.59],[48.96,5.52],[48.89,5.55],[48.86,5.65],[48.90,5.85],[48.93,6.03],[48.89,6.22],[48.75,6.45],[48.62,6.70],[48.50,6.90],[48.30,7.08],[48.10,7.10],[47.86,7.17],[47.70,7.13],[47.62,7.20],[47.50,7.13]],
 lorraine18:[[49.29,5.22],[49.20,5.47],[49.12,5.55],[49.08,5.62],[48.96,5.89],[48.97,6.03],[48.93,6.05],[48.89,6.22],[48.75,6.45],[48.62,6.70],[48.50,6.90],[48.30,7.08],[48.10,7.10],[47.86,7.17],[47.70,7.13],[47.62,7.20],[47.50,7.13]],   /* the salient taken, September 1918 */
 /* the Armistice line, 11 November 1918: the Dutch border near Ghent, Ath, Mons, the Belgian Ardennes' edge, Sedan, the Meuse, then the old line east of Pont-à-Mousson */
 armistice:[[51.25,3.85],[51.06,3.80],[50.90,3.85],[50.77,3.88],[50.63,3.80],[50.45,3.97],[50.30,4.05],[50.10,4.10],[49.92,4.40],[49.78,4.72],[49.70,4.94],[49.50,5.15],[49.30,5.45],[49.12,5.60],[48.97,5.95],[48.94,6.06],[48.89,6.22],[48.75,6.45],[48.62,6.70],[48.50,6.90],[48.30,7.08],[48.10,7.10],[47.86,7.17],[47.70,7.13],[47.62,7.20],[47.50,7.13]]};
/* joined end to end, a point shared by two stretches written once */
const join=(...k)=>{const o=[];for(const n of k)for(const p of S[n]){const l=o[o.length-1];if(!l||l[0]!==p[0]||l[1]!==p[1])o.push(p);}return o;};
const lines=[
 {from:'1914-11',id:'stable-1915',name:'The line of 1915',about:'Dug in after the First and Second Battles of Ypres; little moved for a year and more.',points:join('flanders15','artois15','somme15','aisne15','champagne','verdun15','lorraine')},
 {from:'1916-03',id:'verdun-1916',name:'Verdun, 1916',about:'The German attack at Verdun from 21 February 1916 pushed the French back to Douaumont and Fleury.',points:join('flanders15','artois15','somme15','aisne15','champagne','verdun16','lorraine')},
 {from:'1916-11',id:'after-somme',name:'After the Somme',about:'The Somme battles, July to November 1916, gained a strip some ten kilometres deep from Thiepval to Péronne; at Verdun the French took back Douaumont.',points:join('flanders15','artois15','somme16','aisne15','champagne','verdun17','lorraine')},
 {from:'1917-03',id:'hindenburg-line',name:'The Hindenburg Line',about:'In February and March 1917 the Germans fell back as much as forty kilometres to the Hindenburg Line, giving up Bapaume, Péronne and Noyon.',points:join('flanders15','artois15','hind17','aisne17','champagne','verdun17','lorraine')},
 {from:'1917-06',id:'arras-messines',name:'After Arras and Messines',about:'Vimy Ridge and Monchy taken at Arras in April and May 1917; the Messines ridge in June.',points:join('flanders17a','artois17','hind17b','aisne17','champagne','verdun17','lorraine')},
 {from:'1917-11',id:'passchendaele',name:'Passchendaele',about:'The Third Battle of Ypres, July to November 1917, carried the salient out to Passchendaele; the French took the Chemin des Dames at La Malmaison.',points:join('flanders17b','artois17','hind17b','aisne17b','champagne','verdun17','lorraine')},
 {from:'1918-04',id:'michael-lys',name:'After Michael and the Lys',about:'The German spring offensive from 21 March 1918 drove sixty kilometres towards Amiens, and in April across the Lys past Armentières to Kemmel.',points:join('lys18','artois18','michael18','aisne18a','champagne','verdun17','lorraine')},
 {from:'1918-06',id:'spring-peak',name:'The spring offensive at its height',about:'By June and July 1918 the Germans were back on the Marne at Château-Thierry, some sixty kilometres from Paris.',points:join('lys18','artois18','michael18b','marne18','champagne18','verdun17','lorraine')},
 {from:'1918-09',id:'hundred-days',name:'The Hundred Days',about:'From Amiens on 8 August 1918 the Allies pushed the Germans back to the Hindenburg Line; the Americans took the Saint-Mihiel salient in September.',points:join('flanders17a','artois17','hind18','vesle18','champagne18','lorraine18')},
 {from:'1918-11',id:'armistice',name:'The Armistice line',about:'Where the armies stood at eleven o\'clock on 11 November 1918: near Ghent, at Mons, Sedan and along the Meuse.',points:S.armistice}];
/* aerodromes: a few notable ones, by period, approximate places (to a kilometre or two) */
const aerodromes=[
 {id:'bailleul',name:'Bailleul',side:'blue',nation:'GB',at:[50.73,2.73],from:'1915-01',to:'1918-03',about:'RFC; lost in the Lys offensive'},
 {id:'abeele',name:'Abeele',side:'blue',nation:'GB',at:[50.81,2.68],from:'1915-06',to:'1918-03'},
 {id:'marieux',name:'Marieux',side:'blue',nation:'GB',at:[50.10,2.43],from:'1916-01',to:'1918-03'},
 {id:'bertangles',name:'Bertangles',side:'blue',nation:'GB',at:[49.97,2.30],from:'1916-03',to:'1918-11',about:'RFC and the Australian Flying Corps'},
 {id:'vert-galand',name:'Vert Galand',side:'blue',nation:'GB',at:[50.13,2.35],from:'1916-03',to:'1918-11'},
 {id:'izel',name:'Izel-lès-Hameau (Filescamp)',side:'blue',nation:'GB',at:[50.31,2.53],from:'1917-01',to:'1918-11'},
 {id:'estree-blanche',name:'Estrée-Blanche',side:'blue',nation:'GB',at:[50.59,2.32],from:'1917-03',to:'1918-11'},
 {id:'cachy',name:'Cachy',side:'blue',nation:'FR',at:[49.86,2.46],from:'1916-06',to:'1916-12',about:'the Cigognes over the Somme'},
 {id:'behonne',name:'Behonne (Bar-le-Duc)',side:'blue',nation:'FR',at:[48.80,5.17],from:'1916-02',to:'1916-12',about:'French fighters over Verdun'},
 {id:'les-moeres',name:'Les Moëres',side:'blue',nation:'BE',at:[51.03,2.62],from:'1917-01',to:'1918-11'},
 {id:'toul',name:'Toul (Gengoult)',side:'blue',nation:'US',at:[48.69,5.89],from:'1918-04',to:'1918-06',about:'the first American fighter squadrons'},
 {id:'rembercourt',name:'Rembercourt',side:'blue',nation:'US',at:[48.94,5.13],from:'1918-09',to:'1918-11'},
 {id:'douai',name:'Douai',side:'red',nation:'DE',at:[50.37,3.08],from:'1915-05',to:'1917-12',about:'Immelmann and Boelcke flew Eindeckers from here'},
 {id:'lagnicourt',name:'Lagnicourt',side:'red',nation:'DE',at:[50.15,2.97],from:'1916-10',to:'1917-02',about:'Jasta 2 over the Somme'},
 {id:'roucourt',name:'Roucourt',side:'red',nation:'DE',at:[50.33,3.13],from:'1917-02',to:'1917-06',about:'Jasta 11 in Bloody April'},
 {id:'marke',name:'Marke (Courtrai)',side:'red',nation:'DE',at:[50.80,3.23],from:'1917-07',to:'1918-02',about:'Jagdgeschwader I over Ypres'},
 {id:'avesnes-le-sec',name:'Avesnes-le-Sec',side:'red',nation:'DE',at:[50.25,3.37],from:'1917-11',to:'1918-03'},
 {id:'lechelle',name:'Léchelle',side:'red',nation:'DE',at:[50.05,2.98],from:'1918-03',to:'1918-04'},
 {id:'cappy',name:'Cappy',side:'red',nation:'DE',at:[49.93,2.75],from:'1918-04',to:'1918-05',about:'JG I in the Michael salient'},
 {id:'beugneux',name:'Beugneux',side:'red',nation:'DE',at:[49.24,3.52],from:'1918-06',to:'1918-07',about:'JG I over the Marne'},
 {id:'metz-frescaty',name:'Metz-Frescaty',side:'red',nation:'DE',at:[49.07,6.13],from:'1914-08',to:'1918-11'}];
const out={format:'rabblings-front/1',id:'ww1-western-front',name:'The Western Front, simplified',
  about:'Our own simplified line, [latitude, longitude] from the North Sea to Switzerland; each line holds from its month until the next. The Allies (blue) are to the west of it, Germany (red) to the east. Made by tools/make-ww1-front.js.',
  sides:{west:'blue',east:'red'},lines,aerodromes};
const p=path.join(__dirname,'..','data','ww1-front.json');
const txt='{\n'+Object.entries(out).map(([k,v])=>' '+JSON.stringify(k)+': '+(Array.isArray(v)?'[\n'+v.map(x=>'  '+JSON.stringify(x)).join(',\n')+'\n ]':JSON.stringify(v))).join(',\n')+'\n}\n';
fs.writeFileSync(p,txt);console.log('wrote '+p+': '+lines.length+' lines, '+aerodromes.length+' aerodromes');
