/* ===== 2.0: WALKTHROUGH — a run-through of the real app while it runs, like the first level of a game: a spotlight on one
   part at a time and a short card. Almost every step is "Your turn": the user does it in the app and the walkthrough moves
   on by itself. BASIC runs one whole song: make a project, find a song, add and play a VJ loop, open Project Output, go
   live with the keys, pick a look, save the song, its lyrics and the project. FULL goes through every feature, chapter by
   chapter (Skip chapter), the same hands-on way. Both can be stopped at any moment and run again from the Walkthrough menu.
   BASIC starts by itself when vPresenter starts (on top of the Project Manager) until it has been finished or skipped once;
   finishing it offers FULL. Not after a reload or the crash auto-reload (sessionStorage 'vp-walk-shown').
   The dim (.vpw-dim) and the click guard (.vpw-block) cover everything but the lit part and the step's other usable parts
   (`also`: clip-path holes, e.g. the file manager to drag a video from, or the song menu); the window's own minimize /
   maximize / close stay usable. They sit under the menus. A dialog, the Project Manager, a confirm box or MAP MODE that is
   not the lit part lifts them until it closes, so whatever the user opens can be used. Clicks on the card never reach the
   app (window capture), so an open menu stays open while a step explains it.
   Saving is noticed through exportSong / exportLyrics / vlibExport (wrapped here, they only count).
   It replaces 1.3's starting guide (the slides): that is closed (as its SKIP would) when the main window starts.
   State: localStorage 'vp-walk-2.0' {basic, full: 'done' | 'skipped'}. window.vpWalkthrough {start(kind), stop(), state()}. ===== */
(function(){if(!VP141.ui)return;
const WK_KEY='vp-walk-2.0',WK_RUN='vp-walk-shown';
const wkEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
function wkState(){try{let s=JSON.parse(localStorage.getItem(WK_KEY)||'{}');return s&&typeof s==='object'?s:{}}catch(e){return{}}}
function wkMark(kind,v){let s=wkState();s[kind]=v;s[kind+'At']=Date.now();try{localStorage.setItem(WK_KEY,JSON.stringify(s))}catch(e){}}
/* a command's key as the user has set it (Keyboard Settings), as a key cap; pk: the same in brackets, or nothing */
function wkK(id,fb){let k='';try{k=window.vpKeyLabel?vpKeyLabel(id):''}catch(e){}k=k||fb||'';return k?'<kbd>'+wkEsc(k)+'</kbd>':''}
const pk=(id,fb)=>{let k=wkK(id,fb);return k?' ('+k+')':''};
const wkKeys=s=>s.split(' ').map(k=>'<kbd>'+wkEsc(k)+'</kbd>').join(' ');
/* saving is noticed by counting calls (the steps "save the song / lyrics / playlist") */
const wkCalls={song:0,lyrics:0,playlist:0};
[['exportSong','song'],['exportLyrics','lyrics'],['vlibExport','playlist']].forEach(([f,k])=>{let o=window[f];if(typeof o==='function')window[f]=function(){wkCalls[k]++;return o.apply(this,arguments)}});

/* ---------- what is on screen ---------- */
function wkShown(el){if(!el||!el.isConnected)return false;let r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;
 for(let e=el;e&&e!==document.body;e=e.parentElement){let c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0)return false}return true}
/* the part of an element that can be seen: cut by the panels that scroll or clip it, and by the window */
function wkBox(el){let r=el.getBoundingClientRect(),a={l:r.left,t:r.top,r:r.right,b:r.bottom};
 if(getComputedStyle(el).position!=='fixed')for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){let c=getComputedStyle(p);
  if(c.overflowX!=='visible'||c.overflowY!=='visible'){let q=p.getBoundingClientRect();a.l=Math.max(a.l,q.left);a.t=Math.max(a.t,q.top);a.r=Math.min(a.r,q.right);a.b=Math.min(a.b,q.bottom)}
  if(c.position==='fixed')break}
 a.l=Math.max(a.l,0);a.t=Math.max(a.t,0);a.r=Math.min(a.r,innerWidth);a.b=Math.min(a.b,innerHeight);return a.r-a.l>2&&a.b-a.t>2?a:null}
function wkEls(t){if(!t)return[];try{if(typeof t==='function')t=t()}catch(e){return[]}
 return[].concat(t).flatMap(x=>typeof x==='string'?[...document.querySelectorAll(x)]:x?[x]:[]).filter(wkShown)}
const wkTargets=st=>wkEls(st&&st.t);
function wkUnion(els){let u=null;for(const e of els){let b=wkBox(e);if(!b)continue;u=u?{l:Math.min(u.l,b.l),t:Math.min(u.t,b.t),r:Math.max(u.r,b.r),b:Math.max(u.b,b.b)}:b}return u}
/* something the user opened that is not the lit part: a dialog, the Project Manager, a confirm box, MAP MODE */
function wkForeign(els){let b=document.body.classList;if(b.contains('vp-map-mode')||b.contains('vp-midimap'))return true;
 for(const L of document.querySelectorAll('.modalbg.open,[aria-modal="true"],#vpPM.open,.vp-confirm-bg')){if(wkRoot&&wkRoot.contains(L))continue;
  if(els.some(t=>L.contains(t)||t.contains(L)))continue;if(wkShown(L))return true}return false}
/* bring a part that is scrolled away into its panel's view (only the panel that scrolls it, never the page) */
function wkReveal(el){if(!el)return;for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){let c=getComputedStyle(p);
 if(/(auto|scroll)/.test(c.overflowY)&&p.scrollHeight>p.clientHeight+2){let a=el.getBoundingClientRect(),b=p.getBoundingClientRect();
  if(a.top<b.top||a.bottom>b.bottom)p.scrollBy({top:a.height>b.height||a.top<b.top?a.top-b.top-10:a.bottom-b.bottom+10,behavior:'smooth'});return}}}

