// Multilanguage songs (3.0): adds the songs read from the MMTK pictures (assets/library/*__mmtk-*.vplyrics) to the
// library index, and marks the language of each line of every "(MULTI-LANGUAGE)" entry in its `g`: one letter per line,
// o the original, e the second language (English, or Tagalog when the original is English), p Portuguese, s Spanish, c credits, - blank. Run after install.cjs, from the project folder:
//   node tools/dhn-library/multi.cjs [--check]
// The pictures' own colours give the MMTK songs' letters (song.langs in their files). DHN Prompter's songs have no colours
// in our copy, so their letters come from the words (the library's own translations are the word lists). --check compares
// that guess with the pictures' colours and changes nothing.
const fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'..','..'),DIR=path.join(ROOT,'assets','library');
const HEAD='window.VPRESENTER_LIBRARY = ',indexFile=path.join(ROOT,'assets','library-index.js'),htmlFile=path.join(ROOT,'index.html');
const sk=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const index=JSON.parse(fs.readFileSync(indexFile,'utf8').slice(HEAD.length).replace(/;\s*$/,'')).filter(x=>!x.m);
for(const f of fs.readdirSync(DIR).filter(f=>/__mmtk-/.test(f)).sort()){const s=JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8')).song;index.push({title:s.name,lines:s.lines,...(s.langs?{g:s.langs}:{}),m:1})}

/* word lists */
const N={o:new Map(),e:new Map(),p:new Map(),s:new Map()},T={},add=(k,x)=>x.lines.forEach(l=>sk(l).split(' ').forEach(w=>w&&N[k].set(w,(N[k].get(w)||0)+1)));
const EN=/\b(the|and|of|you|your|we|our|is|to|in|for|with|my|me|will|that|are|i|us|it|on|he|his)\b/g,isEn=t=>(t.match(EN)||[]).length/Math.max(1,t.split(' ').length)>.18;
for(const x of index){const k=/\((ENGLISH|PORTUGUESE|SPANISH|MULTI-LANGUAGE)\)$/.exec(x.title)?.[1];if(k!=='MULTI-LANGUAGE')add(k==='ENGLISH'?'e':k==='PORTUGUESE'?'p':k==='SPANISH'?'s':isEn(sk(x.lines.join(' ')))?'e':'o',x)}
for(const k in N)T[k]=[...N[k].values()].reduce((a,b)=>a+b,0);
const score=l=>{const w=sk(l).split(' ').filter(Boolean),r={};for(const k in N)r[k]=w.reduce((s,x)=>s+Math.log(((N[k].get(x)||0)+.05)/(T[k]+5e3)),0);return r};
const CREDIT=/^\(?(composed|lyrics|music|words|arranged|adaptation|adapted)\b|\((adaptation|version)\b.*\)$/i;
/* A block goes original, English, Portuguese, Spanish (some leave one out, long lines take two rows, some blocks hold two
   rounds): the likeliest path through each block. The original is Tagalog or English: what the song's first rows say. */
function tag(lines,title){const blocks=[];let b=[];lines.concat('').forEach((l,i)=>{if(l.trim())b.push(i);else{if(b.length)blocks.push(b);b=[]}});
 const first=blocks.slice(1).map(b=>lines[b[0]]).join(' '),q=score(first),orig=q.e>q.o?'e':'o',ST=['o','e','p','s'],ORD='oeps',g=lines.map(()=>'-');
 for(const b of blocks){let V=null;const back=[];for(const i of b){const s=score(lines[i]),E=k=>s[k==='o'?orig:k==='e'&&orig==='e'?'o':k],n={},bk={};
   for(const k of ST){let best=-1/0,from=null;if(!V){best=k==='o'?0:-3}else for(const j of ST){const c=V[j]-(j===k?1.2:ORD.indexOf(k)>ORD.indexOf(j)?0:k==='o'?.8:4);if(c>best){best=c;from=j}}n[k]=best+E(k);bk[k]=from}
   V=n;back.push(bk)}
  let k=ST.reduce((a,c)=>V[c]>V[a]?c:a);for(let i=b.length-1;i>=0;i--){g[b[i]]=k;k=back[i][k]}
  /* DHN Prompter puts the song's own line first, in whichever of the two it is sung; a first block without one lost its title (scroll.js adds it) */
  for(const i of b)if(!/\p{L}/u.test(lines[i]))g[i]='o';
  const t=b.filter(i=>/\p{L}/u.test(lines[i])&&!CREDIT.test(lines[i].trim())),two=t.some(i=>g[i]==='o');
  if(t.length&&g[t[0]]==='e'&&(two||b!==blocks[0]))for(const i of t)g[i]=g[i]==='e'?'o':g[i]==='o'?'e':g[i];
  if(b===blocks[0]&&!two)for(const[n,i]of t.entries())if(sk(title.replace(/\(MULTI-LANGUAGE\)$/,'')).includes(sk(lines[i]))&&(!n||n===1&&g[t[0]]==='o'&&sk(lines[i])!==sk(lines[t[0]])))g[i]='o'}
 return lines.map((l,i)=>l.trim()?CREDIT.test(l.trim())?'c':g[i]:'-').join('')}

const multi=index.filter(x=>/ \(MULTI-LANGUAGE\)$/.test(x.title));
if(process.argv[2]==='--check'){let ok=0,n=0;for(const x of multi.filter(x=>x.m)){const t=tag(x.lines,x.title);[...x.g].forEach((c,i)=>{if(!'oeps'.includes(c))return;n++;if(t[i]===c)ok++})}
 console.log('letters from the words, against the colours of the pictures:',ok+' of '+n,(ok/n*100).toFixed(1)+'%');process.exit(ok/n>.93?0:1)}
let made=0;for(const x of multi)if(!x.m){x.g=tag(x.lines,x.title);made++}
for(const x of multi)if(x.g.length!==x.lines.length)throw new Error('letters and lines differ: '+x.title);
const js=HEAD+JSON.stringify(index).replace(/<\//g,'<\\/')+';';fs.writeFileSync(indexFile,js);
let html=fs.readFileSync(htmlFile,'utf8');const a=html.indexOf('<script>'+HEAD),z=html.indexOf('</script>',a);if(a<0||z<0)throw new Error('the library inside index.html was not found');
fs.writeFileSync(htmlFile,html.slice(0,a)+'<script>'+js+html.slice(z));
console.log({entries:index.length,multilanguage:multi.length,fromPictures:multi.length-made,newSongs:index.filter(x=>x.m&&!x.g).length,bytes:js.length});
