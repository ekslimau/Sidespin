import fs from 'fs'; import assert from 'assert';
const D = new URL('../src/', import.meta.url);
globalThis.location={hostname:'music.youtube.com'}; globalThis.window=globalThis; globalThis.addEventListener=()=>{}; globalThis.document={addEventListener(){},adoptedStyleSheets:[]}; globalThis.CSSStyleSheet=class{replaceSync(){}}; 
for(const f of ['autoplay.js','comments.js']) (0,eval)(fs.readFileSync(new URL(f, D), 'utf8'));
const now=1e12; const s=(song,mix=0,both=false)=>({song,mix,both});
// liked artist first, disliked last
let o=__ytrRank([s('a|x'),s('b|hate'),s('c|y'),s('d|love')],{artists:{love:[3,now],hate:[-2,now]}},now); assert.equal(o[0],3); assert.equal(o.at(-1),1);
// every index once; same artist never within 3 when avoidable; a guest at every fifth place
const L=[...Array(24)].map((_,i)=>s(`t${i}|art${i%6}`)).concat([...Array(12)].map((_,i)=>s(`g${i}|new${i}`,1)));
o=__ytrRank(L,{artists:Object.fromEntries([...Array(6)].map((_,i)=>['art'+i,[1,now]]))},now); assert.equal(new Set(o).size,36);
for(let i=0;i<20;i++){const a=L[o[i]].song.split('|')[1]; for(let k=1;k<=3&&i-k>=0;k++) assert.notEqual(a,L[o[i-k]].song.split('|')[1]); assert.equal(L[o[i]].mix,i%5===4?1:0)}
// likes fade
o=__ytrRank([s('a|x'),s('b|old')],{artists:{old:[1,now-400*864e5],x:[.1,now]}},now); assert.equal(o[0],0);
assert.deepEqual(__ytrRank([],{},now),[]);
const m=__ytrMoments([{by:'a',text:'1:12 this part!'},{by:'b',text:'woke at 3:15 am today'},{by:'c',text:'0:10 A 1:20 B 2:30 C'},{by:'d',text:'1:14 too near'},{by:'e',text:'the drop at 02:05 wow'},{by:'f',text:'9:59 past the end'},{by:'g',text:'0:33'},{by:'h',text:'ratio 12:345 and 1:2:3:4'},{by:'i',text:'1:00:05 long'}],200);
assert.deepEqual(m.map(x=>[x.at,x.text]),[[72,'this part!'],[125,'the drop at 02:05 wow']]); console.log('unit ok');