/* ---------- app helpers for the steps ---------- */
const wq=s=>document.querySelector(s);
const pmOpen=()=>!!(window.vpPlaylistManager&&vpPlaylistManager.isOpen());
const pmState=()=>{try{return vpPlaylistManager.state()||{}}catch(e){return{}}};
const askOpen=()=>pmOpen()&&wkShown(wq('#vpPM .vppm-askbox'));
const plCount=()=>{try{return vpLibrary.list().length}catch(e){return 0}};
const edOpen=()=>!!wq('#modal.open');
const hasSong=()=>!!(S.songs&&S.songs[S.song]&&(S.songs[S.song].lines||[]).length);
const curSong=()=>wq('#songs .song.active');
const layers=()=>S.vjLayout==='layers';
const fmOn=()=>wkShown(wq('#vpFiles'));
const fmSig=()=>{try{return ['desktop','project'].map(r=>{let P=window.vpFiles&&vpFiles.pane(r);return P?P.dir+'|'+[...(P.open||[])].join(','):''}).join('#')}catch(e){return''}};
const dlgOpen=sel=>wkShown(wq(sel));
const kbOpen=()=>wkShown(wq('#shortcutsModal'));
const outOn=()=>document.body.classList.contains('output-connected');
/* loops: how many there are plus how many layer slots hold one (either grows when one is added) */
const loopSig=()=>S.vjLoops.length+((S.comp&&S.comp.layers)||[]).reduce((n,L)=>n+(L.cells||[]).filter(Boolean).length,0);
const playing=()=>layers()?!!(S.comp&&(S.comp.liveCol!=null||S.comp.layers.some(L=>L.liveId))):S.liveLoop!=null;
const playSig=()=>JSON.stringify([S.vjLayout,S.liveLoop,S.comp&&S.comp.liveCol,((S.comp&&S.comp.layers)||[]).map(L=>L.liveId+':'+L.liveCol)]);
const deckSig=()=>S.comp?S.comp.cols+'x'+S.comp.layers.length:'';
const hitDeck=c=>{c.p=playSig();wkOn(c,'#vpDeck','mousedown',e=>{if(e.button===0&&(e.target.closest('.vpl-col')||e.target.closest('.vpl-cell:not(.empty) .vpl-hit')))c.hit=true})};
const played=c=>!!c.hit||(playing()&&playSig()!==c.p);
const bypassSig=()=>((S.comp&&S.comp.layers)||[]).map(L=>L.bypass?1:0).join('');
const linkCount=()=>{try{return Object.keys(getLyricMap(S.songs[S.song])).length}catch(e){return 0}};
const menuTop=id=>wq('.vpm-top[data-menu="'+id+'"]');
const menuIs=id=>typeof vpmTop!=='undefined'&&!!vpmTop&&vpmTop.dataset.menu===id;
const menuPanel=()=>wq('.vpm-layer .vpm-panel.vpm-root');
const subOpen=()=>[...document.querySelectorAll('.vpm-layer .vpm-panel.vpm-subpanel.open')].some(wkShown);
function openMenu(id){let t=menuTop(id);if(!t||menuIs(id))return;try{vpmOpenTop(t,false)}catch(e){}}
function closeMenu(){try{if(typeof vpmTop!=='undefined'&&vpmTop)vpmClose()}catch(e){}}
const menuItems=(...labels)=>()=>{let p=menuPanel();return p?[...p.querySelectorAll('.vpm-item')].filter(b=>labels.some(l=>(b.querySelector('.vpm-label')?.textContent||'').trim().startsWith(l))):[]};
/* the menu title until it is open, then the named items */
const viaMenu=(id,...labels)=>()=>menuIs(id)?menuItems(...labels)():menuTop(id);
/* a step that explains a menu: opens it and keeps it open */
const inMenu=id=>({enter:()=>openMenu(id),keep:()=>openMenu(id),leave:closeMenu});
function wkOn(ctx,sel,type,fn){let el=typeof sel==='string'?wq(sel):sel;if(!el)return;el.addEventListener(type,fn,true);(ctx.off||(ctx.off=[])).push(()=>el.removeEventListener(type,fn,true))}
/* a plain click on a slide (the press: the list may be redrawn before the release), or the live slide changing */
const hitLyric=c=>{c.l0=S.live;wkOn(c,'#lyriclist','mousedown',e=>{if(e.button===0&&e.target.closest('.lyric')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey)c.hit=true})};
const wentLive=c=>!!c.hit||S.live!==c.l0;
const focusSearch=()=>{let i=wq('#librarySearch');if(i&&!edOpen())setTimeout(()=>{try{i.focus()}catch(e){}},60)};
/* hide, then show again (keys or the buttons) */
const hideShow={enter:c=>{c.h=!lyricsVisible},keep:c=>{if(!lyricsVisible)c.h=true},done:c=>c.h&&lyricsVisible};
/* a real song of the library for the search example */
function wkExample(){let L=typeof libraryEntries!=='undefined'?libraryEntries:[],e=L.find(x=>/^A SONG IN OUR HEARTS$/i.test(x.title))||L.find(x=>(x.lines||[]).length>8)||L[0];
 return e?String(e.title).replace(/\s*\(.*$/,'').toLowerCase():''}
const libCount=()=>{let n=typeof libraryEntries!=='undefined'?libraryEntries.length:0;return n?n.toLocaleString('en-US'):'Many'};
const findAct=ex=>()=>wq('#libraryResults.open .library-result')?'Click a song to open it.':'Type a title or some of the lyrics in the search box'+(ex?', like <i>'+wkEsc(ex)+'</i>':'')+'.';

/* ---------- the steps ----------
   {t: the lit part (selector / element / list / function), also: other parts that stay usable (not ringed), title, text
    (html or function), act: "Your turn" (html or function of ctx), done(ctx): true when the turn is done ('back': go back a
    step), opt(): the turn may be passed with Next (e.g. a loop is already there), when(): false skips the step,
    enter / keep / leave(ctx), ch: chapter (FULL), kind: 'intro' | 'end', at: preferred side for the card, inside: {c: 'tr' |
    'br' | ..., y} where it goes when there is no room beside the lit part, away: popups the card keeps clear of (e.g. a
    menu the user opens beside the lit part), nc: not counted (part of the step before it;
    'next': of the step after it), pad, wide} */
function wkBasic(){const ex=wkExample();return[
 {kind:'intro',title:'Welcome to vPresenter',text:'Let’s run one song from start to finish, in the real app. It takes about three minutes.<br><br>When you see <b>Your turn</b>, do it and we move on by ourselves.'},
 /* project */
 {nc:'next',when:()=>!pmOpen(),t:'.vlib-btn',title:'Open your playlists',text:'A project holds the songs and loops for one service.',act:()=>'Click the books icon'+pk('project.manager','Shift+P')+'.',done:pmOpen},
 {t:'#vpPM [data-a=new]',also:'#vpPM .vppm-win',title:'Make a playlist',text:'Start a fresh one for today’s service.',act:'Click <b>NEW PROJECT</b>.',done:()=>askOpen()||!pmOpen(),at:'above'},
 {nc:1,when:askOpen,t:'#vpPM .vppm-askbox',title:'Name it',text:'Each project keeps its own screen shape.',act:'Type a name, then click <b>CREATE</b>.',
  enter:c=>{c.n=plCount()},done:c=>plCount()>c.n&&!pmOpen()?true:pmOpen()&&!askOpen()?'back':false},
 /* song */
 {t:['#librarySearch','#libraryResults.open'],title:'Find a song',text:()=>'The library has '+libCount()+' songs. Search by title or by the lyrics.',act:findAct(ex),enter:focusSearch,done:edOpen},
 {nc:1,when:edOpen,t:'#modal .modal',title:'Check the lyrics',text:'Each line becomes one slide.',act:'Click <b>SAVE AND EXIT</b>.',
  enter:c=>{c.n=S.songs.length},done:c=>edOpen()?false:S.songs.length>c.n?true:'back'},
 /* files, then the loop */
 {when:fmOn,t:'#vpFiles',title:'Your files',text:'The file manager shows this computer inside vPresenter: <b>DESKTOP</b> is your PC and its drives, <b>PROJECT</b> is this project’s own folder.',
  act:'Open the folder that has your videos: double-click it.',opt:()=>true,enter:c=>{c.s=fmSig()},done:c=>fmSig()!==c.s,at:'right'},
 {t:()=>layers()?'.panel.controls':['#addloop','#addfolder','#loopGroups'],also:['.panel.controls','#vpFiles','#vplPicker'],away:'#vplPicker',title:'Add a VJ loop',text:'Videos play behind the lyrics.',
  act:()=>fmOn()?(layers()?'Drag a video from the file manager onto a slot. (<b>+ ADD</b> under a slot works too.)':'Drag a video from the file manager onto the VJ loop panel. (<b>＋ ADD LOOP</b> works too.)'):
   layers()?'Drag a video onto a slot (from Windows), or click <b>+ ADD</b> under a slot.':'Click <b>＋ ADD LOOP</b> and pick a video, or drag one in from Windows.',
  opt:()=>S.vjLoops.length>0,enter:c=>{c.n=loopSig()},done:c=>loopSig()>c.n,at:'above'},
 {nc:1,when:()=>S.vjLoops.length>0,t:()=>layers()?'#vpDeck':'#loopGroups',title:'Play it',text:()=>layers()?'A slot plays one clip; a number above the slots plays its whole column.':'The loop plays behind the lyric.',
  act:()=>layers()?'Click a filled slot.':'Click the loop.',opt:playing,enter:c=>{if(layers())hitDeck(c);else c.p=playSig()},done:played,at:'above'},
 /* output */
 {t:viaMenu('window','Project Output'),title:'Put it on the big screen',text:'Project Output is the picture for the projector or TV.',
  act:()=>'Open <b>Output › Project Output</b>'+pk('output.project','Shift+F')+'. It opens full size: drag it to the projector, then come back here.',done:outOn,at:'right'},
 /* live */
 {when:hasSong,t:'.panel.songlines',also:'.stage',title:'Go live',text:'Click a slide to put it on the screen. The stage shows what the audience sees.',act:'Click a slide.',enter:hitLyric,done:wentLive},
 {when:hasSong,t:'.panel.songlines',title:'Next line',text:'The arrow keys work from anywhere, except while you type.',act:()=>'Press '+wkK('lyrics.next','↓')+'. '+wkK('lyrics.prev','↑')+' goes back.',enter:c=>{c.l=S.live},done:c=>S.live!==c.l},
 {t:'.lyrics-visibility',title:'Hide and show',text:'Hide the words between songs; the loop keeps playing. Your own stage still shows them faintly.',act:()=>'Press '+wkK('lyrics.hide','X')+', then '+wkK('lyrics.show','Z')+'.',...hideShow,at:'left'},
 {t:'#lyricPresets',title:'Pick a look',text:'One click restyles the lyric.',act:'Click a preset.',enter:c=>wkOn(c,'#lyricPresets','click',e=>{if(e.target.closest('.vp-pre-tile'))c.hit=true}),done:c=>!!c.hit},
 /* save */
 {when:hasSong,t:()=>curSong()||'#songs',also:'#songMenu',away:'#songMenu',title:'Save the song',text:'A <b>.vpsong</b> file keeps the lyrics, the look and the loops together.',act:'Right-click the song, then click <b>Save song</b>.',enter:c=>{c.n=wkCalls.song},done:c=>wkCalls.song>c.n},
 {when:hasSong,t:()=>curSong()||'#songs',also:'#songMenu',away:'#songMenu',title:'Save the lyrics',text:'A <b>.vplyrics</b> file is just the words, to share or edit.',act:'Right-click the song, then click <b>Save lyrics</b>.',enter:c=>{c.n=wkCalls.lyrics},done:c=>wkCalls.lyrics>c.n},
 {t:()=>pmOpen()?'#vpPM .vppm-win':'.vlib-btn',title:'Save the playlist',text:'A <b>.vplibrary</b> file holds the whole project: songs, loops and looks. Keep it as a backup or take it to another computer.',
  act:()=>pmOpen()?'Right-click your project, then click <b>Save Project to a File…</b>':'Open the Project Manager: click the books icon'+pk('project.manager','Shift+P')+'.',enter:c=>{c.n=wkCalls.playlist},done:c=>wkCalls.playlist>c.n,inside:{c:'tr',y:58}},
 {kind:'end',title:'You ran a whole song!',text:'Project, song, loop, output, keys, look and saving: that’s a service.<br><br>The <b>Full Walkthrough</b> covers every other feature, the same hands-on way.',enter:()=>{if(pmOpen())vpPlaylistManager.close()}}]}

function wkFull(){const ex=wkExample(),P='Playlists',G='Songs',D='Slides',L='The lyric look',V='VJ loops',U='Outputs',F='File manager',C='Control',H='Settings and help';return[
 {kind:'intro',title:'Full Walkthrough',text:'Every feature of vPresenter, chapter by chapter, and you try each one.<br><br><b>Skip chapter</b> jumps ahead; you can stop at any time.',enter:()=>{if(pmOpen())vpPlaylistManager.close()}},
 /* projects */
 {ch:P,t:'.vlib-btn',title:'The Project Manager',text:()=>'Every project in one place. '+wkK('project.manager','Shift+P')+' and File › Project Manager… open it too.',act:'Click the books icon.',done:pmOpen},
 {ch:P,when:pmOpen,t:'#vpPM input[placeholder^="Search"]',also:'#vpPM .vppm-win',title:'Search',text:'Finds a project by its name, or by a song inside it.',act:'Type in the search box.',done:()=>!!pmState().query,at:'below'},
 {ch:P,when:pmOpen,t:['#vpPM [data-view]','#vpPM .vppm-sort'],also:'#vpPM .vppm-win',title:'View and sort',text:()=>'Tiles or a list, sorted your way. '+wkKeys('Ctrl')+' + mouse wheel sizes the tiles.',act:'Switch to the other view.',enter:c=>{c.v=pmState().view},done:c=>pmState().view!==c.v,at:'below'},
 {ch:P,when:pmOpen,t:'#vpPM .vppm-win',title:'The project menu',text:'Right-click a project: <b>Open</b>, <b>Rename</b> (F2), <b>Duplicate</b> (Ctrl+D), <b>Save Project to a File…</b> (Ctrl+S), <b>Delete</b>.',act:'Right-click a project.',done:()=>wkShown(wq('.vp-menu')),inside:{c:'tr',y:58}},
 {ch:P,when:pmOpen,t:'#vpPM .vppm-foot',also:'#vpPM .vppm-win',title:'New, open, import',text:'<b>NEW PROJECT</b> asks for a name and a screen shape. <b>OPEN</b> or a double-click switches projects. <b>IMPORT…</b> loads a .vplibrary file.',act:'Press <kbd>Esc</kbd> until the manager closes.',done:()=>!pmOpen(),at:'above'},
 {ch:P,t:'.vlib-btn',also:'.vlib-pop',away:'.vlib-pop',title:'Quick switch',text:'Right-click the books icon for a short list: switch projects in one click.',act:'Right-click the books icon.',done:()=>wkShown(wq('.vlib-pop.open')),leave:()=>{try{vlibClosePanel()}catch(e){}}},
 {ch:P,t:()=>menuTop('file'),title:'The File menu',text:'Songs and projects in and out.',act:'Open the <b>File</b> menu.',done:()=>menuIs('file'),at:'right'},
 {ch:P,t:menuPanel,...inMenu('file'),title:'Import and save',text:'<b>Import</b>: songs (.vpsong), lyrics (.vplyrics) or projects (.vplibrary). <b>Save as..</b>: the open song. <b>Delete</b>: the song or the project.',act:'Point at <b>Import</b> to open its list.',done:subOpen,at:'right'},
 /* songs */
 {ch:G,t:['#librarySearch','#libraryResults.open'],title:'The song library',text:()=>libCount()+' songs built in. Search by title or by any line you remember; '+wkKeys('↓')+' and <kbd>Enter</kbd> work too.',act:findAct(ex),enter:focusSearch,done:edOpen},
 {ch:G,when:edOpen,t:'#modal .modal',title:'The song editor',text:'One line is one slide. <b>AUTO-SEPARATE</b> splits pasted verses into lines, <b>REMOVE MARKERS</b> deletes labels like CHORUS, <b>IMPORT .TXT</b> reads a text file.',act:'Click <b>SAVE AND EXIT</b> (or <b>CANCEL</b>).',done:()=>!edOpen()},
 {ch:G,t:'#new',title:'Write your own',text:'<b>＋ Add Songs</b> opens an empty editor: type or paste any lyrics.',act:()=>'Press '+wkK('song.new','Shift+D')+' (or click it), then <b>CANCEL</b>.',keep:c=>{if(edOpen())c.seen=true},done:c=>!!c.seen&&!edOpen()},
 {ch:G,t:['#loadSongsButton','#loadVPLyrics'],title:'Song files',text:'<b>⇧ Load Songs</b> brings in .vpsong files: lyrics, look and loops. <b>＋ Load .vplyrics</b> brings in the words only.'},
 {ch:G,t:'#songs',also:'#songMenu',away:'#songMenu',title:'The song menu',text:'Drag songs to change the order. Right-click one to <b>Save lyrics</b>, <b>Save song</b>, <b>Edit song</b> or <b>Delete song</b>.',act:'Right-click a song.',done:()=>wkShown(wq('#songMenu.open')),leave:()=>{try{closeSongMenu()}catch(e){}}},
 /* slides */
 {ch:D,when:hasSong,t:'.panel.songlines',also:'.stage',title:'Go live',text:'A click puts a slide on the output; the live one is lit.',act:'Click a slide.',enter:hitLyric,done:wentLive},
 {ch:D,when:hasSong,t:'.panel.songlines',title:'Move through the song',text:()=>wkK('lyrics.next','↓')+' next, '+wkK('lyrics.prev','↑')+' back. They work from anywhere except while you type.',act:()=>'Press '+wkK('lyrics.next','↓')+' twice.',enter:c=>{c.l=S.live},done:c=>Math.abs(S.live-c.l)>=2},
 {ch:D,when:hasSong,t:['#lyrTools','.panel.songlines'],title:'Select slides',text:()=>'Shift+click or Ctrl+click selects without going live; '+wkKeys('Ctrl+A')+' selects all. Copy, cut, paste or duplicate them here or with '+wkKeys('Ctrl+C Ctrl+X Ctrl+V Ctrl+D')+'; '+wkKeys('Ctrl+Z')+' undoes.',
  act:'Shift+click two slides.',done:()=>typeof lyrSel!=='undefined'&&lyrSel&&lyrSel.size>1,at:'left'},
 {ch:D,t:'#lyricViewToggle',title:'List or grid',text:'LIST shows lines of text; GRID shows small frames with each slide’s loop behind it.',act:'Switch to the other view.',enter:c=>{c.v=S.lyricView},done:c=>S.lyricView!==c.v,at:'left'},
 {ch:D,t:'.lyrics-visibility',title:'Hide and show',text:'The label says ON OUTPUT, HIDDEN, or WAIT during a transition. Hidden words stay on your own stage at 30%, so you can still place them. The <b>eye</b> icon shows them again by itself when you go to another lyric.',act:'Click <b>HIDE</b>, then <b>SHOW</b>.',...hideShow,at:'left'},
 {ch:D,t:'.stage',title:'The stage',text:()=>'Exactly what the output shows.'+(wkShown(wq('#vjStillMonitor'))?' Beside it: every VJ loop at a glance.':'')+' While Project Output is open, it shows the real output window.',at:'below'},
 {ch:D,t:'.panel.songlines',wide:1,title:'Keys for the service',text:()=>{let r=[['lyrics.next','Next slide','↓'],['lyrics.prev','Previous slide','↑'],['lyrics.show','Show the lyric','Z'],['lyrics.hide','Hide the lyric','X'],['lyrics.first','First slide'],['lyrics.last','Last slide'],['vj.transition.fade','Loop transition FADE / CUT / F-T-B','Q'],['output.project','Project Output','Shift+F'],['layout.toggle','SINGLE / LAYERS','Shift+L'],['project.manager','Project Manager','Shift+P']].filter(x=>wkK(x[0],x[2]));
  return 'Change any of them in Settings › Keyboard Settings'+pk('help.shortcuts','Shift+S')+'.<ul>'+r.map(x=>'<li><span>'+(x[0]==='vj.transition.fade'?wkK('vj.transition.fade','Q')+' '+wkK('vj.transition.cut','W')+' '+wkK('vj.transition.ftb','E'):wkK(x[0],x[2]))+'</span><span>'+x[1]+'</span></li>').join('')+'</ul>'},at:'left'},
 /* the lyric look */
 {ch:L,t:'#lyricPresets',title:'Style presets',text:'<b>Aa</b>: font, colour, glow and outline in one click. The square button shows big tiles, the last one folds them away. Each song keeps its own look.',act:'Click the <b>Aa</b> tab, then a preset.',
  enter:c=>wkOn(c,'#lyricPresets','click',e=>{if(e.target.closest('.vp-pre-tile')&&wq('#lyricPresets [data-pt=style].on'))c.hit=true}),done:c=>!!c.hit},
 {ch:L,t:'#lyricPresets',title:'Animation presets',text:'The next tab: how lines come in, move and go out. The star (My presets) keeps your own text looks and animations. In a medley, drag any preset onto a lyric: it is used from that lyric on.',act:'Click the animation tab, then a preset.',
  enter:c=>wkOn(c,'#lyricPresets','click',e=>{if(e.target.closest('.vp-pre-tile')&&wq('#lyricPresets [data-pt=motion].on'))c.hit=true}),done:c=>!!c.hit},
 {ch:L,t:'.position-setting',title:'Position and size',text:'X and Y move the lyric; SIZE scales it.',act:'Drag a slider, then click <b>CENTER POSITION</b>.',
  enter:c=>{wkOn(c,'.position-setting','input',()=>{c.m=true});wkOn(c,'.position-setting','click',e=>{if(c.m&&e.target.closest('#centerLyricPosition'))c.hit=true})},done:c=>!!c.hit},
 {ch:L,t:'#lyricMotionControls',title:'Transitions',text:'How a line comes in and goes out, how long it takes, all at once or word by word or letter by letter, and a slow zoom or a wave while it shows.',act:'Pick a different <b>IN</b> transition.',enter:c=>{c.v=S.style&&S.style.in},done:c=>!!S.style&&S.style.in!==c.v},
 {ch:L,t:()=>[wq('#font')?.closest('.setting'),wq('.style-tools')],title:'Font and colour',text:'Font, bold, italic, shadow and glow; a swatch, your own colour or a <b>GRADIENT</b>; the sliders set the glow, outline and shadow.',act:'Click a colour swatch (white puts it back).',enter:c=>{c.v=S.style&&S.style.color},done:c=>!!S.style&&S.style.color!==c.v},
 /* VJ loops */
 /* 2.0.1: LAYERS stays on in a project once chosen, so this step only explains it (no switch back and forth) */
 {ch:V,t:'.vp-layout-toggle',title:'SINGLE or LAYERS',text:'<b>SINGLE</b> plays one loop at a time. <b>LAYERS</b> stacks loops like a VJ mixer, with effects on its clips. A project starts in SINGLE; LAYERS asks first and then stays on in that project, so a service never flips between the two.',at:'above'},
 {ch:V,when:()=>!layers(),t:['#addloop','#addfolder','#loopGroups'],also:['.panel.controls','#vpFiles'],title:'Add loops',text:'<b>＋ ADD LOOP</b> adds videos, <b>▣ ADD FOLDER</b> a whole folder; or drag them in from the file manager or Windows.',act:'Add a loop.',opt:()=>S.vjLoops.length>0,enter:c=>{c.n=S.vjLoops.length},done:c=>S.vjLoops.length>c.n,at:'above'},
 {ch:V,when:()=>!layers()&&S.vjLoops.length>0,t:'#loopGroups',title:'Play a loop',text:'The transition below decides how it changes. Right-click a loop for more; drag loops to reorder them.',act:'Click a loop.',opt:playing,enter:c=>{c.p=playSig()},done:c=>playing()&&playSig()!==c.p,at:'above'},
 {ch:V,when:layers,t:'#vpDeck',also:['#vplPicker','#vpFiles'],away:'#vplPicker',title:'Fill a slot',text:'Each row is a layer (the top one is drawn on top), each column a scene. The <b>+</b> under a slot picks its loop; <b>ADD SOURCE…</b> there adds a camera, a screen, a window, NDI, a picture or a color. Or drop videos on it.',act:'Click <b>+</b> under a slot and pick a loop.',opt:()=>loopSig()>0,enter:c=>{c.n=loopSig()},done:c=>loopSig()>c.n,at:'above'},
 {ch:V,when:()=>layers()&&loopSig()>0,t:'#vpDeck .vpl-col',also:'#vpDeck',title:'Play a column',text:'A number plays its whole column; a slot plays just its clip.',act:()=>'Click a column number, or press '+wkK('layers.column.1','1')+'.',opt:playing,enter:hitDeck,done:played,at:'above'},
 {ch:V,when:layers,t:'#proPv',also:['#vpDeck','.stage'],title:'Preview first',text:()=>'Right-click a clip to see it in Preview only. '+wkK('pro.take','Space')+' sends it to Output with the chosen transition.',at:'right'},
 {ch:V,when:layers,t:'#vpClip',title:'Clip Settings',text:'Position, crop, color, mask, border and effects of the clip you clicked. The copy button gives them to other clips. Changes to what is playing wait in Preview until you send them, unless <b>EDIT LIVE</b> is on.',at:'left'},
 {ch:V,when:layers,t:'#vpInMode',also:'#vpDeck',title:'Input Mode',text:'Adds inputs over the layers, as in vMix: Preview and Output with a T-Bar between them, and 8 overlays. All layers together are one input.',at:'above'},
 {ch:V,t:'.dk-bar',title:'Your own layout',text:'Drag a panel by its tab to another place: beside a panel, or on it to share its place. Its <b>x</b> hides it; <b>Show › Show Layout</b> brings it back, or puts all in their first places (Reset Layout).',at:'right'},
 {ch:V,when:layers,t:()=>[...document.querySelectorAll('#vpDeck .vpl-head')].filter(wkShown)[0],title:'Layer controls',text:'<b>X</b> clears, <b>B</b> bypasses, <b>S</b> solos. The menu sets the blend mode, the slider the opacity. Double-click a name to rename it; right-click for more.',
  act:'Click <b>B</b> on a layer, then click it again.',enter:c=>{c.b=bypassSig()},keep:c=>{if(bypassSig()!==c.b)c.sw=true},done:c=>!!c.sw&&bypassSig()===c.b,pad:4},
 {ch:V,when:layers,t:'#vpDeck .vpl-corner',also:'#vpDeck .vpl-tools',title:'Deck tools',text:()=>'The two <b>+</b> buttons add a layer or a column, <b>X</b>'+pk('layers.clearAll','Shift+Del')+' stops everything. Under the layers: map keys, undo, redo and ↺, which puts the original order back.',
  act:'Click a <b>+</b> button, then undo it with ↶.',enter:c=>{c.n=deckSig()},keep:c=>{if(deckSig()!==c.n)c.add=true},done:c=>!!c.add&&deckSig()===c.n,at:'above'},
 {ch:V,t:['#transitions','#durationPresets'],title:'Loop transitions',text:()=>'How one loop changes to the next: <b>FADE</b>, <b>CUT</b> or <b>F-T-B</b> (through black), '+wkK('vj.transition.fade','Q')+' '+wkK('vj.transition.cut','W')+' '+wkK('vj.transition.ftb','E')+', and how long. Right-click a time to change it.',
  act:c=>'Pick another transition, then <b>'+wkEsc(c.v||'FADE')+'</b> again.',enter:c=>{c.v=S.transition},keep:c=>{if(S.transition!==c.v)c.sw=true},done:c=>!!c.sw&&S.transition===c.v,at:'above'},
 {ch:V,t:'.panel.songlines',also:()=>layers()?'#vpDeck':'#loopGroups',title:'Loops follow the lyrics',text:()=>(layers()?'Drag a clip or a column number':'Drag a loop')+' onto a slide: that slide brings its loop with it. A badge shows the link; its × removes it.',
  act:'Drag one onto a slide.',opt:()=>loopSig()===0,enter:c=>{c.n=linkCount()},done:c=>linkCount()>c.n,at:'left'},
 {ch:V,t:['#openVPCodec','#vpDeck .vpl-codec'],title:'VPCodec',text:'Turns MP4 and MOV videos into .vpc loops, which play smoothly with little work for the computer. It keeps converting while you work.'},
 /* outputs */
 {ch:U,t:()=>menuTop('window'),title:'The outputs',text:'Everything vPresenter sends out.',act:'Open the <b>Output</b> menu.',done:()=>menuIs('window'),at:'right'},
 {ch:U,t:menuItems('Project Output'),...inMenu('window'),title:'Project Output',text:()=>'The main output'+pk('output.project','Shift+F')+': double-click it for full screen. <b>…to Screen</b> sends it straight to a screen or LED wall, with no window to move.',at:'right'},
 {ch:U,t:menuItems('VJ Loop Output','Chroma Output'),...inMenu('window'),title:'Loops only, and keying',text:'<b>VJ Loop Output</b>: the loops without the lyric. <b>Chroma Output</b>: the lyric on a key colour for a vision mixer (the box beside it sets the colour).',at:'right'},
 {ch:U,t:viaMenu('window','Lyrics Output','Subtitle Output'),title:'For OBS and vMix',text:'<b>Lyrics Output</b> and <b>Subtitle Output</b> give a web address for a browser source: see-through, lyric only. The globe beside Project and VJ Loop Output does the same for them.',
  act:c=>c.seen?'Have a look, then close it.':'Open <b>Output › Lyrics Output</b>.',keep:c=>{if(dlgOpen('#overlayModal.open'))c.seen=true},done:c=>!!c.seen&&!dlgOpen('#overlayModal.open'),at:'right'},
 {ch:U,t:viaMenu('settings','Output Settings'),title:'Output size',text:'16:9, Square LED, portrait and more. Each project keeps its own.',
  act:c=>c.seen?'Have a look, then close it.':'Open <b>Settings › Output Settings</b>.',keep:c=>{if(dlgOpen('#outputSettingsDialog.open'))c.seen=true},done:c=>!!c.seen&&!dlgOpen('#outputSettingsDialog.open'),at:'right'},
 /* file manager */
 {ch:F,when:fmOn,t:'#vpFiles',title:'The file manager',text:'<b>DESKTOP</b>: your Desktop and every drive. The project’s tab: its own folder in vPresenter › Project, in your user folder. Drag videos from here onto a slot or the loops.',
  act:'Switch a side to icons, then back to the list.',enter:c=>{c.k=0;wkOn(c,'#vpFiles','click',e=>{if(e.target.closest('[data-view]'))c.k++})},done:c=>c.k>=2,at:'right'},
 {ch:F,when:fmOn,t:'#vpFiles .vpf-head',also:'#vpFiles',title:'Working with files',text:()=>'Undo and redo, one side or both. '+wkKeys('Ctrl')+' + mouse wheel sizes the icons; Delete sends to the Recycle Bin.',
  act:'Click the two-sides button twice.',enter:c=>{c.k=0;wkOn(c,'#vpFiles','click',e=>{if(e.target.closest('.vpf-both'))c.k++})},done:c=>c.k>=2,at:'right'},
 /* control */
 {ch:C,t:()=>menuTop('control'),title:'Control from a phone',text:'Phones on the same Wi-Fi run vPresenter, with a live preview.',act:'Open the <b>Control</b> menu.',done:()=>menuIs('control'),at:'right'},
 {ch:C,t:menuPanel,...inMenu('control'),title:'Wireless Control',text:'<b>Wireless Control…</b> turns it on and shows three links, one phone each: <b>Full Control</b>, <b>Lyric Control</b> (lyrics) and <b>VJ Loop Control</b> (loops). Each can also add and delete songs.',at:'right'},
 {ch:C,t:()=>kbOpen()?[]:viaMenu('settings','Keyboard Settings')(),title:'Your own keys',text:'Give any command your own key; keys already in use are marked.',
  act:c=>c.seen?'Close it with <kbd>Esc</kbd>.':'Press '+wkK('help.shortcuts','Shift+S')+', or open <b>Settings › Keyboard Settings</b>.',keep:c=>{if(kbOpen())c.seen=true},done:c=>!!c.seen&&!kbOpen(),at:'right'},
 {ch:C,t:menuItems('MIDI Shortcuts'),...inMenu('settings'),title:'MIDI',text:'Run commands from a MIDI controller; its faders move the layers’ opacity. <b>MIDI MAP MODE</b> learns each pad or fader as you touch it.',at:'right'},
 /* settings and help */
 {ch:H,t:()=>W&&W.ctx&&W.ctx.seen&&dlgOpen('#uiPop.open')?'#uiPop':viaMenu('settings','Themes','High-Performance')(),away:'#uiPop',title:'Themes and graphics',text:'<b>Themes</b>: Dark, Classic, Light or your own colour. <b>High-Performance Graphics</b> uses the faster graphics chip, on computers that have two.',
  act:c=>c.seen?'Try a look if you like, then click outside to close it.':'Open <b>Settings › Themes</b>.',keep:c=>{if(dlgOpen('#uiPop.open'))c.seen=true},done:c=>!!c.seen&&!dlgOpen('#uiPop.open'),at:'right'},
 {ch:H,t:viaMenu('show','Performance Check'),title:'Performance Check',text:'CPU, memory, graphics memory and frames per second, live.',act:c=>c.on?'Now turn it off the same way.':'Open <b>Show › Performance Check</b>.',keep:c=>{if(S.showPerf)c.on=true},done:c=>!!c.on&&!S.showPerf,at:'right'},
 {ch:H,t:()=>[menuPanel(),menuTop('walk')],...inMenu('help'),title:'Help',text:'<b>About vPresenter</b>, and <b>Check for Updates…</b>: vPresenter updates itself (or shows a new version first and asks: Settings › <b>Update Automatically</b>), and a pill in the title bar says when an update is ready. The <b>Walkthrough</b> menu runs these tours again.',at:'right'},
 {kind:'end',title:'That’s all of vPresenter',text:'You’ve tried every part of it. Both walkthroughs stay in the <b>Walkthrough</b> menu.'}]}
const WK_LISTS={basic:wkBasic,full:wkFull},WK_NAMES={basic:'Basic Walkthrough',full:'Full Walkthrough'};
/* drawn arrows and cross (text glyphs sit off-centre in the buttons) */
const WK_SVG={back:'<svg viewBox="0 0 8 12" aria-hidden="true"><path d="M6.5 1 1.5 6l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 next:'<svg viewBox="0 0 8 12" aria-hidden="true"><path d="M1.5 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 x:'<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2 2 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'};
const wkB=(a,label,main,arrow)=>'<button type="button" class="vpw-btn'+(main?' vpw-main':'')+'" data-a="'+a+'">'+(arrow==='back'?WK_SVG.back:'')+'<span>'+label+'</span>'+(arrow==='next'?WK_SVG.next:'')+'</button>';
const wkL=(a,label)=>'<button type="button" class="vpw-link" data-a="'+a+'">'+label+'</button>';

/* ---------- engine ---------- */
let wkRoot=null,wkDim=null,wkBlock=null,wkRing=null,wkCard=null,W=null,wkRaf=0,wkTick=0,wkCur=null,wkLast={};
function wkBuild(){wkRoot=document.createElement('div');wkRoot.id='vpWalk';
 wkRoot.innerHTML='<div class="vpw-dim"></div><div class="vpw-block"></div><div class="vpw-ring off"></div><div class="vpw-card vpw-init" role="dialog" aria-label="vPresenter walkthrough" aria-live="polite"></div>';
 document.body.append(wkRoot);[wkDim,wkBlock,wkRing,wkCard]=wkRoot.children;wkLast={};
 wkCard.addEventListener('mousedown',e=>e.preventDefault());/* never takes the focus (the lyric keys keep working) */
 wkCard.addEventListener('click',wkClick);
 wkCard.addEventListener('change',e=>{let b=e.target.closest('[data-start]');if(!b)return;let s=wkState();s.start=!b.checked;try{localStorage.setItem(WK_KEY,JSON.stringify(s))}catch(err){}});
 wkBlock.addEventListener('mousedown',e=>{e.preventDefault();wkNudge()});
 wkBlock.addEventListener('contextmenu',e=>e.preventDefault());
 /* files dragged over the guarded part are refused (never imported or opened by the window) */
 wkBlock.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='none'});
 wkBlock.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();wkNudge()})}
