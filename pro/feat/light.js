/* ===== 1.4.1: Light mode readability. The theme engine keeps deriving every colour; on top of it, light themes get a small set of
   strong surface colours (page / panel / card / control / lines / text / accent) used by the light stylesheet below. ===== */
(function(){if(!VP141.ui)return;
 const hsl=(h,s,l)=>{let[r,g,b]=fromHsl(h,s,l);return'rgb('+r+','+g+','+b+')'};
 const NAMES=['page','panel','card','btn','hover','line','line-soft','text','muted','acc','acc-bg','acc-text','fill','fill-hover','fill-on','fill-line'];
 function lightVars(){let P=themeParams(S.uiTheme||{mode:'dark'}),root=document.documentElement;if(!P||P.dir>0){NAMES.forEach(n=>root.style.removeProperty('--lt-'+n));return}
  let h=P.hue!=null?P.hue:215,s=Math.min(.22,P.sat!=null?P.sat:.1),ah=P.accHue!=null?P.accHue:214,as=P.accHue!=null?Math.max(.55,Math.min(.85,P.accSat||.8)):.78,
   v={page:hsl(h,s,.835),panel:hsl(h,s*.6,.975),card:hsl(h,s*.8,.935),btn:'#ffffff',hover:hsl(ah,.5,.955),line:hsl(h,s*.9,.56),'line-soft':hsl(h,s*.9,.72),text:hsl(h,.25,.09),muted:hsl(h,.16,.27),acc:hsl(ah,as,.42),'acc-bg':hsl(ah,Math.min(.9,as+.1),.9),'acc-text':hsl(ah,as,.24),
    /* 2.0.2: buttons are filled with the accent (blue in the default light mode), white text; on = a deep navy */
    fill:hsl(ah,as,.42),'fill-hover':hsl(ah,as,.5),'fill-on':hsl(ah,Math.min(.9,as+.05),.25),'fill-line':hsl(ah,as,.32)};
  NAMES.forEach(n=>root.style.setProperty('--lt-'+n,v[n]))}
 window.applyUiTheme=(orig=>function(){orig.apply(this,arguments);lightVars()})(window.applyUiTheme);
 lightVars()})();
