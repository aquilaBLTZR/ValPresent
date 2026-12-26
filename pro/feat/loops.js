/* ===== 1.4.1: VJ loop tools. Up to 50 loops per song. Ctrl+click / Shift+click / right-click select several (like lyrics),
   right-click menu: delete the selected loops, select all, delete all. Drag loops to change their order (a selection moves together;
   dropping on a lyric still assigns the loop to it). ===== */
let vpLoopSel=new Set(),vpLoopAnchor=null;
function vpLiveLoopId(){return(outputConnected&&!isOutputWindow?S.vjLoops[S.liveLoop-1]?.id:vjPendingId||activeVJId()||S.vjLoops[S.liveLoop-1]?.id)||null}
function vpPaintLoopSel(){for(const id of[...vpLoopSel])if(!S.vjLoops.some(l=>l.id===id))vpLoopSel.delete(id);all('#loopGroups .loop').forEach(b=>{let l=S.vjLoops[+b.dataset.loop-1];b.classList.toggle('sel',!!l&&vpLoopSel.has(l.id))});let c=$('#loopGroups .vp-loop-selinfo');if(c)c.textContent=vpLoopSel.size?vpLoopSel.size+' selected':''}
async function vpDeleteLoops(ids,ask=true){ids=ids.filter(id=>S.vjLoops.some(l=>l.id===id));if(!ids.length)return false;let n=ids.length,everything=n===S.vjLoops.length;
 if(ask&&!(await vpConfirm(everything?'Delete all VJ loops?':'Delete '+n+' VJ loop'+(n>1?'s':'')+'?',(everything?'Every VJ loop is removed from this song.':'The selected loop'+(n>1?'s are':' is')+' removed from this song.')+' Videos that other songs use are kept.','DELETE')))return false;
 let liveId=vpLiveLoopId(),gone=ids.includes(liveId)||(vjPendingId&&ids.includes(vjPendingId));
 if(gone)stopVJPlayback();S.vjLoops=S.vjLoops.filter(l=>!ids.includes(l.id));S.liveLoop=!gone&&liveId?(S.vjLoops.findIndex(l=>l.id===liveId)+1||null):null;ids.forEach(id=>vpLoopSel.delete(id));
 window.vpLayersForget?.(ids);renderLoops();if(typeof decorateLyrics==='function')decorateLyrics();save();
 for(const id of ids)if(!mediaIsReferenced(id)){try{await deleteVJMedia(id)}catch(e){}}msg(everything?'All VJ loops deleted':n+' VJ loop'+(n>1?'s':'')+' deleted');return true}