/* clicks on the card never reach the app: an open menu stays open, a context menu or the library list is not closed */
window.addEventListener('pointerdown',e=>{if(wkCard&&wkCard.contains(e.target))e.stopPropagation()},true);
function wkNudge(){for(const el of [wkRing,wkCard]){el.classList.remove('nudge');void el.offsetWidth;el.classList.add('nudge')}}
function wkStart(kind,auto){if(!WK_LISTS[kind])return;if(W)wkStop(null);
 try{sessionStorage.setItem(WK_RUN,'1')}catch(e){}
 try{vpMenuClose()}catch(e){}closeMenu();
 wkBuild();W={kind,auto:!!auto,steps:WK_LISTS[kind](),i:-1,ctx:null};wkCur=null;
 document.documentElement.classList.add('vpw-on');wkGo(0,1);
 if(!wkRaf)wkRaf=requestAnimationFrame(wkFrame);if(!wkTick)wkTick=setInterval(wkStep,120)}
function wkLeave(){if(!W||!W.ctx)return;let st=W.steps[W.i],c=W.ctx;W.ctx=null;(c.off||[]).forEach(f=>{try{f()}catch(e){}});if(st&&st.leave)try{st.leave(c)}catch(e){}}
const wkOk=st=>{try{return!st.when||!!st.when()}catch(e){return false}};
function wkDone(st,c){try{return st.done(c)}catch(e){return false}}
const wkOpt=st=>{try{return!!(st.opt&&st.opt())}catch(e){return false}};
function wkGo(i,dir){if(!W)return;let L=W.steps;wkLeave();
 while(i>=0&&i<L.length&&!wkOk(L[i]))i+=dir;
 if(i<0){i=0;while(i<L.length&&!wkOk(L[i]))i++}
 if(i>=L.length){wkStop('done');return}
 W.i=i;let st=L[i],c=W.ctx={};
 try{st.enter&&st.enter(c)}catch(e){console.warn('walkthrough',e)}
 /* a turn that is already done when the step starts (e.g. after Back) shows ✓ and waits for Next */
 if(st.done)c.was=wkDone(st,c)===true;
 let el=wkTargets(st)[0];if(el)wkReveal(el);
 wkPaint()}
