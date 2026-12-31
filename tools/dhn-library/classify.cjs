// Lists what an export holds: song, archived, program (event run-sheets/greetings), playlist, empty. The rules are in electron/dhn-songs.cjs.
// usage: node classify.cjs <export.json>
const {classify}=require('../../electron/dhn-songs.cjs');
const A=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')),B={};
for(const s of A){const c=classify(s);(B[c]=B[c]||[]).push(s.title.trim())}
for(const [k,v] of Object.entries(B)){console.log(`\n## ${k}: ${v.length}`);if(k!=='song')console.log(v.sort().join(' | '))}
