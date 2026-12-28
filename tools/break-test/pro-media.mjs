// vPresenter Pro 1.3: vMix titles, effects on inputs, sound and recording. Run against a running TEST copy only:
//   BT_SAFE=1 PORT=9371 node tools/break-test/pro-media.mjs <folder for the recordings>
import fs from 'node:fs';
import path from 'node:path';
import { connect, isMain, sleep } from './bt.mjs';
const m = await connect(isMain, +process.env.PORT || 9371), ev = s => m.ev(s), J = async s => JSON.parse(await ev(`(async()=>JSON.stringify(await(${s})??null))()`)), dir = path.resolve(process.argv[2] || 'rec-test');
let bad = 0, d; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, v ? '' : JSON.stringify(x ?? '')); };
fs.mkdirSync(dir, { recursive: true });
await ev(`vpPlaylistManager.close();S.proLive=false;vpInp.mode(true);S.inp.ov.forEach(o=>o.id=null);vpInp.cut('in-layers');S.audio.m={v:100,mute:false,sp:false};vpAudio.levels()`); await sleep(500);
// titles
const id = await J(`(async()=>{let b=await vpGtTitle(),i=await vpFeeds.title.add(new File([b],'Lyric title.gtzip'));vpInp.add([i]);return i})()`); await sleep(1500);
d = await J(`[vpFeeds.state('${id}'),!!vpFeeds.stream('${id}'),prfSrc('${id}').tx]`); ok('title drawn', d[0] === '' && d[1], d); ok('its lyric field follows the lyric', JSON.stringify(d[2] || '').includes('lyric'), d);
await ev(`window.__a=S.inp.list.find(x=>x.src==='${id}').id;vpInp.overlay(0,__a)`); await sleep(1200); ok('overlay on', await ev(`S.inp.ov[0].id===__a`)); await ev(`vpInp.overlay(0,__a)`); await sleep(3500); ok('overlay off after TransitionOut', await ev(`!S.inp.ov[0].id`));
// effects on an input
await ev(`vpInp.fxOn(__a,'effect',[...VFX.keys()][2])`); await ev(`vpInp.fxOn(__a,'visual','flash.fast')`); await sleep(1500);
d = await J(`(()=>{let x=vpInp.by(__a),o=vpInp.by(x.mv?.find(Boolean)?.i);return[x.fx?.length,o?.vis,o?.bl]})()`); ok('effects on an input', d[0] === 1 && d[1] === 'flash.fast' && d[2] === 'screen', d);
await ev(`window.__c=vpFeeds.add({kind:'color',color:'#00aa00',name:'Green'});vpInp.change(__a,__c)`); ok('input changed to another source', await ev(`vpInp.by(__a).src===__c`));
// sound
await ev(`(async()=>{let r=48000,n=r*30,b=new DataView(new ArrayBuffer(44+n*2)),w=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');b.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,r,true);b.setUint32(28,r*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,n*2,true);for(let i=0;i<n;i++)b.setInt16(44+i*2,Math.sin(i/r*2765)*12000,true);let x=await vpAudio.files([new File([b],'Tone.wav',{type:'audio/wav'})]);window.__m=x.id;await vpAudio.play(x.id,true)})()`); await sleep(1000);
ok('music reaches the master', await J(`vpAudio.level('m')`) > .2); await ev(`S.audio.l.find(x=>x.id===__m).mute=true;vpAudio.levels()`); await sleep(1500); ok('mute', await J(`vpAudio.level(__m)`) < .02); await ev(`S.audio.l.find(x=>x.id===__m).mute=false;vpAudio.levels()`);
// recording: both recorders, a new file after 5 s
await ev(`S.rec=vpRec.clean({every:.09,r:[{dir:${JSON.stringify(dir)},name:'A'},{on:true,dir:${JSON.stringify(dir)},name:'B',w:1280,h:720,fps:60,pic:'clean'}]});vpRec.start()`); d = await J(`vpRec.state()`); ok('recording started', d.on && d.dim[0][0] === 1920 && d.dim[1][0] === 1280, d); ok('not counted as Project Output', !(await ev(`outputConnected`))); await sleep(8000); await ev(`vpRec.stop()`);
const files = fs.readdirSync(dir).filter(f => /^[AB] .*mp4$/.test(f)).slice(-4); ok('two files each', files.length === 4, files);
const top = f => { const b = fs.readFileSync(path.join(dir, f)), o = []; for (let i = 0; i + 8 <= b.length;) { const n = b.readUInt32BE(i); o.push(b.toString('latin1', i + 4, i + 8)); if (n < 8) break; i += n; } return o; };
ok('indexed for editors', files.every(f => { const t = top(f); return t.at(-1) === 'moov' && !t.includes('moof'); }), files.map(f => top(f).slice(-3)));
await ev(`vpAudio.remove(__m)`); const err = m.logs.filter(l => /^(error|exc)/i.test(l)); ok('no errors', !err.length, err.slice(0, 3)); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
