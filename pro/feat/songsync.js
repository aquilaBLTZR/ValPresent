/* ===== 3.0: new songs from DHPrompter in the song search (electron/dhprompter.cjs reads them, after a sign-in there) =====
   They join libraryEntries by title: a new one is added, one with other words takes the place of the old. Songs already in a
   playlist are never touched. Settings > DHPrompter Songs…: sign in, check now, sign out. */
window.vpSongs=(function(){
 const D=window.vpDesktop?.songs;if(!D)return null;
 let st={},had=-1;const key=t=>String(t).toUpperCase();
 async function merge(){let list=await D.list();if(!Array.isArray(list)||!list.length)return;let at=new Map(libraryEntries.map((e,i)=>[key(e.title),i]));
  for(const x of list){if(typeof x?.title!=='string'||!Array.isArray(x.lines))continue;let i=at.get(key(x.title));if(i===undefined){at.set(key(x.title),libraryEntries.length);libraryEntries.push(x)}else libraryEntries[i]=x}
  libraryTexts=null;vpMulti.fresh()}
 const text=()=>st.signing?'Sign in in the DHPrompter window.':st.busy?'Checking for new songs…':st.error==='offline'?'DHPrompter could not be reached. vPresenter tries again by itself.':st.error==='late'?'DHPrompter did not answer. vPresenter tries again by itself.':st.error?'DHPrompter signed this computer out. Sign in again for new songs.':
  !st.on?'Sign in with your DHPrompter account once. New songs there then appear in the song search by themselves.':'Signed in. New songs appear in the song search by themselves.';
 function paint(){let m=document.getElementById('vpmSongs');if(!m)return;m.querySelector('.vps-say').textContent=text();
  m.querySelector('.vpm-dim').textContent=st.at?'Last checked '+new Date(st.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+' · '+(st.count===1?'1 song':(st.count||0)+' songs')+' newer than this version of vPresenter':'';
  let on=st.on&&!st.signing;m.querySelector('[data-a=in]').hidden=on;m.querySelector('[data-a=check]').hidden=m.querySelector('[data-a=out]').hidden=!on;m.querySelector('[data-a=check]').disabled=!!st.busy}
 function got(s){st=s||{};if(st.at!==had){had=st.at;merge().catch(e=>console.error('DHPrompter songs',e))}paint()}
 function open(){let m=vpmInfo('vpmSongs','DHPROMPTER SONGS','<p class="vps-say" aria-live="polite"></p><p class="vpm-dim"></p><div class="vpm-btns"><button type="button" class="action dark" data-a="out">SIGN OUT</button><button type="button" class="action" data-a="check">CHECK NOW</button><button type="button" class="action" data-a="in">SIGN IN TO DHPROMPTER</button></div>');
  m.querySelector('.vpm-btns').onclick=e=>{let a=e.target.closest('[data-a]')?.dataset.a;if(a)(a==='in'?D.signIn():a==='out'?D.signOut():D.check()).then(got)};paint()}
 D.onState(got);D.state().then(got);
 return{open,state:()=>({...st})}})();
