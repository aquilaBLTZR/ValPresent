// Multilanguage songs (3.0): adds the songs read from the MMTK pictures (assets/library/*__mmtk-*.vplyrics) to the
// library index, and marks the language of each line of every "(MULTI-LANGUAGE)" entry in its `g`: one letter per line,
// o the original, e the second language (English, or Tagalog when the original is English), p Portuguese, s Spanish, c credits, - blank. Run after install.cjs, from the project folder:
//   node tools/dhn-library/multi.cjs [--check]
// The pictures' own colours give the MMTK songs' letters (song.langs in their files). DHN Prompter's songs have no colours
// in our copy, so their letters come from the words (the library's own translations are the word lists). --check compares
// that guess with the pictures' colours and changes nothing.
const {tagger,entryOf}=require('../../electron/dhn-songs.cjs');
const fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'..','..'),DIR=path.join(ROOT,'assets','library');
const HEAD='window.VPRESENTER_LIBRARY = ',indexFile=path.join(ROOT,'assets','library-index.js'),htmlFile=path.join(ROOT,'index.html');
const sk=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const index=JSON.parse(fs.readFileSync(indexFile,'utf8').slice(HEAD.length).replace(/;\s*$/,'')).filter(x=>!x.m);
for(const f of fs.readdirSync(DIR).filter(f=>/__mmtk-/.test(f)).sort()){const s=JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8')).song;index.push({title:s.name,lines:s.lines,...(s.langs?{g:s.langs}:{}),m:1})}

const tag=tagger(index);
const multi=index.filter(x=>/ \(MULTI-LANGUAGE\)$/.test(x.title));
if(process.argv[2]==='--check'){let ok=0,n=0;for(const x of multi.filter(x=>x.m)){const t=tag(x.lines,x.title);[...x.g].forEach((c,i)=>{if(!'oeps'.includes(c))return;n++;if(t[i]===c)ok++})}
 console.log('letters from the words, against the colours of the pictures:',ok+' of '+n,(ok/n*100).toFixed(1)+'%');process.exit(ok/n>.93?0:1)}
// t: the title rows that convert.cjs took off the top (they are in each file's markerAudit)
const removed=new Map(fs.readdirSync(DIR).filter(f=>/-multi\.vplyrics$/.test(f)&&!/__mmtk-/.test(f)).map(f=>{const d=JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8'));return[d.song.name,d.markerAudit.removed]}));
let made=0;for(const x of multi)if(!x.m){Object.assign(x,entryOf({title:x.title,lines:x.lines,removed:removed.get(x.title)||[],language:'multi'},()=>tag));made++}
multi.find(x=>/^TO YOU I GIVE MYSELF /.test(x.title)).t[2][0]='s'; // A TI ME ENTREGO reads as Portuguese
for(const x of multi)if(x.g.length!==x.lines.length)throw new Error('letters and lines differ: '+x.title);
const js=HEAD+JSON.stringify(index).replace(/<\//g,'<\\/')+';';fs.writeFileSync(indexFile,js);
let html=fs.readFileSync(htmlFile,'utf8');const a=html.indexOf('<script>'+HEAD),z=html.indexOf('</script>',a);if(a<0||z<0)throw new Error('the library inside index.html was not found');
fs.writeFileSync(htmlFile,html.slice(0,a)+'<script>'+js+html.slice(z));
console.log({entries:index.length,multilanguage:multi.length,fromPictures:multi.length-made,newSongs:index.filter(x=>x.m&&!x.g).length,bytes:js.length});