function vpMoveLoops(ids,to){let liveId=S.vjLoops[S.liveLoop-1]?.id,moving=S.vjLoops.filter(l=>ids.includes(l.id)),rest=[],at=to;if(!moving.length)return;S.vjLoops.forEach((l,i)=>{if(ids.includes(l.id)){if(i<to)at--}else rest.push(l)});at=Math.max(0,Math.min(rest.length,at));rest.splice(at,0,...moving);if(rest.every((l,i)=>l===S.vjLoops[i]))return;S.vjLoops=rest;if(liveId)S.liveLoop=S.vjLoops.findIndex(l=>l.id===liveId)+1||null;renderLoops();if(typeof decorateLyrics==='function')decorateLyrics();save();msg(moving.length>1?moving.length+' VJ loops moved':'VJ loop moved to '+(S.vjLoops.indexOf(moving[0])+1))}
(function(){
 let base=window.renderLoops;window.renderLoops=function(){base.apply(this,arguments);if(!VP141.ui)return;all('#loopGroups .loop').forEach(b=>{let n=+b.dataset.loop,l=S.vjLoops[n-1];if(!l)return;b.dataset.id=l.id;b.title=n+' · '+l.name+' — click to play · drag to reorder or onto a lyric · right-click for more'});let t=$('#loopGroups .loop-group-title');if(t&&!t.querySelector('.vp-loop-selinfo')){let s=document.createElement('em');s.className='vp-loop-selinfo';t.querySelector('span')?.before(s)}vpPaintLoopSel()};
 if(!VP141.ui){return}
 let panel=$('.panel.controls'),grid=()=>$('#loopGroups');
 const tileOf=e=>e.target.closest?.('#loopGroups .loop');
 function selectAt(b,e){let n=+b.dataset.loop,l=S.vjLoops[n-1];if(!l)return;if(e.shiftKey&&vpLoopAnchor){let a=S.vjLoops.findIndex(x=>x.id===vpLoopAnchor);if(a<0)a=n-1;let lo=Math.min(a,n-1),hi=Math.max(a,n-1);vpLoopSel=new Set(S.vjLoops.slice(lo,hi+1).map(x=>x.id))}else if(e.ctrlKey||e.metaKey){vpLoopSel.has(l.id)?vpLoopSel.delete(l.id):vpLoopSel.add(l.id);vpLoopAnchor=l.id}else if(!(vpLoopSel.has(l.id)&&vpLoopSel.size>1)){vpLoopSel=new Set([l.id]);vpLoopAnchor=l.id}vpPaintLoopSel()}
 panel.addEventListener('click',e=>{let b=tileOf(e);if(!b)return;if(e.ctrlKey||e.metaKey||e.shiftKey){e.preventDefault();e.stopPropagation();selectAt(b,e)}else if(vpLoopSel.size){vpLoopSel.clear();vpPaintLoopSel()}},true);
 panel.addEventListener('pointerdown',e=>{if(e.button!==2)return;let b=tileOf(e);if(b)selectAt(b,e)},true);
 panel.addEventListener('contextmenu',e=>{if(!e.target.closest('#loopGroups'))return;e.preventDefault();e.stopPropagation();let b=tileOf(e),n=vpLoopSel.size,ids=[...vpLoopSel];
  if(!b&&n===0)ids=[];let items=[];
  if(b||n){let one=n<=1,l=one?S.vjLoops[+(b?.dataset.loop||0)-1]:null;items.push({label:one?'Play VJ loop '+(b?.dataset.loop||''):'Play first selected',act:()=>changeVJLoop(S.vjLoops.findIndex(x=>x.id===(one&&l?l.id:ids[0]))+1),disabled:!b&&!n});
   items.push({label:one?'Delete VJ loop':'Delete '+n+' selected VJ loops',danger:true,act:()=>vpDeleteLoops(one&&l?[l.id]:ids,!one)});
   if(n>1)items.push({label:'Move selected to the start',act:()=>vpMoveLoops(ids,0)},{label:'Move selected to the end',act:()=>vpMoveLoops(ids,S.vjLoops.length)});items.push({sep:true})}
  items.push({label:'Select all VJ loops',act:()=>{vpLoopSel=new Set(S.vjLoops.map(l=>l.id));vpPaintLoopSel()},disabled:!S.vjLoops.length});
  if(vpLoopSel.size)items.push({label:'Clear selection',hint:'Esc',act:()=>{vpLoopSel.clear();vpPaintLoopSel()}});
  items.push({sep:true},{label:'Delete all VJ loops…',danger:true,disabled:!S.vjLoops.length,act:()=>vpDeleteLoops(S.vjLoops.map(l=>l.id))});
  vpMenu(e.clientX,e.clientY,items)},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&vpLoopSel.size&&!document.querySelector('.modalbg.open,.vp-dlg-bg.open,#vpMenu,.vp-confirm-bg,.vp-keys-bg.open')){vpLoopSel.clear();vpPaintLoopSel()}},true);
 /* reorder by dragging (the 1.3.3 drag onto lyrics keeps working) */
 let dragIds=null;
 document.addEventListener('dragstart',e=>{let b=tileOf(e);if(!b)return;let l=S.vjLoops[+b.dataset.loop-1];if(!l)return;dragIds=vpLoopSel.has(l.id)&&vpLoopSel.size>1?S.vjLoops.filter(x=>vpLoopSel.has(x.id)).map(x=>x.id):[l.id];VP141.dragLoops=dragIds;try{e.dataTransfer.effectAllowed='copyMove'}catch(err){}if(dragIds.length>1){let g=document.createElement('div');g.className='vp-drag-count';g.textContent=dragIds.length+' loops';document.body.append(g);try{e.dataTransfer.setDragImage(g,20,14)}catch(err){}setTimeout(()=>g.remove(),0)}});
 const clearMarks=()=>all('#loopGroups .drop-before,#loopGroups .drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));
 function dropIndex(e){let tiles=all('#loopGroups .loop');if(!tiles.length)return{at:0};let b=tileOf(e);if(b){let r=b.getBoundingClientRect(),after=e.clientX>r.left+r.width/2;return{at:+b.dataset.loop-1+(after?1:0),tile:b,after}}let last=tiles[tiles.length-1];return{at:S.vjLoops.length,tile:last,after:true}}
 panel.addEventListener('dragover',e=>{if(!dragIds||!e.target.closest('#loopGroups'))return;e.preventDefault();e.dataTransfer.dropEffect='move';clearMarks();let d=dropIndex(e);if(d.tile)d.tile.classList.add(d.after?'drop-after':'drop-before')});
 panel.addEventListener('dragleave',e=>{if(!e.relatedTarget||!panel.contains(e.relatedTarget))clearMarks()});
 panel.addEventListener('drop',e=>{if(!dragIds||!e.target.closest('#loopGroups'))return;e.preventDefault();e.stopPropagation();let d=dropIndex(e),ids=dragIds;clearMarks();dragIds=null;VP141.dragLoops=null;vpMoveLoops(ids,d.at);document.dispatchEvent(new DragEvent('dragend'))});
 document.addEventListener('dragend',()=>{dragIds=null;VP141.dragLoops=null;clearMarks()});
 renderLoops()})();