function wkStep(){if(!W||!W.ctx)return;let st=W.steps[W.i],c=W.ctx;
 if(st.keep&&!(W.hold>Date.now()))try{st.keep(c)}catch(e){}
 if(!c.ok&&(typeof st.act==='function'||st.opt)){let a=wkAct(st,c);if(a!==c.actHtml||wkOpt(st)!==c.opt)wkPaint()}
 if(!st.done||c.ok)return;
 let d=wkDone(st,c);
 if(d==='back'){wkGo(W.i-1,-1);return}
 if(d===true&&!c.was){c.ok=true;wkPaint();setTimeout(()=>{if(W&&W.ctx===c)wkGo(W.i+1,1)},650)}
 else if(d!==true&&c.was){c.was=false;wkPaint()}}/* undone again: now it waits for the turn */
/* a key cap stays with its brackets: "(Shift+S)" never breaks after "(" */
const wkNw=h=>String(h).replace(/\((<kbd>[^<]*<\/kbd>(?:\s*<kbd>[^<]*<\/kbd>)*)\)/g,'<span class="vpw-nw">($1)</span>');
function wkAct(st,c){try{return wkNw(typeof st.act==='function'?st.act(c):st.act||'')}catch(e){return''}}
function wkText(st){try{return wkNw(typeof st.text==='function'?st.text():st.text||'')}catch(e){return''}}
/* the step number: counted steps only; a step marked nc shares the number of the step before it ('next': after it) */
function wkNum(L,i){const isC=x=>!!x&&!x.kind&&!x.nc;let counted=L.filter(isC),k=i;
 if(!isC(L[i])){let d=L[i].nc==='next'?1:-1;while(k>=0&&k<L.length&&!isC(L[k]))k+=d;if(!isC(L[k])){k=i;while(k>=0&&k<L.length&&!isC(L[k]))k-=d}}
 return[Math.max(1,counted.indexOf(L[k])+1),counted.length]}
