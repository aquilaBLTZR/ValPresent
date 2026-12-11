// Sorts DHN Prompter entries into: song, archived, program (event run-sheets/greetings), playlist, empty.
const text=h=>String(h).replace(/<br\s*\/?>/gi,'\n').replace(/<\/(div|p)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').trim();
const PROGRAM=[/^\[(PROMPTER|FOR PROMPTER|PRE-PROGRAM|PROGRAM|NOTIFICATION|PLAYLIST)/i,/^PROMPTER \[/i,/\|\s*\d{6,7}\b/,/\bPROGRAM\b|\bPROG$|LINE-?UP|PROMPTER|^LMI DAY|^BAPTISM DAY|^SPBB|PAGBATI|GREETINGS|APPROVED DATES|GATHERING BATCHES|ORIENTATION|WEDDING|^INTERACTIVE$|^TG NAV$|^DH |^KAKT$|^MUSIC 1$|CELEBRANTS|WELCOME KUYA|GENERAL ASSEMBLY|THANKSGIVING CHANT|^NMS 2003$|TEATRO KRISTIANO|^05-Dec|^ADD JINGLE$/i];
function classify(s){
  if(typeof s.content!=='string')return 'playlist';
  if(!text(s.content))return 'empty';
  const t=s.title.trim();
  if(/^\[ARCHIVED\]/i.test(t))return 'archived';
  if(/^MALIGAYANG PAGBATI/i.test(t))return 'song';
  if(PROGRAM.some(r=>r.test(t)))return 'program';
  return 'song';
}
module.exports={classify,text};
if(require.main===module){
  const A=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));const B={};
  for(const s of A){const c=classify(s);(B[c]=B[c]||[]).push(s.title.trim())}
  for(const [k,v] of Object.entries(B)){console.log(`\n## ${k}: ${v.length}`);if(k!=='song')console.log(v.sort().join(' | '))}
}
