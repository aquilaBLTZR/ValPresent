/* ===== 1.4.2: song files. A .vpsong carries every setting the song has: its look (and the preset it matches), the
   transitions, reveal and speed, the VJ loops with their groups, lyric links to loops and to layer columns, the layer
   composition and now also the VJ layout it was made in (SINGLE / LAYERS: loading a LAYERS song into a SINGLE playlist asks
   to switch the playlist to LAYERS, which then stays on: 2.0.1).
   A .vplyrics carries the lyrics with their look and animation (transition in / out, reveal, speed, movement), and now
   also names the look and motion presets they match. Both stay format version 1, so 1.4.1 still loads them. ===== */
function vpsPresetNames(style){let keep=S.style,out={look:null,motion:null};try{S.style={...DEFAULT_STYLE,...(style||{})};
  let a=typeof VP_STYLE_PRESETS!=='undefined'?VP_STYLE_PRESETS.find(vpStyleMatches):null,b=typeof VP_MOTION_PRESETS!=='undefined'?VP_MOTION_PRESETS.find(vpMotionMatches):null;out.look=a?a[0]:null;out.motion=b?b[0]:null}catch(e){}finally{S.style=keep}return out}
const vpsAnim=st=>({in:st.in,revealIn:st.revealIn,inDur:st.inDur,out:st.out,revealOut:st.revealOut,outDur:st.outDur,movement:st.movement,movDur:st.movDur,movSpeed:st.movSpeed});
(function(){if(!VP141.ui)return;
 /* the song remembers the layout and the presets it matches */
 let pss=window.persistSongSettings;window.persistSongSettings=function(){let r=pss.apply(this,arguments),c=song();if(c&&c.settings){c.settings.layout=S.vjLayout==='layers'?'layers':'single';c.settings.preset=vpsPresetNames(c.settings.style)/* the song's own look, not a lyric's (2.0.16) */}return r};
 let ssi=window.safeImportedSongSettings,lastLayout=null;window.safeImportedSongSettings=function(raw,idMap){let out=ssi.apply(this,arguments);if(raw&&(raw.layout==='layers'||raw.layout==='single'))out.layout=lastLayout=raw.layout;let p=raw&&raw.preset;if(p&&typeof p==='object')out.preset={look:typeof p.look==='string'?p.look.slice(0,80):null,motion:typeof p.motion==='string'?p.motion.slice(0,80):null};return out};
 /* loading a .vpsong opens it in the layout it was made in (read while the file is checked: loading saves the song once,
    which writes the layout that is on at that moment into it) */
 let isp=window.importSongPackage;window.importSongPackage=async function(){lastLayout=null;let data=await isp.apply(this,arguments);try{let l=lastLayout;/* 2.0.1: the playlist keeps its layout: a song made in LAYERS asks to switch this playlist (LAYERS stays on);
    a SINGLE song in a LAYERS playlist plays in LAYERS */if(l==='layers'&&window.vpLayers&&!vpLayers.on())vpLayers.want('layers').then(ok=>{if(ok)save()})}catch(e){}finally{lastLayout=null}return data};
 /* .vplyrics: the same file as before, plus the preset names and the animation spelled out */
 window.exportLyrics=async function(index){let item=S.songs[index];if(!item)throw new Error('That song is no longer in the playlist.');if(index===S.song)save();item=S.songs[index];
  let style={...DEFAULT_STYLE,...(JSON.parse(JSON.stringify(item.settings&&item.settings.style||{})))},names=vpsPresetNames(style),file=vplyricsName(item.name);
  let manifest={format:'VPresentLyrics',version:1,app:VP_VERSION,song:{name:item.name,lines:item.lines.slice()},lyricsSettings:{style,position:{x:style.x,y:style.y,size:style.size},preset:names,animation:vpsAnim(style),...(item.settings&&item.settings.lyricLooks?{looks:JSON.parse(JSON.stringify(item.settings.lyricLooks))}:{})},exportedAt:new Date().toISOString()};
  downloadBlob(new Blob([JSON.stringify(manifest,null,2)],{type:'application/vnd.vpresent.lyrics+json'}),file);
  msg('Lyrics saved as '+file+(names.look||names.motion?' (look: '+(names.look||'custom')+', animation: '+(names.motion||'custom')+')':''))};
 /* loading: the animation block fills in anything the style lacks (hand-made files); the message names the presets */
 let ilp=window.importLyricsPackage;window.importLyricsPackage=async function(file){let args=[...arguments];
  try{if(file&&file.size<=8*1024*1024&&/\.vplyrics$/i.test(file.name)){let d=JSON.parse(await file.text()),a=d&&d.lyricsSettings&&d.lyricsSettings.animation;
    if(a&&typeof a==='object'){d.lyricsSettings.style={...a,...(d.lyricsSettings.style||{})};args[0]=new File([JSON.stringify(d)],file.name,{type:file.type||'application/json'})}}}catch(e){}
  let r=await ilp.apply(this,args),n=vpsPresetNames(song()?.settings?.style||S.style);msg('Lyrics loaded with their look ('+(n.look||'custom')+') and animation ('+(n.motion||'custom')+'). No VJ loops were imported.');return r};
})();