function wkPaint(){if(!W||!W.ctx)return;let st=W.steps[W.i],c=W.ctx,L=W.steps,n=L.filter(wkOk).indexOf(st)+1,last=st.kind==='end';
 let chs=[...new Set(L.filter(s=>s.ch).map(s=>s.ch))],chNext=st.ch?L.slice(W.i+1).find(s=>s.ch&&s.ch!==st.ch&&wkOk(s)):null;
 let [num,tot]=wkNum(L,W.i),act=st.done?wkAct(st,c):'',ok=c.ok||c.was,opt=c.opt=wkOpt(st);c.actHtml=act;
 let h='<div class="vpw-head"><span class="vpw-k"><b>'+(st.ch?'Full':WK_NAMES[W.kind])+'</b>'+(st.ch?' · '+wkEsc(st.ch):'')+'</span>'+(st.kind?'':'<span class="vpw-n"'+(st.ch?' title="Chapter"':'')+'>'+(st.ch?(chs.indexOf(st.ch)+1)+' / '+chs.length:num+' / '+tot)+'</span>')+
  '<button type="button" class="vpw-x" data-a="skip" title="Skip the walkthrough" aria-label="Skip the walkthrough">'+WK_SVG.x+'</button></div>'+
  '<div class="vpw-prog"><i style="width:'+Math.round(100*W.i/Math.max(1,L.length-1))+'%"></i></div>'+
  '<h3>'+wkEsc(st.title)+'</h3><div class="vpw-text">'+wkText(st)+'</div>'+
  (st.kind==='intro'&&W.kind==='basic'?'<label class="vpw-start"><input type="checkbox" data-start'+(wkState().start===false?' checked':'')+'><span>Don’t show this when vPresenter opens</span></label>':'')+
  (st.done?'<div class="vpw-do'+(ok?' ok':'')+'"><i class="vpw-dot"></i><span>'+(ok?'<em>✓ Done</em>':'<em>Your turn</em>'+act)+'</span></div>':'')+'<div class="vpw-foot">';
 if(st.kind==='intro')h+=wkL('skip','Skip walkthrough')+'<span class="vpw-sp"></span><span class="vpw-btns">'+wkB('next','Start',1,'next');
 else if(last&&W.kind==='basic')h+=wkB('back','Back',0,'back')+'<span class="vpw-sp"></span><span class="vpw-btns">'+wkB('finish','Not now')+wkB('full','Full Walkthrough',1,'next');
 else if(last)h+=wkB('back','Back',0,'back')+'<span class="vpw-sp"></span><span class="vpw-btns">'+wkB('finish','Finish',1);
 else h+=wkL('skip','Skip walkthrough')+(chNext?wkL('chapter','Skip chapter'):'')+'<span class="vpw-sp"></span><span class="vpw-btns">'+
  (n>1?wkB('back','Back',0,'back'):'')+(st.done&&!ok&&!opt?wkB('next','Skip step',0):wkB('next','Next',1,'next'));
 wkCard.innerHTML=h+'</span></div>';wkCard.style.width='';wkCard.classList.remove('vpw-narrow');wkLast.nat=0;wkCard.classList.toggle('center',!!st.kind);wkCard.classList.toggle('wide',!!st.wide);wkLast.card=null;
 wkCard.dataset.step=W.kind+':'+W.i;wkCard.dataset.ok=ok?'1':''}
