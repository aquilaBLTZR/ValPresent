/* ===== 1.4.1: icons instead of text on the header and lyric-list tools (SHOW / HIDE keep their words). Names stay in the
   tooltips and aria-labels; the keyboard module adds the current shortcut to each tooltip. ===== */
const VP_ICON_BUTTONS=[['#projectOutput','output','Project Output','output.project'],['#outputSettings','settings','Output settings','output.settings'],['#overlayOutput','overlay','Overlay output for OBS / vMix','output.overlay'],['#chromaGothamToggle','gotham','Gotham font and fade-only motion on the overlay',null],['#openShortcuts','keyboard','Keyboard shortcuts','help.shortcuts'],
 ['#lyrTools [data-a="copy"]','copy','Copy selected lyrics',null,'Ctrl+C'],['#lyrTools [data-a="cut"]','cut','Cut selected lyrics',null,'Ctrl+X'],['#lyrTools [data-a="paste"]','paste','Paste lyrics',null,'Ctrl+V'],['#lyrTools [data-a="dup"]','duplicate','Duplicate selected lyrics',null,'Ctrl+D'],
 ['#lyricViewToggle [data-view="list"]','list','List view',null],['#lyricViewToggle [data-view="grid"]','grid','Grid view (frame stills)',null]];
function vpIconTitles(){VP_ICON_BUTTONS.forEach(([sel,,label,cmd,fixed])=>{let b=document.querySelector(sel);if(!b)return;let k=cmd&&window.vpKeyLabel?vpKeyLabel(cmd):fixed||'';if(sel==='#overlayOutput'&&overlayStatus?.clients)label+=' · '+overlayStatus.clients+' connected';b.title=label+(k?' ('+k+')':'');b.setAttribute('aria-label',label)})}
(function(){if(!VP141.ui)return;
 VP_ICON_BUTTONS.forEach(([sel,icon])=>{let b=document.querySelector(sel);if(!b)return;let keep=b.querySelector('.ov-dot');b.innerHTML=vpIcon(icon,17);if(keep)b.append(keep);b.classList.add('vp-icon-btn')});
 document.querySelector('.top-actions')?.classList.add('vp-icon-row');
 let ro=window.renderOverlayStatus;if(typeof ro==='function')window.renderOverlayStatus=function(){ro.apply(this,arguments);vpIconTitles()};
 vpIconTitles()})();
