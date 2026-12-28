/* ===== 1.4.1: shared helpers for the 1.4.1 features (icons, presets, VJ loop tools, layers, keyboard) ===== */
const VP141={ui:!isOutputWindow&&!isChromaWindow&&!isOverlayPage};
/* SVG icon set (24x24, stroked, currentColor). */
const VPI={
 output:'<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/><path d="M14 7.5h3.5V11M17.5 7.5 12 13"/>',
 settings:'<path d="M10.51 5.26L10.82 2.37L13.18 2.37L13.49 5.26L15.71 6.18L17.97 4.36L19.64 6.03L17.82 8.29L18.74 10.51L21.63 10.82L21.63 13.18L18.74 13.49L17.82 15.71L19.64 17.97L17.97 19.64L15.71 17.82L13.49 18.74L13.18 21.63L10.82 21.63L10.51 18.74L8.29 17.82L6.03 19.64L4.36 17.97L6.18 15.71L5.26 13.49L2.37 13.18L2.37 10.82L5.26 10.51L6.18 8.29L4.36 6.03L6.03 4.36L8.29 6.18Z"/><circle cx="12" cy="12" r="3"/>',
 overlay:'<rect x="3" y="3" width="13" height="10" rx="1.2"/><rect x="8" y="8" width="13" height="10" rx="1.2" stroke-dasharray="2.2 1.8"/><path d="M11 21h7"/>',
 keyboard:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
 gotham:'<path d="M17.5 7.2A7 7 0 1 0 19 13h-6.5"/><path d="M4 20.5h16" stroke-width="1.4"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
 cut:'<circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8 16 18 4M16 16 6 4"/>',
 paste:'<rect x="5" y="4.5" width="14" height="16.5" rx="1.5"/><path d="M9 4.5V3h6v1.5"/><path d="M9 11h6M9 15h4"/>',
 duplicate:'<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M14 11v6M11 14h6"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
 list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.6"/>',
 star:'<path d="m12 3.4 2.65 5.4 5.95.85-4.3 4.2 1 5.9L12 16.95 6.7 19.75l1-5.9-4.3-4.2 5.95-.85Z"/>',
 grid:'<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 folder:'<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2.2h8.8A1.5 1.5 0 0 1 21 9.7V17.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z"/><path d="M12 11v5M9.5 13.5h5"/>',
 trash:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 scroll:'<path d="M8 5.500h8" opacity=".55"/><path d="M4 12h16" stroke-width="2.600"/><path d="M8 18.500h8" opacity=".55"/>',
 autoshow:'<path d="M2.2 12S5.8 5.2 12 5.2 21.8 12 21.8 12 18.2 18.8 12 18.8 2.2 12 2.2 12Z"/><path d="M13 7.8 9.6 12.6h4.8L11 16.8"/>',
 play:'<path d="M8 5.5v13l10.5-6.5Z" fill="currentColor"/>',
 layers:'<path d="M12 4 3 8.5l9 4.5 9-4.5Z"/><path d="m3 12.5 9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/>',
 single:'<rect x="4" y="5" width="16" height="14" rx="1.5"/>',
 expand:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M4 4l6 6M20 4l-6 6M20 20l-6-6M4 20l6-6"/>',
 gear:'<circle cx="12" cy="12" r="2.6"/><circle cx="12" cy="12" r="6.4"/><path stroke-width="3" stroke-linecap="butt" d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
 reset:'<path d="M4 12a8 8 0 1 0 3-6.200M4 3v5h5"/>',
 map:'<rect x="2" y="7" width="20" height="11" rx="2"/><path d="M6 11h.01M10 11h.01M14 11h.01M18 11h.01M8 14.5h8"/><path d="M12 7V3.5M9.5 5.5 12 3l2.5 2.5"/>'
};
function vpIcon(name,size=16,extra=''){return '<svg class="vp-ic" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'+extra+'>'+(VPI[name]||'')+'</svg>'}
/* Small context menu used by the VJ loop grid and the layer grid. items: [{label, act, danger, disabled, hint, pic} | {sep} | {head} | {colors}] */
function vpMenu(x,y,items){vpMenuClose();let m=document.createElement('div');m.className='vp-menu';m.id='vpMenu';m.setAttribute('role','menu');items.forEach(it=>{if(!it)return;if(it.sep||it.head){let s=document.createElement('div');s.className=it.head?'vp-menu-h':'vp-menu-sep';s.textContent=it.head||'';m.append(s);return}
  /* a row of color boxes: [{c, name, on, act}]; a name is written in its box */
  if(it.colors){let r=document.createElement('div');r.className='vp-menu-c';it.colors.forEach(c=>{let b=document.createElement('button');b.type='button';b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(!!c.on));b.title=c.tip||c.name||'';b.setAttribute('aria-label',c.tip||c.name||'');b.textContent=c.name||'';if(c.c)b.style.setProperty('--c',c.c);b.classList.toggle('on',!!c.on);b.onclick=e=>{e.stopPropagation();vpMenuClose();c.act()};r.append(b)});m.append(r);return}
  let b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=it.label;if(it.pic!=null){let i=document.createElement('i');i.className='vp-menu-p';if(it.pic)i.style.background=it.pic;b.prepend(i)}if(it.danger)b.classList.add('danger');if(it.disabled)b.disabled=true;if(it.hint){let k=document.createElement('kbd');k.textContent=it.hint;b.append(k)}b.onclick=e=>{e.stopPropagation();vpMenuClose();it.act&&it.act()};m.append(b)});document.body.append(m);let r=m.getBoundingClientRect();m.style.left=Math.max(6,Math.min(x,innerWidth-r.width-6))+'px';m.style.top=Math.max(6,Math.min(y,innerHeight-r.height-6))+'px';return m}
function vpMenuClose(){document.getElementById('vpMenu')?.remove()}
if(VP141.ui){document.addEventListener('pointerdown',e=>{if(!e.target.closest('#vpMenu'))vpMenuClose()},true);window.addEventListener('resize',vpMenuClose);window.addEventListener('blur',vpMenuClose)}
/* Asks for confirmation in the app's own style. Resolves true/false. */
function vpConfirm(title,text,okLabel='DELETE'){return new Promise(res=>{let bg=document.createElement('div');bg.className='vp-confirm-bg';bg.innerHTML='<div class="vp-confirm" role="alertdialog" aria-modal="true"><strong></strong><p></p><div><button type="button" data-no>CANCEL</button><button type="button" data-ok class="danger"></button></div></div>';bg.querySelector('strong').textContent=title;bg.querySelector('p').textContent=text;bg.querySelector('[data-ok]').textContent=okLabel;const done=v=>{bg.remove();window.removeEventListener('keydown',key,true);res(v)},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();done(false)}else if(e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();done(true)}else e.stopImmediatePropagation()};bg.querySelector('[data-no]').onclick=()=>done(false);bg.querySelector('[data-ok]').onclick=()=>done(true);bg.addEventListener('pointerdown',e=>{if(e.target===bg)done(false)});window.addEventListener('keydown',key,true);document.body.append(bg);bg.querySelector('[data-ok]').focus()})}
window.addEventListener('keydown',e=>{let m=document.getElementById('vpMenu');if(!m)return;let items=[...m.querySelectorAll('button:not(:disabled)')],i=items.indexOf(document.activeElement);if(e.key==='Escape'){vpMenuClose()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus()}else if(e.key==='Enter'||e.key===' '){if(i>=0)return;}else return;e.preventDefault();e.stopImmediatePropagation()},true);