function wkClick(e){let b=e.target.closest('[data-a]');if(!b||!W)return;let a=b.dataset.a,st=W.steps[W.i];W.hold=Date.now()+300;
 if(a==='next')wkGo(W.i+1,1);
 else if(a==='back')wkGo(W.i-1,-1);
 else if(a==='chapter'){let j=W.steps.findIndex((s,k)=>k>W.i&&s.ch&&s.ch!==st.ch);wkGo(j<0?W.steps.length-1:j,1)}
 else if(a==='skip'){let k=W.kind;wkStop('skipped');if(k==='basic')try{msg('The walkthrough is in the Walkthrough menu whenever you want it.')}catch(e){}}
 else if(a==='finish'){let k=W.kind;wkStop('done');if(k==='basic')try{msg('The Full Walkthrough is in the Walkthrough menu whenever you want it.')}catch(e){}}
 else if(a==='full'){wkStop('done');wkStart('full')}}
function wkStop(result){if(!W)return;let k=W.kind;wkLeave();W=null;if(result)wkMark(k,result);
 cancelAnimationFrame(wkRaf);wkRaf=0;clearInterval(wkTick);wkTick=0;document.documentElement.classList.remove('vpw-on');
 let r=wkRoot;wkRoot=wkDim=wkBlock=wkRing=wkCard=null;if(r){r.classList.add('vpw-out');setTimeout(()=>r.remove(),260)}}
