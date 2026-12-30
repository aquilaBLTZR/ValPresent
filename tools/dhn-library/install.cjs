// Installs the converted library into the VPresenter project.
const fs=require('fs'),path=require('path');const [,,SRC,PROJ]=process.argv;
const libDir=path.join(PROJ,'assets','library');
const old=fs.readdirSync(libDir).filter(f=>f.endsWith('.vplyrics')&&!f.includes('__mmtk-'));old.forEach(f=>fs.unlinkSync(path.join(libDir,f)));
const neu=fs.readdirSync(path.join(SRC,'library'));neu.forEach(f=>fs.copyFileSync(path.join(SRC,'library',f),path.join(libDir,f)));
const index=JSON.parse(fs.readFileSync(path.join(SRC,'library-index.json'),'utf8'));
const js='window.VPRESENTER_LIBRARY = '+JSON.stringify(index).replace(/<\//g,'<\\/')+';';
fs.writeFileSync(path.join(PROJ,'assets','library-index.js'),js);
const htmlPath=path.join(PROJ,'index.html');let html=fs.readFileSync(htmlPath,'utf8');
const start=html.indexOf('<script>window.VPRESENTER_LIBRARY = ');if(start<0)throw new Error('inline library not found');
const end=html.indexOf('</script>',start);if(end<0)throw new Error('end of inline library not found');
html=html.slice(0,start)+'<script>'+js+html.slice(end);fs.writeFileSync(htmlPath,html);
console.log({removed:old.length,added:neu.length,indexEntries:index.length,inlineBytes:js.length});
