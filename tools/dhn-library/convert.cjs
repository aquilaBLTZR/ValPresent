// Converts the DHN Prompter export into VPresenter .vplyrics files + library index. (The rules: electron/dhn-songs.cjs.)
// usage: node convert.cjs <export.json> <outDir> <template.vplyrics>
const fs=require('fs'),path=require('path');const {htmlToLines,songsOf}=require('../../electron/dhn-songs.cjs');
const [,,EXPORT,OUT,TEMPLATE]=process.argv;
const A=JSON.parse(fs.readFileSync(EXPORT,'utf8'));
const tpl=JSON.parse(fs.readFileSync(TEMPLATE,'utf8'));
const safe=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[‘’']/g,'_').replace(/[“”"]/g,'').replace(/[^A-Za-z0-9 ,.()&#!+-]/g,'_').replace(/\s+/g,' ').trim().slice(0,110);
fs.mkdirSync(OUT,{recursive:true});const exportedAt=new Date().toISOString(),all=songsOf(A);
for(const {title,base,lines,removed,song:s,language} of all){
  const extra={},black=language==='main'&&s.black_content?htmlToLines(s.black_content):[];if(black.some(l=>l.text))extra.alternateVersions={blackPrompter:black.map(l=>l.text)};
  const doc={format:'VPresentLyrics',version:1,song:{name:title,lines},lyricsSettings:tpl.lyricsSettings,source:{tab:'DHN PROMPTER',location:'DHN Prompter (dhnprompter.web.app)',indexTitle:base,dhnId:s.id,language,prompterStyle:s.prompter_style||null,created:s.created,modified:s.modified},markerAudit:{removed},...extra,exportedAt};
  fs.writeFileSync(path.join(OUT,`${safe(title)}__${s.id}${language==='main'?'':'-'+language}.vplyrics`),JSON.stringify(doc,null,2));
}
const index=all.map(({title,lines,g})=>({title,lines,...(g?{g}:{})})).sort((a,b)=>a.title.localeCompare(b.title));
fs.writeFileSync(path.join(OUT,'..','library-index.json'),JSON.stringify(index));
console.log({songs:all.filter(x=>x.language==='main').length,translations:all.filter(x=>x.language!=='main').length,total:index.length,withColours:index.filter(x=>x.g).length,noHeaderStripped:all.filter(x=>x.language==='main'&&!x.removed.some(r=>r.type.startsWith('header'))).length});