/* the spotlight: rounded holes cut out of a full-window layer, even-odd (holes that overlap are merged first) */
function wkMerge(boxes){let a=boxes.filter(Boolean).map(b=>({...b})),hit=(p,q)=>p.l<q.r&&q.l<p.r&&p.t<q.b&&q.t<p.b;
 for(let again=true;again;){again=false;for(let i=0;i<a.length&&!again;i++)for(let j=i+1;j<a.length;j++)if(hit(a[i],a[j])){let p=a[i],q=a[j];a[i]={l:Math.min(p.l,q.l),t:Math.min(p.t,q.t),r:Math.max(p.r,q.r),b:Math.max(p.b,q.b)};a.splice(j,1);again=true;break}}
 return a}
function wkPath(holes){let w=innerWidth,h=innerHeight,p='M0 0H'+w+'V'+h+'H0Z';const f=v=>Math.round(v*10)/10;
 for(const r of wkMerge(holes)){let x=r.l,y=r.t,W2=r.r-r.l,H2=r.b-r.t,c=Math.max(0,Math.min(9,W2/2,H2/2));
  p+='M'+f(x+c)+' '+f(y)+'H'+f(x+W2-c)+'A'+f(c)+' '+f(c)+' 0 0 1 '+f(x+W2)+' '+f(y+c)+'V'+f(y+H2-c)+'A'+f(c)+' '+f(c)+' 0 0 1 '+f(x+W2-c)+' '+f(y+H2)+'H'+f(x+c)+'A'+f(c)+' '+f(c)+' 0 0 1 '+f(x)+' '+f(y+H2-c)+'V'+f(y+c)+'A'+f(c)+' '+f(c)+' 0 0 1 '+f(x+c)+' '+f(y)+'Z'}
 return 'path(evenodd, "'+p+'")'}
