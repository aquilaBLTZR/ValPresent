// vPresenter Pro 1.3: undo and redo for every kind of change. Run against a running TEST copy only (it changes the open project):
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-undo.mjs
import { connect, isMain, sleep } from './bt.mjs';
const m = await connect(isMain, +process.env.PORT || 9371), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(await(${s})??null))()`)); let bad = 0;
await ev(`vpPlaylistManager.close();S.proLive=false;vpInp.mode(true)`);await ev(`S.resolution=cleanRes({});S.outStretch=false;outputSettingsChanged();S.frame.tf=null;S.songs=[];(()=>{let c=vplDefaultComp();c.layers[0].cells[0]=vpFeeds.find({kind:'color',color:'#224488',name:'Blue'});S.comp=vplClean(c)})();vplCommit();save()`);await sleep(500);await ev(`vpHistory.sync(true);`);
/* name, change, value to look at */
async function t(name,change,look,wait=60){let a=JSON.stringify(await J(look)),n0=(await J('vpHistory.state().past')).length;await ev(`(async()=>{${change}})()`);await sleep(wait);await ev('save()');let b=JSON.stringify(await J(look)),st=(await J('vpHistory.state().past'));await ev('vpHistory.undo()');await sleep(80);let c=JSON.stringify(await J(look));await ev('vpHistory.redo()');await sleep(80);let d=JSON.stringify(await J(look));let ok=a!==b&&c===a&&d===b&&st.length===n0+1;if(!ok)bad++;console.log(ok?'ok  ':'FAIL',name,ok?'':JSON.stringify({steps:st.slice(n0),a:a.slice(0,160),b:b.slice(0,160),c:c.slice(0,160),d:d.slice(0,160)}))}
const bare=async()=>{await t('clip settings',`S.comp.fx[S.comp.layers[0].id+'|'+S.comp.colIds[0]]={loop:S.comp.layers[0].cells[0],list:[],set:{op:20+(Math.random()*40|0)}};vplCommit()`,`Object.values(S.comp.fx).map(e=>e.set?.op)`);await t('layer added',`vplAddLayer()`,`S.comp.layers.length`);await t('deck added',`document.querySelector('.vpl-bar [data-deck-add],.vpl-decks button:last-child')?.click()`,`S.comp.decks.length`)};
/* the project's two songs, with real lyrics from the library */const LIB=`VPRESENTER_LIBRARY`;await ev(`if(S.songs.length<2){let l=${LIB}.filter(s=>s.lines.length>4).slice(0,2);S.songs=l.map(s=>({name:s.title,lines:[s.title,...s.lines.filter(Boolean)]}));S.song=0;restoreSongSettings(0);save();render();vpHistory.sync(true)}`);
await t('input added',`vpInp.add([vpFeeds.add({kind:'color',color:'#'+(0x100000+Math.random()*0xe00000|0).toString(16),name:'Red'})])`,`[S.inp.list.map(x=>x.name),S.feeds.src.length]`);
await t('input renamed',`S.inp.list.at(-1).name='Stage';save()`,`S.inp.list.at(-1).name`);
await t('input settings',`let x=S.inp.list.at(-1);x.cs={...(x.cs||{}),op:40};save()`,`S.inp.list.at(-1).cs?.op??100`);
await t('input group',`S.inp.list.at(-1).col='#c0392b';save()`,`S.inp.list.at(-1).col||''`);
await t('transition time',`S.inp.tb[2].ms=900+(Math.random()*900|0);save()`,`S.inp.tb[2].ms`);
await t('clip settings',`S.comp.fx[S.comp.layers[0].id+'|'+S.comp.colIds[0]]={loop:S.comp.layers[0].cells[0],list:[],set:{op:20+(Math.random()*40|0)}};vplCommit()`,`Object.values(S.comp.fx).map(e=>e.set?.op)`);
await t('effect on a clip',`vfxAdd(0,0,[...VFX.keys()][3])`,`Object.values(S.comp.fx).map(e=>e.list.map(x=>x.t))`);
await t('layer added',`vplAddLayer()`,`S.comp.layers.length`);
await t('layer opacity',`S.comp.layers[0].opacity=.2+Math.random()*.6;vplCommit()`,`S.comp.layers[0].opacity`);
await t('deck added',`document.querySelector('.vpl-bar [data-deck-add],.vpl-decks button:last-child')?.click()`,`S.comp.decks.length`);
await t('lyrics edited',`let s=song();commitLyricEntries(s,s.lines.slice(1).map(t=>({t})),0,0)`,`song().lines.length`);
await t('song name',`song().name='LAHAT NG BAGAY 2';save();render()`,`song().name`);
await t('song removed',`S.songs.splice(1,1);save();render()`,`S.songs.map(s=>s.name)`);
await t('open song removed',`S.songs.splice(0,1);S.song=0;restoreSongSettings(0);save();render()`,`S.songs.map(s=>s.name)`);
await t('lyric look',`proEnter();S.style.size=(+S.style.size||1)*(1.1+Math.random());applyStyle();proExit();save()`,`(proStyle()).size`);
await t('audio strip',`vpAudio.add('url',{name:'Radio'})`,`S.audio.l.map(x=>x.name)`);
await t('master volume',`S.audio.m.v=55;vpAudio.levels();save()`,`S.audio.m.v`);
await t('output size',`S.resolution=cleanRes({...S.resolution,w:1080,h:1080,mode:'fixed',on:true});S.outStretch=true;outputSettingsChanged()`,`!!S.outStretch`);
await ev(`window.__songs=S.songs;S.songs=[];S.song=0;save();vpHistory.sync(true)`);console.log('without songs:');await bare();await ev(`S.songs=__songs;restoreSongSettings(0);save();render();vpHistory.sync(true)`);
await t('scrolling mode',`VPK_BY['lyrics.scroll'].set(!S.scrollMode);save()`,`!!S.scrollMode`);
await t('my preset',`S.myPresets.t.push({id:'my-1',n:'Mine',v:{...S.style}});save()`,`S.myPresets.t.length`);
await t('all layers place',`S.frame.tf={x:.1,y:0,w:.5,h:.5};save()`,`S.frame.tf`);
let n0=(await J('vpHistory.state().past')).length;for(let i=0;i<8;i++){await ev(`S.audio.m.v=${20+i};save()`);await sleep(30)}let n1=(await J('vpHistory.state().past')).length;console.log(n1===n0+1?'ok   slider = one step':'FAIL slider '+(n1-n0));
n0=n1;await ev(`vpInp.cut('in-layers');vpInp.preview(S.inp.list.at(-1).id);S.live=2;render();save()`);n1=(await J('vpHistory.state().past')).length;console.log(n1===n0?'ok   live actions are no step':'FAIL live '+JSON.stringify((await J('vpHistory.state().past')).slice(n0)));
/* all the way back */let before=await J(`[S.inp.pgm,S.inp.pv]`);let k=0;while(await J('vpHistory.can()')&&k++<60)await ev('vpHistory.undo()');await sleep(200);console.log('all back:',k,await J(`[S.songs.map(s=>s.name),S.inp.list.map(x=>x.name),S.comp.layers.length,S.audio.l.length]`),'live kept',JSON.stringify(before),await J(`[S.inp.pgm,S.inp.pv]`));k=0;while(await J('vpHistory.can(1)')&&k++<60)await ev('vpHistory.redo()');console.log('all forward:',k,await J(`[S.songs.map(s=>s.name),S.inp.list.map(x=>x.name),S.comp.layers.length,S.audio.l.length]`));
console.log('ms per check',await J(`(()=>{let t=performance.now();for(let i=0;i<20;i++)vpHistory.rec();return (performance.now()-t)/20})()`));
console.log(m.logs.filter(l=>/^(error|exception)/i.test(l)).slice(0,6));console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0)
