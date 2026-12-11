// Converts the DHN Prompter export into VPresenter .vplyrics files + library index.
// usage: node convert.cjs <export.json> <outDir> <template.vplyrics>
const fs=require('fs'),path=require('path');const {classify}=require('./classify.cjs');
const [,,EXPORT,OUT,TEMPLATE]=process.argv;
const A=JSON.parse(fs.readFileSync(EXPORT,'utf8'));
const tpl=JSON.parse(fs.readFileSync(TEMPLATE,'utf8'));
const ENT={'&amp;':'&','&nbsp;':' ','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"};

// HTML -> [{text, italic}] lines. <br> and literal \n always break; <div>/<p> break unless already at line start.
function htmlToLines(html){
  const lines=[];let cur='',curItalic=false,curHasText=false;const stack=[];
  const italicNow=()=>stack.some(x=>x.italic);
  const push=()=>{lines.push({text:cur,italic:curItalic&&curHasText});cur='';curItalic=false;curHasText=false};
  const re=/<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;let m;
  while((m=re.exec(html))){
    if(m[3]!=null){const parts=m[3].replace(/&[a-z#0-9]+;/gi,e=>ENT[e.toLowerCase()]??' ').split('\n');
      parts.forEach((p,i)=>{if(i>0)push();if(p.trim()){if(!curHasText)curItalic=italicNow();else if(!italicNow())curItalic=false;curHasText=true}cur+=p});continue}
    const tag=m[1].toLowerCase(),closing=m[0][1]==='/',attrs=m[2]||'';
    if(tag==='br'){push();continue}
    if(tag==='div'||tag==='p'){if(cur!==''||curHasText)push();if(!closing)stack.push({tag,italic:false});else{for(let i=stack.length-1;i>=0;i--)if(stack[i].tag===tag){stack.splice(i,1);break}}continue}
    if(closing){for(let i=stack.length-1;i>=0;i--)if(stack[i].tag===tag){stack.splice(i,1);break}}
    else stack.push({tag,italic:tag==='i'||tag==='em'||/italic/i.test(attrs)});
  }
  if(cur!==''||curHasText)push();
  return lines.map(l=>({italic:l.italic,text:l.text.replace(/\u2011/g,'-').replace(/[\u00a0\u200b\u200c\u200d\ufeff]/g,' ').replace(/\s+/g,' ').trim()}));
}
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const isUpper=s=>/[A-Za-z]/.test(s)&&s===s.toUpperCase();
const CREDIT=/^(composed|written|lyrics|music|words|arranged|arrangement|adapted)\b.*\bby\b/i;
const MARKER=/^(\(?\s*)(instrumental|interlude|intro|outro|chorus|verse|bridge|coda|refrain|pre-?chorus|ad[- ]?lib|repeat|modulation|key change|ending|end)(\s*\d*\s*[:.)]?\s*)$/i;
const ROMAN=/^[ivxIVX]{1,5}[.)]?$/;
function cleanLines(raw,title){
  let L=raw.slice();const removed=[];
  while(L.length&&!L[0].text)L.shift();
  // header block = lines before the first blank line
  const blank=L.findIndex(l=>!l.text);
  if(blank>0&&blank<=4){
    const head=L.slice(0,blank),nt=norm(title);
    const headerish=l=>{const n=norm(l.text);return l.italic||CREDIT.test(l.text)||/^\(.*\)$/.test(l.text)||isUpper(l.text)||(n&&(nt.includes(n)||n.includes(nt)))};
    if(headerish(head[0])&&head.every(headerish)){head.forEach((l,i)=>removed.push({line:i+1,text:l.text,type:'header (title/credit)'}));L=L.slice(blank)}
  } else if(L.length&&norm(L[0].text)===norm(title)){removed.push({line:1,text:L[0].text,type:'header (title)'});L.shift()}
  const out=[];
  L.forEach((l,i)=>{const t=l.text;
    if(t&&(MARKER.test(t)||ROMAN.test(t)||/^[*\-_=~]{3,}$/.test(t))){removed.push({line:i+1,text:t,type:'section marker'});return}
    out.push(t)});
  // collapse blank runs, trim ends
  const res=[];for(const t of out){if(!t&&(!res.length||res[res.length-1]===''))continue;res.push(t)}
  while(res.length&&res[res.length-1]==='')res.pop();
  return {lines:res,removed};
}
const safe=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[‘’']/g,'_').replace(/[“”"]/g,'').replace(/[^A-Za-z0-9 ,.()&#!+-]/g,'_').replace(/\s+/g,' ').trim().slice(0,110);
const LANGS=[['english_content','ENGLISH','en'],['portuguese_content','PORTUGUESE','pt'],['spanish_content','SPANISH','es'],['multi_content','MULTI-LANGUAGE','multi']];
fs.mkdirSync(OUT,{recursive:true});
const index=[],report={songs:0,translations:0,skippedSameAsMain:0,emptyAfterClean:[],noHeaderStripped:[]};const exportedAt=new Date().toISOString();
function emit(name,lines,removed,source,extra){
  if(!lines.some(Boolean)){report.emptyAfterClean.push(name);return}
  const doc={format:'VPresentLyrics',version:1,song:{name,lines},lyricsSettings:tpl.lyricsSettings,source,markerAudit:{removed},...extra,exportedAt};
  fs.writeFileSync(path.join(OUT,`${safe(name)}__${source.dhnId}${source.language==='main'?'':'-'+source.language}.vplyrics`),JSON.stringify(doc,null,2));
  index.push({title:name,lines});
}
// Same title twice: newest keeps the title, older copies get a suffix.
const baseTitle=s=>s.title.trim().replace(/\s+/g,' ');const byTitle={};
for(const s of A){if(classify(s)!=='song')continue;(byTitle[baseTitle(s).toUpperCase()]=byTitle[baseTitle(s).toUpperCase()]||[]).push(s)}
const titleFor=new Map();for(const g of Object.values(byTitle)){g.sort((a,b)=>String(b.modified).localeCompare(String(a.modified)));g.forEach((s,i)=>titleFor.set(s.id,baseTitle(s)+(i===0?'':i===1?' (OLDER COPY)':` (OLDER COPY ${i})`)))}
for(const s of A){
  if(classify(s)!=='song')continue;
  const title=titleFor.get(s.id);
  const main=cleanLines(htmlToLines(s.content),title);
  if(!main.removed.some(r=>r.type.startsWith('header')))report.noHeaderStripped.push(title);
  const extra={};
  if(s.black_content&&htmlToLines(s.black_content).some(l=>l.text))extra.alternateVersions={blackPrompter:htmlToLines(s.black_content).map(l=>l.text)};
  const src=lang=>({tab:'DHN PROMPTER',location:'DHN Prompter (dhnprompter.web.app)',indexTitle:title,dhnId:s.id,language:lang,prompterStyle:s.prompter_style||null,created:s.created,modified:s.modified});
  emit(title,main.lines,main.removed,src('main'),extra);report.songs++;
  const mainKey=norm(main.lines.join(' '));
  for(const [k,label,code] of LANGS){
    if(!s[k]||typeof s[k]!=='string')continue;
    const tr=cleanLines(htmlToLines(s[k]),title);
    if(!tr.lines.some(Boolean))continue;
    if(norm(tr.lines.join(' '))===mainKey){report.skippedSameAsMain++;continue}
    emit(`${title} (${label})`,tr.lines,tr.removed,src(code),{});report.translations++;
  }
}
index.sort((a,b)=>a.title.localeCompare(b.title));
fs.writeFileSync(path.join(OUT,'..','library-index.json'),JSON.stringify(index));
report.total=index.length;report.noHeaderStrippedCount=report.noHeaderStripped.length;
console.log(JSON.stringify(report,null,1));