/* the window's own minimize / maximize / close (not the menu titles, which are .vpm-x too) */
const wkWinBtns=()=>wkUnion([...document.querySelectorAll('.vpm-x:not(.vpm-title)')].filter(wkShown));
function wkSet(el,prop,v){if(wkLast[prop+el.className.split(' ')[0]]===v)return;wkLast[prop+el.className.split(' ')[0]]=v;el.style[prop]=v}
const wkPad=(b,p)=>b&&{l:Math.max(0,b.l-p),t:Math.max(0,b.t-p),r:Math.min(innerWidth,b.r+p),b:Math.min(innerHeight,b.b+p)};
function wkFrame(){wkRaf=0;if(!W||!wkRoot)return;wkRaf=requestAnimationFrame(wkFrame);
 let st=W.steps[W.i];if(!st)return;
 let els=wkTargets(st),goal=els.length?wkPad(wkUnion(els),st.pad??6):null,mode;
 let also=wkEls(st.also).filter(e=>!els.includes(e)).map(e=>wkPad(wkBox(e),2)).filter(Boolean);
 if(st.kind)mode='center';else if(wkForeign(els.concat(wkEls(st.also))))mode='lift';else if(goal)mode='spot';else mode='free';
 let cx=innerWidth/2,cy=innerHeight/2;
 if(mode==='spot'){if(!wkCur)wkCur={l:cx,t:cy,r:cx,b:cy};for(const q of ['l','t','r','b']){let d=goal[q]-wkCur[q];wkCur[q]=Math.abs(d)<.4?goal[q]:wkCur[q]+d*.24}}
 else if(mode==='center')wkCur={l:cx,t:cy,r:cx,b:cy};
 let win=wkWinBtns();
 wkSet(wkDim,'clipPath',mode==='spot'?wkPath([wkCur,...also]):'none');
 wkDim.classList.toggle('off',mode==='lift'||mode==='free');
 wkSet(wkBlock,'clipPath',wkPath(mode==='spot'?[goal,win,...also]:[win]));
 wkBlock.classList.toggle('off',mode==='lift'||mode==='free');
 wkRing.classList.toggle('off',mode!=='spot');
 if(mode==='spot')wkSet(wkRing,'transform','translate('+Math.round(wkCur.l)+'px,'+Math.round(wkCur.t)+'px)'),wkSet(wkRing,'width',Math.round(wkCur.r-wkCur.l)+'px'),wkSet(wkRing,'height',Math.round(wkCur.b-wkCur.t)+'px');
 /* the card keeps clear of the step's popups and of open menus (both sit above it) */
 let aw=goal?wkEls(st.away).concat([...document.querySelectorAll('.vpm-layer .vpm-panel')].filter(wkShown)).map(wkBox).filter(Boolean):[];
 wkPlace(st,mode,aw.length?aw.reduce((u,b)=>({l:Math.min(u.l,b.l),t:Math.min(u.t,b.t),r:Math.max(u.r,b.r),b:Math.max(u.b,b.b)}),goal):goal,aw,goal)}
/* the card: beside the lit part (st.at first, then right, left, below, above), never over it when it fits */
function wkPlace(st,mode,g,aw,goal){aw=aw||[];let W2=innerWidth,H2=innerHeight,m=12,gap=16,top0=44,x,y;
 /* the sides are tried at the card's own width (wkLast.nat while it is narrowed) */
 let cw=wkLast.nat||wkCard.offsetWidth,ch=wkCard.offsetHeight;
 const clampX=v=>Math.max(m,Math.min(W2-cw-m,v)),clampY=v=>Math.max(top0,Math.min(H2-ch-m,v));
 const narrow=w=>{if(w){if(!wkLast.nat)wkLast.nat=wkCard.offsetWidth;if(wkCard.style.width!==w+'px'){wkCard.style.width=w+'px';wkCard.classList.add('vpw-narrow')}cw=wkCard.offsetWidth;ch=wkCard.offsetHeight}
  else if(wkLast.nat){wkCard.style.width='';wkCard.classList.remove('vpw-narrow');wkLast.nat=0;cw=wkCard.offsetWidth;ch=wkCard.offsetHeight}};
 if(mode==='center'||(mode==='free'&&!g)){narrow(0);x=(W2-cw)/2;y=mode==='center'?(H2-ch)/2:H2-ch-40}
 else if(mode==='lift'){narrow(0);x=m+4;y=H2-ch-m-4}
 else{const side=()=>({right:[g.r+gap,clampY((g.t+g.b)/2-ch/2),g.r+gap+cw<=W2-m],left:[g.l-gap-cw,clampY((g.t+g.b)/2-ch/2),g.l-gap-cw>=m],
   below:[clampX((g.l+g.r)/2-cw/2),g.b+gap,g.b+gap+ch<=H2-m],above:[clampX((g.l+g.r)/2-cw/2),g.t-gap-ch,g.t-gap-ch>=top0]});
  let o=side(),pick=[st.at,'right','left','below','above'].filter(Boolean).find(s=>o[s][2]);
  if(pick)narrow(0);
  else{/* no room for the whole card: a narrower one (at least 300 px) beside the lit part, before going over it */
   let ra=W2-m-(g.r+gap),la=g.l-gap-m,best=Math.floor(Math.max(ra,la));
   if(best>=300){narrow(best);o=side();pick=ra>=la?'right':'left';o[pick][0]=pick==='right'?g.r+gap:g.l-gap-cw}else narrow(0)}
  /* still no room: inside the lit part, in the corner the step names (default bottom right) */
  let ins=st.inside||{c:'br'};
  const corner=c=>[c[1]==='l'?clampX(g.l+14):clampX(g.r-cw-14),c[0]==='t'?clampY(g.t+(ins.y||14)):clampY(g.b-ch-14)],
   covers=p=>aw.some(b=>p[0]<b.r&&p[0]+cw>b.l&&p[1]<b.b&&p[1]+ch>b.t);
  /* over the lit part, the first corner that leaves its popups (a menu, a picker) uncovered */
  if(pick){x=o[pick][0];y=o[pick][1]}else{let p=[ins.c,'bl','br','tl','tr'].map(corner).find(p=>!covers(p));
   /* every corner covers a popup (one in the middle of the lit part): the free place nearest the lit part that covers least of it */
   if(!p&&aw.length){const gb=goal||g,over=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
    const gx=(gb.l+gb.r)/2,gy=(gb.t+gb.b)/2;let best=1/0;
    for(let yy=top0;yy<=H2-ch-m;yy+=24)for(let xx=m;xx<=W2-cw-m;xx+=24){let r={l:xx,t:yy,r:xx+cw,b:yy+ch};
     let sc=aw.reduce((a,b)=>a+over(r,b),0)*1000+over(r,gb)+10*Math.hypot(xx+cw/2-gx,yy+ch/2-gy);if(sc<best){best=sc;p=[xx,yy]}}}
   p=p||corner(ins.c);x=p[0];y=p[1]}}
 let key=Math.round(x)+','+Math.round(y);if(wkLast.card===key)return;wkLast.card=key;wkCard.style.left=Math.round(x)+'px';wkCard.style.top=Math.round(y)+'px';
 /* the first place is taken at once (it may start while the window is still hidden behind the splash), later ones glide */
 if(wkCard.classList.contains('vpw-init')){let el=wkCard;requestAnimationFrame(()=>el.classList.remove('vpw-init'))}}
addEventListener('resize',()=>{if(W)wkLast.card=null});

/* ---------- start ---------- */
window.vpWalkthrough={start:k=>wkStart(k==='full'?'full':'basic'),stop:()=>wkStop(null),
 state:()=>({...wkState(),running:W?W.kind:null,step:W?W.i:-1,id:W?W.kind+':'+W.i:'',title:W&&W.steps[W.i]?W.steps[W.i].title:'',ok:!!(W&&W.ctx&&(W.ctx.ok||W.ctx.was)),
  steps:W?W.steps.length:0,mode:wkRoot?(wkRing&&!wkRing.classList.contains('off')?'spot':wkDim&&wkDim.classList.contains('off')?'lift':'dim'):''})};
let first=true;try{first=!sessionStorage.getItem(WK_RUN)}catch(e){}
/* Basic starts at each start of the app (not after a reload) until it is finished, unless its welcome card's box is ticked */
let ws0=wkState();if(first&&ws0.basic!=='done'&&ws0.start!==false)setTimeout(()=>{if(!W)wkStart('basic',true)},400);
})();
