/* ===== 2.0.1 EFFECTS (file manager tab EFFECTS, VJ LAYERS only): a library of effects that are dragged onto a clip (or
   added from its right-click menu). Each clip keeps its own list and settings (S.comp.fx in the layers code, keyed by layer
   id | column id, so moving layers or columns or dragging the clip keeps them). The clip whose effects are shown in
   EFFECTS SETTINGS (between the layers and the transitions) is S.comp.fxSel. The outputs get the live clips' effects in
   the vp-layers message (fx per layer); each window draws them itself with one WebGL2 context: per video (or thumbnail)
   with effects, the frame goes through one shader pass per effect into a 2D canvas laid over the video, which is hidden
   with filter:opacity(0) (its opacity, animated by the crossfades, is copied to the canvas every frame).
   Flash / Blackout / Strobe (#vpFxo, under the lyric) are output-wide, for keys and MIDI (hold = while held). ===== */
const VFX_CATS=[['key','KEYING'],['color','COLOR'],['blur','BLUR & GLOW'],['dist','DISTORT'],['style','STYLIZE'],['time','TIME']];
const VFX_LIST=(()=>{
 const n=(k,l,d,mn,mx,st)=>({k,l,t:'n',d,mn,mx,st:st||.01}),col=(k,l,d)=>({k,l,t:'c',d}),chk=(k,l,d)=>({k,l,t:'b',d:!!d}),sel=(k,l,o,d)=>({k,l,t:'s',o,d:d||0});
 return[
 {id:'chroma',name:'Chroma Key',cat:'key',desc:'Removes one color: a green or blue screen',p:[col('color','Key color','#00ff00'),n('similarity','Similarity',.4,0,1),n('smoothness','Smoothness',.08,0,1),n('spill','Spill reduction',.1,0,1)],
  fn:'vec2 cc(vec3 c){return vec2(dot(c,vec3(-.100644,-.338572,.439216)),dot(c,vec3(.439216,-.398942,-.040274)));}',
  g:'vec4 t=T(v);vec2 k=cc(p_color),px=1./u_res;float d=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)d+=distance(cc(T(v+vec2(float(x),float(y))*px).rgb),k);d/=9.;float b=d-p_similarity;float m=pow(clamp(b/max(p_smoothness,.0001),0.,1.),1.5),s=pow(clamp(b/max(p_spill,.0001),0.,1.),1.5);o=vec4(mix(vec3(luma(t.rgb)),t.rgb,s),t.a*m);'},
 {id:'lumakey',name:'Luma Key',cat:'key',desc:'Removes the dark parts (or the light ones): light and particles on black',p:[n('threshold','Threshold',.1,0,1),n('smoothness','Smoothness',.2,0,1),chk('invert','Remove the light parts')],
  g:'vec4 t=T(v);float l=luma(t.rgb),s=max(p_smoothness,.001);float a=p_invert>.5?1.-smoothstep(1.-p_threshold-s,1.-p_threshold,l):smoothstep(p_threshold,p_threshold+s,l);o=vec4(t.rgb,t.a*a);'},
 {id:'mask',name:'Shape Mask',cat:'key',desc:'Shows the clip only inside a circle or a box',p:[sel('shape','Shape',['Circle','Box']),n('size','Size',.8,.05,1.5),n('softness','Softness',.1,0,1),n('x','Position X',0,-1,1),n('y','Position Y',0,-1,1),chk('invert','Invert')],
  g:'vec4 t=T(v);vec2 c=C5+vec2(p_x,p_y)*.5;float d;if(p_shape<.5){d=length((v-c)*vec2(u_res.x/u_res.y,1.))*2.;}else{vec2 q=abs(v-c)*2.;d=max(q.x,q.y);}float s=max(p_softness,.001)*.5;float m=1.-smoothstep(p_size-s,p_size+s,d);if(p_invert>.5)m=1.-m;o=vec4(t.rgb,t.a*m);'},
 {id:'invert',name:'Invert',cat:'color',desc:'Turns the colors into their opposites',p:[n('amount','Amount',1,0,1)],
  g:'vec4 t=T(v);o=vec4(mix(t.rgb,1.-t.rgb,p_amount),t.a);'},
 {id:'bright',name:'Brightness / Contrast',cat:'color',desc:'Lighter, darker, more or less contrast',p:[n('brightness','Brightness',0,-1,1),n('contrast','Contrast',1,0,3),n('gamma','Gamma',1,.2,3)],
  g:'vec4 t=T(v);vec3 c=t.rgb+p_brightness;c=(c-.5)*p_contrast+.5;c=pow(max(c,0.),vec3(1./max(p_gamma,.01)));o=vec4(clamp(c,0.,1.),t.a);'},
 {id:'huesat',name:'Hue / Saturation',cat:'color',desc:'Shifts the colors, more or less color',p:[n('hue','Hue',0,-180,180,1),n('saturation','Saturation',1,0,3),n('lightness','Lightness',0,-1,1)],
  g:'vec4 t=T(v);vec3 c=hueRot(t.rgb,radians(p_hue));c=mix(vec3(luma(c)),c,p_saturation)+p_lightness;o=vec4(clamp(c,0.,1.),t.a);'},
 {id:'colorize',name:'Colorize',cat:'color',desc:'Tints the clip with one color',p:[col('color','Color','#ff8a00'),n('amount','Amount',.8,0,1)],
  g:'vec4 t=T(v);float l=luma(t.rgb);vec3 c=l<.5?2.*l*p_color:1.-2.*(1.-l)*(1.-p_color);o=vec4(mix(t.rgb,c,p_amount),t.a);'},
 {id:'duotone',name:'Duotone',cat:'color',desc:'Two colors: one for the shadows, one for the light',p:[col('dark','Shadows','#1b1464'),col('light','Highlights','#ffd23f'),n('amount','Amount',1,0,1)],
  g:'vec4 t=T(v);float l=smoothstep(0.,1.,luma(t.rgb));o=vec4(mix(t.rgb,mix(p_dark,p_light,l),p_amount),t.a);'},
 {id:'bw',name:'Black & White',cat:'color',desc:'No color',p:[n('amount','Amount',1,0,1),n('contrast','Contrast',1,0,3)],
  g:'vec4 t=T(v);float l=clamp((luma(t.rgb)-.5)*p_contrast+.5,0.,1.);o=vec4(mix(t.rgb,vec3(l),p_amount),t.a);'},
 {id:'balance',name:'Color Balance',cat:'color',desc:'More or less red, green and blue',p:[n('red','Red',1,0,2),n('green','Green',1,0,2),n('blue','Blue',1,0,2)],
  g:'vec4 t=T(v);o=vec4(clamp(t.rgb*vec3(p_red,p_green,p_blue),0.,1.),t.a);'},
 {id:'posterize',name:'Posterize',cat:'color',desc:'Few flat colors, like a poster',p:[n('levels','Levels',5,2,16,1)],
  g:'vec4 t=T(v);float k=max(p_levels-1.,1.);o=vec4(floor(t.rgb*k+.5)/k,t.a);'},
 {id:'threshold',name:'Threshold',cat:'color',desc:'Only black and white',p:[n('level','Level',.5,0,1),n('softness','Softness',.02,0,.5)],
  g:'vec4 t=T(v);float l=smoothstep(p_level-p_softness-.0001,p_level+p_softness,luma(t.rgb));o=vec4(vec3(l),t.a);'},
 {id:'solarize',name:'Solarize',cat:'color',desc:'Inverts the light parts',p:[n('threshold','Threshold',.5,0,1)],
  g:'vec4 t=T(v);o=vec4(mix(t.rgb,1.-t.rgb,step(vec3(p_threshold),t.rgb)),t.a);'},
 {id:'huecycle',name:'Hue Cycle',cat:'color',desc:'The colors turn round and round',p:[n('speed','Speed (° a second)',45,-360,360,1)],
  g:'vec4 t=T(v);o=vec4(clamp(hueRot(t.rgb,radians(p_speed*u_time)),0.,1.),t.a);'},
 {id:'blur',name:'Blur',cat:'blur',desc:'Soft and out of focus',p:[n('amount','Amount',.3,0,1)],
  g:'vec2 sc=vec2(u_res.y/u_res.x,1.)*p_amount*.05;vec4 a=vec4(0.);for(int i=0;i<48;i++){float f=float(i)+.5,r=sqrt(f/48.),w=f*2.39996323;vec4 s=T(v+vec2(cos(w),sin(w))*r*sc);a+=vec4(s.rgb*s.a,s.a);}a/=48.;o=a.a>.0001?vec4(a.rgb/a.a,a.a):vec4(0.);'},
 {id:'glow',name:'Glow',cat:'blur',desc:'The light parts shine',p:[n('threshold','Threshold',.6,0,1),n('intensity','Intensity',1,0,4),n('size','Size',.4,0,1)],
  g:'vec4 t=T(v);vec2 sc=vec2(u_res.y/u_res.x,1.)*p_size*.06;vec3 a=vec3(0.);float ws=0.;for(int i=0;i<48;i++){float f=float(i)+.5,r=sqrt(f/48.),w=f*2.39996323;vec4 s=T(v+vec2(cos(w),sin(w))*r*sc);float k=1.-r*.7;a+=max(s.rgb*s.a-p_threshold,0.)/max(1.-p_threshold,.001)*k;ws+=k;}vec3 gl=a/ws*p_intensity;float ga=clamp(max(max(gl.r,gl.g),gl.b),0.,1.),pa=clamp(t.a+ga*(1.-t.a),0.,1.);o=vec4(min((t.rgb*t.a+gl)/max(pa,.0001),1.),pa);'},
 {id:'zoomblur',name:'Zoom Blur',cat:'blur',desc:'Rushes out from the middle',p:[n('amount','Amount',.2,0,1),n('x','Center X',0,-1,1),n('y','Center Y',0,-1,1)],
  g:'vec2 c=C5+vec2(p_x,p_y)*.5,d=v-c;vec4 a=vec4(0.);for(int i=0;i<32;i++){vec4 q=T(c+d*(1.-p_amount*.5*float(i)/31.));a+=vec4(q.rgb*q.a,q.a);}a/=32.;o=a.a>.0001?vec4(a.rgb/a.a,a.a):vec4(0.);'},
 {id:'sharpen',name:'Sharpen',cat:'blur',desc:'Crisper edges',p:[n('amount','Amount',.6,0,3)],
  g:'vec2 px=max(u_res.y/1080.,1.)/u_res;vec4 t=T(v);vec3 s=T(v+vec2(px.x,0.)).rgb+T(v-vec2(px.x,0.)).rgb+T(v+vec2(0.,px.y)).rgb+T(v-vec2(0.,px.y)).rgb;o=vec4(clamp(t.rgb*(1.+4.*p_amount)-s*p_amount,0.,1.),t.a);'},
 {id:'transform',name:'Transform',cat:'dist',desc:'Zoom, turn, move or flip the clip',p:[n('zoom','Zoom',1,.1,4),n('rotate','Rotate',0,-180,180,1),n('spin','Spin (° a second)',0,-180,180,1),n('x','Position X',0,-1,1),n('y','Position Y',0,-1,1),chk('flipx','Flip across'),chk('flipy','Flip upside down'),chk('tile','Repeat outside')],
  g:'vec2 asp=vec2(u_res.x/u_res.y,1.),p=(v-C5-vec2(p_x,p_y)*.5)*asp;float a=-radians(p_rotate+p_spin*u_time);p=mat2(cos(a),sin(a),-sin(a),cos(a))*p/max(p_zoom,.01);vec2 uv=p/asp+C5;if(p_flipx>.5)uv.x=1.-uv.x;if(p_flipy>.5)uv.y=1.-uv.y;if(p_tile>.5)uv=mrep(uv);else if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.){o=vec4(0.);return;}o=T(uv);'},
 {id:'mirror',name:'Mirror',cat:'dist',desc:'One half reflected onto the other',p:[sel('mode','Mirror',['Left onto right','Right onto left','Top onto bottom','Bottom onto top','Four ways'])],
  g:'vec2 uv=v;int m=int(p_mode+.5);if(m==0||m==4)uv.x=uv.x>.5?1.-uv.x:uv.x;if(m==1)uv.x=uv.x<.5?1.-uv.x:uv.x;if(m==2||m==4)uv.y=uv.y<.5?1.-uv.y:uv.y;if(m==3)uv.y=uv.y>.5?1.-uv.y:uv.y;o=T(uv);'},
 {id:'kaleido',name:'Kaleidoscope',cat:'dist',desc:'Mirrored slices around the middle',p:[n('segments','Slices',6,2,16,1),n('rotate','Rotate',0,0,360,1),n('spin','Spin (° a second)',10,-90,90,1),n('zoom','Zoom',1,.3,3)],
  g:'vec2 asp=vec2(u_res.x/u_res.y,1.),p=(v-C5)*asp/max(p_zoom,.01);float r=length(p),a=atan(p.y,p.x)+radians(p_rotate+p_spin*u_time),s=6.2831853/max(floor(p_segments+.5),1.);a=mod(a,s);a=abs(a-s*.5);o=T(mrep(vec2(cos(a),sin(a))*r/asp+C5));'},
 {id:'tile',name:'Tile',cat:'dist',desc:'The clip repeated in a grid',p:[n('count','Count',2,1,8,1),chk('mirror','Mirror the tiles',true)],
  g:'vec2 uv=v*max(floor(p_count+.5),1.);o=T(p_mirror>.5?mrep(uv):fract(uv));'},
 {id:'wave',name:'Wave',cat:'dist',desc:'Moves like water',p:[n('amount','Amount',.3,0,1),n('frequency','Waves',6,.5,30,.5),n('speed','Speed',1,0,10),sel('direction','Direction',['Across','Up and down'])],
  g:'vec2 uv=v;float A=p_amount*.04,ph=u_time*p_speed*6.2831853;if(p_direction<.5)uv.x+=sin(uv.y*p_frequency*6.2831853+ph)*A;else uv.y+=sin(uv.x*p_frequency*6.2831853+ph)*A;o=T(mrep(uv));'},
 {id:'twirl',name:'Twirl',cat:'dist',desc:'Twists the middle',p:[n('angle','Angle',180,-720,720,1),n('radius','Size',.6,.05,1.5),n('spin','Spin (° a second)',0,-360,360,1)],
  g:'vec2 asp=vec2(u_res.x/u_res.y,1.),p=(v-C5)*asp;float r=length(p),R=max(p_radius*.5,.001);if(r<R){float k=(R-r)/R,a=radians(p_angle+p_spin*u_time)*k*k;p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;}o=T(p/asp+C5);'},
 {id:'shake',name:'Shake',cat:'dist',desc:'A shaking camera',p:[n('amount','Amount',.3,0,1),n('speed','Speed',12,1,30,.5)],
  g:'float t0=u_time*p_speed,i=floor(t0),f=smoothstep(0.,1.,fract(t0));vec2 a=vec2(hash(vec2(i,1.)),hash(vec2(i,7.)))-.5,b=vec2(hash(vec2(i+1.,1.)),hash(vec2(i+1.,7.)))-.5;vec2 off=mix(a,b,f)*p_amount*.08;o=T((v-C5)*(1.-p_amount*.08)+C5+off);'},
 {id:'pixelate',name:'Pixelate',cat:'dist',desc:'Big square pixels',p:[n('size','Pixel size',20,2,200,1)],
  g:'vec2 c=vec2(max(p_size,1.)*u_res.y/1080.)/u_res;o=T((floor(v/c)+.5)*c);'},
 {id:'rgbsplit',name:'RGB Split',cat:'dist',desc:'Red, green and blue pulled apart',p:[n('amount','Amount',.3,0,1),n('angle','Angle',0,0,360,1),n('spin','Spin (° a second)',0,-360,360,1)],
  g:'float a=radians(p_angle+p_spin*u_time);vec2 d=vec2(cos(a),sin(a))*p_amount*.03*vec2(u_res.y/u_res.x,1.);vec4 r=T(v+d),gg=T(v),b=T(v-d);o=vec4(r.r,gg.g,b.b,max(max(r.a,gg.a),b.a));'},
 {id:'edges',name:'Edge Detect',cat:'style',desc:'Only the outlines',p:[n('strength','Strength',1.5,0,5),n('amount','Amount',1,0,1),chk('keep','Keep the colors')],
  g:'vec2 px=max(u_res.y/1080.,1.)/u_res;float tl=luma(T(v+px*vec2(-1,1)).rgb),tc=luma(T(v+px*vec2(0,1)).rgb),tr=luma(T(v+px*vec2(1,1)).rgb),ml=luma(T(v+px*vec2(-1,0)).rgb),mr=luma(T(v+px*vec2(1,0)).rgb),bl=luma(T(v+px*vec2(-1,-1)).rgb),bc=luma(T(v+px*vec2(0,-1)).rgb),br=luma(T(v+px*vec2(1,-1)).rgb);float gx=-tl-2.*ml-bl+tr+2.*mr+br,gy=-bl-2.*bc-br+tl+2.*tc+tr,e=clamp(length(vec2(gx,gy))*p_strength,0.,1.);vec4 c=T(v);o=vec4(mix(c.rgb,p_keep>.5?c.rgb*e*1.5:vec3(e),p_amount),c.a);'},
 {id:'vignette',name:'Vignette',cat:'style',desc:'Darker corners',p:[n('amount','Amount',.6,0,1),n('size','Size',.6,0,1.5),n('softness','Softness',.5,0,1)],
  g:'vec4 t=T(v);vec2 asp=vec2(u_res.x/u_res.y,1.);float d=length((v-C5)*asp)/(.5*length(asp)),k=1.-smoothstep(p_size-p_softness*.5,p_size+p_softness*.5,d);o=vec4(t.rgb*mix(1.,k,p_amount),t.a);'},
 {id:'grain',name:'Film Grain',cat:'style',desc:'Moving noise, like old film',p:[n('amount','Amount',.15,0,1)],
  g:'vec4 t=T(v);float k=hash(v*u_res+fract(u_time*7.13)*517.)-.5;o=vec4(clamp(t.rgb+k*p_amount,0.,1.),t.a);'},
 {id:'scanlines',name:'Scanlines',cat:'style',desc:'Lines like an old TV',p:[n('size','Line size',4,1,20,1),n('amount','Amount',.4,0,1)],
  g:'vec4 t=T(v);float s=max(p_size,1.)*u_res.y/1080.,k=.5+.5*cos(v.y*u_res.y*6.2831853/s);o=vec4(t.rgb*(1.-p_amount*k),t.a);'},
 {id:'trails',name:'Trails',cat:'style',desc:'Moving parts leave a trail',prev:true,p:[n('amount','Length',.8,0,.97),sel('mode','Mode',['Blend','Light only'])],
  g:'vec4 c=T(v),q=texture(u_prev,v);o=p_mode<.5?mix(c,q,p_amount):max(c,q*p_amount);'},
 {id:'strobe',name:'Strobe',cat:'time',desc:'Flickers on and off',p:[n('rate','Flashes a second',8,1,30,.5),n('duty','On time',.5,.05,.95),sel('mode','Off is',['Black','See-through','White'])],
  g:'vec4 t=T(v);int m=int(p_mode+.5);o=fract(u_time*p_rate)<p_duty?t:m==0?vec4(0.,0.,0.,t.a):m==1?vec4(t.rgb,0.):vec4(1.,1.,1.,t.a);'},
 {id:'pulse',name:'Pulse',cat:'time',desc:'Fades in and out by itself',p:[n('rate','Pulses a second',1,.1,10,.1),n('depth','Depth',.6,0,1)],
  g:'vec4 t=T(v);o=vec4(t.rgb,t.a*(1.-p_depth*(.5-.5*cos(u_time*p_rate*6.2831853))));'}
 ]})();
const VFX=new Map(VFX_LIST.map(d=>[d.id,d]));
function vfxName(t){try{return VFX.get(t)?.name||t}catch(e){return t}}
function vfxDefaults(t){let o={};for(const q of VFX.get(t)?.p||[])o[q.k]=q.d;return o}
function vfxParam(d,q,p){let x=p?.[q.k];if(q.t==='c')return typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:q.d;if(q.t==='b')return typeof x==='boolean'?x:q.d;let n=Number(x);if(!Number.isFinite(n))return q.d;if(q.t==='s')return Math.max(0,Math.min(q.o.length-1,Math.round(n)));return Math.max(q.mn,Math.min(q.mx,n))}
function vfxEsc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}

/* ---------- engine: one WebGL2 context per window ---------- */
const VFXE={cv:null,gl:null,lost:false,failed:false,prog:new Map(),present:null,buf:null,src:null,prev:null,pairs:[],raf:0,gen:0};
const VFX_VS='#version 300 es\nin vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const VFX_PRE='#version 300 es\nprecision highp float;\nuniform sampler2D u_tex;uniform sampler2D u_prev;uniform vec2 u_res;uniform float u_time;in vec2 v;out vec4 o;const vec2 C5=vec2(.5);\n'+
 'float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}\nfloat hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n'+
 'vec4 T(vec2 uv){return texture(u_tex,uv);}\nvec2 mrep(vec2 uv){return 1.-abs(1.-mod(uv,2.));}\n'+
 'vec3 hueRot(vec3 c,float a){mat3 toY=mat3(.299,.596,.211,.587,-.274,-.523,.114,-.322,.312),toR=mat3(1.,1.,1.,.956,-.272,-1.106,.621,-.647,1.703);vec3 y=toY*c;float s=sin(a),k=cos(a);y.yz=mat2(k,s,-s,k)*y.yz;return toR*y;}\n';
function vfxGL(){if(VFXE.gl&&!VFXE.lost)return VFXE.gl;if(VFXE.failed||VFXE.lost)return null;
 let cv=VFXE.cv;if(!cv){cv=VFXE.cv=new OffscreenCanvas(2,2);
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();VFXE.lost=true;VFXE.gl=null},false);
  cv.addEventListener('webglcontextrestored',()=>{VFXE.lost=false;VFXE.gl=null;vfxKick()},false)}
 let gl=null;try{gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'})}catch(e){}
 if(!gl){VFXE.failed=true;console.warn('vPresenter effects: WebGL2 is not available, effects are not drawn');return null}
 VFXE.gl=gl;VFXE.gen++;VFXE.prog.clear();VFXE.pairs=[];
 VFXE.buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,VFXE.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const tex=()=>{let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t};
 VFXE.tex=tex;VFXE.src=tex();VFXE.prev=tex();gl.disable(gl.BLEND);
 VFXE.present=vfxCompile(gl,'vec4 t=T(v);o=vec4(t.rgb*t.a,t.a);',[]);if(!VFXE.present){VFXE.failed=true;VFXE.gl=null;return null}return gl}
function vfxCompile(gl,body,params,fn){let decl=params.map(q=>'uniform '+(q.t==='c'?'vec3':'float')+' p_'+q.k+';').join('');
 const sh=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.error('vPresenter effect shader:',gl.getShaderInfoLog(s));gl.deleteShader(s);return null}return s};
 let vs=sh(gl.VERTEX_SHADER,VFX_VS),fs=sh(gl.FRAGMENT_SHADER,VFX_PRE+decl+'\n'+(fn||'')+'\nvoid main(){'+body+'}');if(!vs||!fs)return null;
 let p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.error('vPresenter effect program:',gl.getProgramInfoLog(p));return null}
 let u={tex:gl.getUniformLocation(p,'u_tex'),prev:gl.getUniformLocation(p,'u_prev'),res:gl.getUniformLocation(p,'u_res'),time:gl.getUniformLocation(p,'u_time')};for(const q of params)u['p_'+q.k]=gl.getUniformLocation(p,'p_'+q.k);return{p,u}}
function vfxProgram(gl,d){if(VFXE.prog.has(d.id))return VFXE.prog.get(d.id);let pr=vfxCompile(gl,d.g,d.p,d.fn);VFXE.prog.set(d.id,pr);return pr}
/* two textures to render into, at this size (a few sizes are kept: the layers can show clips of other sizes) */
function vfxPair(gl,w,h){let i=VFXE.pairs.findIndex(x=>x.w===w&&x.h===h);if(i>=0){let x=VFXE.pairs.splice(i,1)[0];VFXE.pairs.unshift(x);return x}
 let x={w,h,tex:[],fb:[]};for(let k=0;k<2;k++){let t=VFXE.tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);let f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);x.tex.push(t);x.fb.push(f)}
 VFXE.pairs.unshift(x);while(VFXE.pairs.length>4){let o=VFXE.pairs.pop();o.tex.forEach(t=>gl.deleteTexture(t));o.fb.forEach(f=>gl.deleteFramebuffer(f))}return x}
const vfxHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
/* one frame of one clip: src (video or picture) through the chain into the 2D canvas c (w x h) */
function vfxRun(gl,src,c,w,h,chain,now){let cv=VFXE.cv;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,VFXE.src);try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)}catch(e){return false}
 let usesPrev=chain.some(x=>VFX.get(x.t)?.prev);if(usesPrev&&!c.fresh){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,VFXE.prev);try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)}catch(e){}gl.activeTexture(gl.TEXTURE0)}
 let pair=vfxPair(gl,w,h),read=VFXE.src,k=0;gl.bindBuffer(gl.ARRAY_BUFFER,VFXE.buf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.viewport(0,0,w,h);
 for(const fx of chain){let d=VFX.get(fx.t);if(!d)continue;let pr=vfxProgram(gl,d);if(!pr)continue;
  gl.bindFramebuffer(gl.FRAMEBUFFER,pair.fb[k]);gl.useProgram(pr.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,read);gl.uniform1i(pr.u.tex,0);
  if(d.prev){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,VFXE.prev);gl.uniform1i(pr.u.prev,1);gl.activeTexture(gl.TEXTURE0)}
  gl.uniform2f(pr.u.res,w,h);gl.uniform1f(pr.u.time,now);
  for(const q of d.p){let val=vfxParam(d,q,fx.p),u=pr.u['p_'+q.k];if(!u)continue;if(q.t==='c')gl.uniform3fv(u,vfxHex(val));else{let f=q.t==='b'?(val?1:0):val;if(d.prev&&q.k==='amount')f=c.fresh?0:Math.pow(f,Math.min(.1,c.dt)*60);/* the same trail at any frame rate */gl.uniform1f(u,f)}}
  gl.drawArrays(gl.TRIANGLES,0,3);read=pair.tex[k];k^=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.useProgram(VFXE.present.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,read);gl.uniform1i(VFXE.present.u.tex,0);gl.uniform2f(VFXE.present.u.res,w,h);gl.drawArrays(gl.TRIANGLES,0,3);
 /* handed over, not copied (1.4) */c.getContext('bitmaprenderer').transferFromImageBitmap(cv.transferToImageBitmap());c.fresh=false;return true}
function vfxDrop(el){if(el.__fxc){el.__fxc.remove();el.__fxc=null}el.style.translate=''}
/* one video (or the thumbnail) of a layer that has effects */
const vfxKeys=new WeakMap(),VFX_PV=/[?&]pv=1/.test(location.search);/* Preview, small and only looked at: every second picture is enough */
function vfxDraw(el,chain,now){/* the stage is hidden behind the live picture of Project Output */if(document.body.classList.contains('vp-proxy-on'))return;let isV=el.tagName==='VIDEO',c=el.__fxc;
 /* a picture shared with another window (share.js) that has the same effects is taken as that window drew it. A canvas has one kind of context for good */
 let key=vfxKeys.get(chain);if(!key)vfxKeys.set(chain,key=JSON.stringify(chain));let f=el.__from?.__fxc,got=!!f&&f.__key===key&&!f.fresh&&f.width>2;
 if(c&&c.__got!==undefined&&c.__got!==got){let n=c.cloneNode();n.fresh=true;n.at=c.at;c.replaceWith(n);el.__fxc=c=n}
 if(!c){c=document.createElement('canvas');c.className='vpl-fxc';c.width=c.height=2;c.fresh=true;el.after(c);el.__fxc=c;el.style.translate='calc(5% - 100%) calc(5% - 100%)';el.style.filter='opacity(0)'/* out of the picture but for a corner: quite outside, Chromium takes it for hidden and hands its pictures over a few times a second. Hidden by a filter, it cost the graphics process a picture of its own, twice */}
 c.style.opacity=isV?getComputedStyle(el).opacity:(el.hidden?'0':'1');
 let vw=isV?el.videoWidth:el.naturalWidth,vh=isV?el.videoHeight:el.naturalHeight;if(!vw||!vh||(isV?el.readyState<2:!el.complete))return;
 let dpr=window.devicePixelRatio||1,bw=(el.offsetWidth||vw)*dpr,bh=(el.offsetHeight||vh)*dpr,s=Math.min(1,Math.max(bw/vw,bh/vh),Math.sqrt(2073600/(vw*vh)));
 let w=Math.max(2,Math.round(vw*s)),h=Math.max(2,Math.round(vh*s));if(c.width!==w||c.height!==h){c.width=w;c.height=h;c.fresh=true}
 /* only for a new frame of the loop: a draw for every screen refresh, in every window, starved the loops. A loop without new frames is still drawn 10 times a second (sliders, effects that move) */
 if(isV){/* counted, not requestVideoFrameCallback: that one came only at every second refresh, 36 pictures a second of a 60 one */let n=el.getVideoPlaybackQuality().totalVideoFrames;/* paused: its effects stand too, until one is changed */if(el.__pz&&!c.fresh&&c.__key===key&&(el.__pz===2||c.n===n))return;if(!c.fresh&&(c.n===n&&now-c.at<.1||VFXE.slow))return;c.n=n}
 c.dt=now-(c.at||now);c.at=now;c.__got=got;
 if(got){let x=c.__ctx||(c.__ctx=c.getContext('2d'));x.globalCompositeOperation='copy';x.drawImage(f,0,0,w,h);x.globalCompositeOperation='source-over';c.fresh=false;c.__key=key;return}
 let gl=vfxGL();if(!gl){vfxDrop(el);return}if(vfxRun(gl,el,c,w,h,chain,now))c.__key=key}
/* a moment after the refresh: at the refresh itself the count of pictures is just changing, and up to every third one was missed */function vfxSoon(){setTimeout(vfxFrame,4)}
function vfxFrame(){VFXE.raf=0;if(typeof VPL==='undefined')return;let need=false,now=performance.now()/1000,gap=window.vpPace?.()||0;if(VFX_PV)gap=Math.max(22,gap);VFXE.slow=now*1000-(VFXE.gate||0)<gap;if(!VFXE.slow)VFXE.gate=now*1000;
 for(const E of VPL.all)for(const st of E.map.values()){let chainOf=id=>id&&!st.fxOff?st.fx.get(id):null;
  if(st.mode==='thumb'){let ch=!st.img.hidden&&chainOf(st.id);if(ch){need=true;vfxDraw(st.img,ch,now)}else if(st.img.__fxc)vfxDrop(st.img);st.vids.forEach(v=>{if(v.__fxc)vfxDrop(v)})}
  else{if(st.img.__fxc)vfxDrop(st.img);for(const v of st.vids){let ch=chainOf(v.dataset.loopId);if(ch){need=true;vfxDraw(v,ch,now)}else if(v.__fxc)vfxDrop(v)}if(chainOf(st.id))need=true}}
 if(need&&!VFXE.failed)VFXE.raf=requestAnimationFrame(vfxSoon)}
function vfxKick(){try{if(!VFXE.raf&&!VFXE.failed)VFXE.raf=requestAnimationFrame(vfxSoon)}catch(e){/* before this code has run */}}

/* ---------- Flash / Blackout / Strobe over the whole VJ picture (under the lyric) ---------- */
const VFXO={flash:false,black:false,strobe:false,pulse:0};
function vfxoEl(){let scr=$('#outputScreen');if(!scr)return null;let e=document.getElementById('vpFxo');if(!e||!e.isConnected){e=document.createElement('div');e.id='vpFxo';e.setAttribute('aria-hidden','true');$('#outputText').before(e)}return e}
function vfxoApply(s){let e=vfxoEl();if(!e)return;e.classList.toggle('black',!!s.black);e.classList.toggle('strobe',!!s.strobe);e.classList.toggle('flash',!!s.flash);
 /* a pulse plays once and its class goes again (2.0.4: a pulse class left on held Strobe's animation off) */
 if(s.pulse&&s.pulse!==e.__pulse&&Date.now()-s.pulse<1000){e.__pulse=s.pulse;e.classList.remove('pulse');void e.offsetWidth;e.classList.add('pulse');clearTimeout(e.__pt);e.__pt=setTimeout(()=>e.classList.remove('pulse'),480)}}
function vfxoSend(){vfxoApply(VFXO);try{if(typeof outputBus!=='undefined'&&outputBus&&vpBooted)outputBus.postMessage({type:'vp-fxo',...VFXO})}catch(e){}
 document.body.classList.toggle('vfxo-flash',VFXO.flash);document.body.classList.toggle('vfxo-black',VFXO.black);document.body.classList.toggle('vfxo-strobe',VFXO.strobe);vfxPanelPaint()}
function vfxoSet(k,on){on=!!on;if(VFXO[k]===on)return;VFXO[k]=on;vfxoSend()}
function vfxoPulse(){VFXO.pulse=Date.now();vfxoSend()}
if(typeof isOutputWindow!=='undefined'&&isOutputWindow&&!isOverlayPage&&!isChromaWindow&&typeof outputBus!=='undefined'&&outputBus)outputBus.addEventListener('message',e=>{let d=e.data;
 if(d?.type==='vp-fxo')vfxoApply(d);
 /* Alpha output (web pages only): see-through where nothing is shown */
 else if(d?.type==='vp-alpha'&&typeof isWebOutput!=='undefined'&&isWebOutput)document.documentElement.classList.toggle('vp-alpha',!!(isVJOutput?d.vjloop:d.project))});

/* ---------- control window ---------- */
let vfxPanel=null,vfxPanelSig='',vfxDragType=null,vfxPickEl=null;
function vfxClipName(L,c){let id=L?.cells[c],l=id&&vplKnown().get(id);return l?l.l.name:''}
function vfxSelected(){let C=S.comp,k=C?.fxSel;if(!k)return null;let [lid,cid]=k.split('|'),li=C.layers.findIndex(l=>l.id===lid),c=C.colIds.indexOf(cid);if(li<0||c<0||!C.layers[li].cells[c])return null;return{li,c,L:C.layers[li],key:k,list:vplFxOf(C.layers[li],c)||[]}}
function vfxSelect(li,c,quiet){let C=S.comp,L=C.layers[li];if(!L||!L.cells[c])return;C.fxSel=vplFxKey(L,c);vplRender();vfxPanelPaint();if(!quiet&&!vplFxOf(L,c)?.length)msg('Drag an effect from EFFECTS onto this clip');window.vpClip?.show()}
function vfxOut(){vplOutput()}
/* 2.0.5: "Layer N: effects while held" (fx.L<n>.hold). Once that command has a control (a MIDI pad, button or fader, or a
   key), Layer N's effects show only while the control is on: held (Hold), switched on (Toggle, a fader past the middle),
   or from one press to the next (Press, a key). VFXH is the layers held right now (by position, as the command's name);
   nothing in it is saved or undone. vplFxGated(L) is read by the payload (as fxOff), the clip's FX mark and Effects
   Settings; the clip's own switch and LAYER EFFECTS are unchanged. */
/* 2.0.6: vplPayload and vplRender call these while the block is still starting (a playlist that opens in LAYERS with an
   effect on a clip), before VFXH here and VPK_BY in keys exist: reading them then throws (they are let / const), which
   stopped the whole block (no menu bar, file manager or grid). So: var, and nothing is held back until all is set up. */
var VFXH=new Set();
function vplFxHasCtl(id){try{if(typeof S==='undefined'||!VPK_BY[id])return false;let m=S.midi&&S.midi.map&&S.midi.map[id];if(m&&m.k)return true;return vpkGet(S.keys||{},id).length>0}catch(e){return false}}
function vplFxGated(L,li){try{if(typeof S==='undefined'||!S.comp||!VFXH)return false;if(li==null)li=S.comp.layers.indexOf(L);if(li<0||li>7)return false;return!VFXH.has(li)&&vplFxHasCtl('fx.L'+(li+1)+'.hold')}catch(e){return false}}
function vfxHoldRefresh(){if(typeof VP141==='undefined'||!VP141.ui||S.vjLayout!=='layers'||!S.comp)return;try{vplRender();vfxOut()}catch(e){console.error(e)}}
function vfxHoldSet(i,v){v=!!v;if(VFXH.has(i)===v)return;if(v)VFXH.add(i);else VFXH.delete(i);vfxHoldRefresh()}
function vfxAdd(li,c,t){if(!vplOn()){msg('Effects work on clips in VJ LAYERS');return false}let C=S.comp,L=C.layers[li],d=VFX.get(t);if(!L||!d)return false;let id=L.cells[c];if(!id){msg('Put a clip in this slot first, then drop the effect on it');return false}
 C.fx=C.fx||{};let k=vplFxKey(L,c),e=C.fx[k];if(!e||e.loop!==id)e=C.fx[k]={loop:id,list:[]};if(e.list.length>=VPL_FX_MAX){msg('Up to '+VPL_FX_MAX+' effects on one clip');return false}
 e.list.push({id:vplUid(),t,on:true,p:vfxDefaults(t)});C.fxSel=k;vplCommit();vfxOut();vfxPanelPaint();msg(d.name+' on '+vfxClipName(L,c));return true}
function vfxEntry(){let s=vfxSelected();return s?S.comp.fx[s.key]:null}
/* 2.0.3: a clip's effects on / off as a whole (its FX mark): off keeps each effect's own on / off; on also turns its effects
   on when none was, and its layer's effects when they were off (else the click would show nothing). Undoable. */
function vfxClipToggle(li,c){let C=S.comp,L=C.layers[li];if(!L||!L.cells[c]||!C.fx)return null;let k=vplFxKey(L,c),e=C.fx[k];if(!e||e.loop!==L.cells[c]||!e.list.length)return null;
 let lit=!e.off&&!L.fxOff&&e.list.some(x=>x.on);
 if(lit)e.off=true;else{delete e.off;if(!e.list.some(x=>x.on))e.list.forEach(x=>x.on=true);if(L.fxOff){L.fxOff=false;msg('The effects of '+vplLayerName(L,li)+' are on again')}}
 C.fxSel=k;vplCommit();vfxOut();vfxPanelPaint();return !lit}
function vfxClear(li,c){let C=S.comp,L=C.layers[li],e=L&&C.fx?.[vplFxKey(L,c)];if(!e)return;e.list=[];delete e.off;vplCommit();vfxOut();vfxPanelPaint()}
/* Effects Settings: between the layers and the transitions, for the clip in S.comp.fxSel (shown while it has effects) */
function vfxPanelBuild(){if(vfxPanel)return vfxPanel;let ctl=$('.panel.controls'),tr=ctl?.querySelector('.vpl-trans');if(!ctl)return null;
 let p=document.createElement('section');p.id='vpFxPanel';p.className='vfx-panel';p.setAttribute('aria-label','Effects settings');p.hidden=true;
 vfxPanel=p;(document.getElementById('vpClipFx')||ctl).append(p);
 p.addEventListener('input',e=>{let el=e.target,card=el.closest('.vfx-card'),fx=card&&vfxEntry()?.list.find(x=>x.id===card.dataset.id);if(!fx)return;let q=VFX.get(fx.t)?.p.find(x=>x.k===el.dataset.k);if(!q)return;
  if(q.t==='n'){fx.p[q.k]=Number(el.value);let o=el.parentElement.querySelector('output');if(o)o.textContent=vfxFmt(q,fx.p[q.k]);el.style.setProperty('--v',((el.value-q.mn)/(q.mx-q.mn)*100)+'%')}
  else if(q.t==='c')fx.p[q.k]=el.value.toLowerCase();else if(q.t==='b')fx.p[q.k]=el.checked;else if(q.t==='s')fx.p[q.k]=+el.value;let s=vfxSelected();if(s)vfxPanelSig=vfxSig(s);vfxOutSoon()});
 p.addEventListener('change',e=>{if(e.target.closest('.vfx-card [data-k]')){vplHistRec();save()}});
 p.addEventListener('click',e=>{let b=e.target.closest('[data-fa]');if(!b)return;let a=b.dataset.fa,s=vfxSelected(),en=vfxEntry(),card=b.closest('.vfx-card'),i=card&&en?en.list.findIndex(x=>x.id===card.dataset.id):-1,fx=i>=0?en.list[i]:null;
  if(a==='close'){S.comp.fxSel=null;vplRender();vfxPanelPaint();return}
  if(!s)return;
  if(a==='layeroff'){s.L.fxOff=!s.L.fxOff;vplCommit();vfxOut();vfxPanelPaint();return}
  if(a==='clipoff'){if(en.off)delete en.off;else en.off=true;vplCommit();vfxOut();vfxPanelPaint();return}
  if(a==='play'){vplTrigger(s.li,s.c);return}
  if(!fx)return;
  if(a==='on'){fx.on=b.checked;vplCommit();vfxOut();vfxPanelPaint()}
  else if(a==='del'){en.list.splice(i,1);vplCommit();vfxOut();vfxPanelPaint()}
  else if(a==='left'||a==='right'){let j=a==='left'?i-1:i+1;if(j<0||j>=en.list.length)return;en.list.splice(j,0,en.list.splice(i,1)[0]);vplCommit();vfxOut();vfxPanelPaint()}
  else if(a==='reset'){fx.p=vfxDefaults(fx.t);vplCommit();vfxOut();vfxPanelSig='';vfxPanelPaint()}
  else if(a==='eyedrop')vfxEyeDropper(fx,b.dataset.k)});
 /* the clip's picture in the chroma key card: click to take the key color from it */
 p.addEventListener('pointerdown',e=>{let cv=e.target.closest('canvas.vfx-pick');if(!cv)return;let card=cv.closest('.vfx-card'),fx=vfxEntry()?.list.find(x=>x.id===card.dataset.id);if(!fx)return;e.preventDefault();
  let r=cv.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*cv.width),y=Math.floor((e.clientY-r.top)/r.height*cv.height),d;try{d=cv.getContext('2d').getImageData(Math.max(0,Math.min(cv.width-1,x)),Math.max(0,Math.min(cv.height-1,y)),1,1).data}catch(err){return}
  let hex='#'+[d[0],d[1],d[2]].map(n=>n.toString(16).padStart(2,'0')).join('');fx.p[cv.dataset.k]=hex;let inp=card.querySelector('input[type=color][data-k="'+cv.dataset.k+'"]');if(inp)inp.value=hex;let s=vfxSelected();if(s)vfxPanelSig=vfxSig(s);vfxOut();vplHistRec();save();msg('Key color '+hex.toUpperCase())});
 p.addEventListener('dragover',e=>{if(!vfxDragging(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';p.classList.add('drop-on')});
 p.addEventListener('dragleave',e=>{if(!e.relatedTarget||!p.contains(e.relatedTarget))p.classList.remove('drop-on')});
 p.addEventListener('drop',e=>{let t=vfxDragging(e);p.classList.remove('drop-on');if(!t)return;e.preventDefault();e.stopPropagation();let s=vfxSelected();if(s)vfxAdd(s.li,s.c,t);vfxDragType=null});
 return p}
/* what the panel shows (settings included, so an undo redraws it; a slider being dragged updates the signature itself) */
function vfxSig(s){return s.key+'|'+s.L.fxOff+'|'+vplFxHasCtl('fx.L'+(s.li+1)+'.hold')+VFXH.has(s.li)+'|'+!!S.comp.fx?.[s.key]?.off+'|'+s.L.cells[s.c]+'|'+s.L.liveCol+'|'+JSON.stringify(s.list)+'|'+S.vjLoops.length}
let vfxOutT=0;function vfxOutSoon(){if(vfxOutT)return;vfxOutT=vpNextFrame(()=>{vfxOutT=0;vfxOut()})}
function vfxFmt(q,v){if(q.st>=1)return String(Math.round(v));let a=Math.abs(q.mx-q.mn)<=1.5||q.mx<=1?Math.round(v*100)/100:Math.round(v*10)/10;return String(a)}
function vfxParamHtml(fx,q){let v=vfxParam(VFX.get(fx.t),q,fx.p),id='vfx_'+fx.id+'_'+q.k;
 if(q.t==='n')return'<label class="vfx-p" for="'+id+'"><span>'+vfxEsc(q.l)+'</span><input id="'+id+'" type="range" data-k="'+q.k+'" min="'+q.mn+'" max="'+q.mx+'" step="'+q.st+'" value="'+v+'" style="--v:'+((v-q.mn)/(q.mx-q.mn)*100)+'%"><output>'+vfxFmt(q,v)+'</output></label>';
 if(q.t==='c'){let pick=fx.t==='chroma';return'<div class="vfx-p vfx-pc"><span>'+vfxEsc(q.l)+'</span><input type="color" data-k="'+q.k+'" value="'+v+'" aria-label="'+vfxEsc(q.l)+'">'+(pick||window.EyeDropper?'<button type="button" class="vfx-eye" data-fa="eyedrop" data-k="'+q.k+'" title="'+(window.EyeDropper?'Pick the color anywhere on the screen (the stage shows the output)':'Pick the color from the picture below')+'" aria-label="Eyedropper"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M10.6 1.9a1.9 1.9 0 0 1 2.7 2.7l-1.5 1.5.8.8-1.1 1.1-.8-.8-5.4 5.4H3v-2.3l5.4-5.4-.8-.8 1.1-1.1.8.8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></button>':'')+'</div>'}
 if(q.t==='b')return'<label class="vfx-p vfx-pb"><input type="checkbox" data-k="'+q.k+'"'+(v?' checked':'')+'><span>'+vfxEsc(q.l)+'</span></label>';
 return'<label class="vfx-p" for="'+id+'"><span>'+vfxEsc(q.l)+'</span><select id="'+id+'" data-k="'+q.k+'">'+q.o.map((t,i)=>'<option value="'+i+'"'+(i===v?' selected':'')+'>'+vfxEsc(t)+'</option>').join('')+'</select></label>'}
function vfxPanelPaint(){let p=vfxPanelBuild();if(!p)return;let s=vplOn()?vfxSelected():null,show=!!s;
 if(!show){if(!p.hidden){p.hidden=true;vfxPanelSig='';dispatchEvent(new Event('resize'))}return}
 let sig=vfxSig(s);
 if(sig!==vfxPanelSig){vfxPanelSig=sig;let nm=vplLayerName(s.L,s.li),clip=vfxClipName(s.L,s.c),live=s.L.liveCol===s.c;
  p.innerHTML='<div class="vfx-head"><b>EFFECTS</b><span class="vfx-clip"></span>'+(!s.list.length?'':
   '<button type="button" class="vfx-hbtn'+(S.comp.fx[s.key]?.off?' on':'')+'" data-fa="clipoff" aria-pressed="'+!!S.comp.fx[s.key]?.off+'" title="Turn this clip\'s effects off (the FX mark on the clip does the same)">'+(S.comp.fx[s.key]?.off?'CLIP OFF':'CLIP ON')+'</button>'+
   '<button type="button" class="vfx-hbtn'+(s.L.fxOff?' on':'')+'" data-fa="layeroff" aria-pressed="'+!!s.L.fxOff+'" title="Turn the effects of '+vfxEsc(nm)+' off (its clips keep them)">'+(s.L.fxOff?'LAYER OFF':'LAYER ON')+'</button>')+
   (vplFxHasCtl('fx.L'+(s.li+1)+'.hold')?'<span class="vfx-held'+(VFXH.has(s.li)?' on':'')+'" title="Layer '+(s.li+1)+': effects while held has a control: this layer\'s effects show only while it is held">'+(VFXH.has(s.li)?'HELD':'WHILE HELD')+'</span>':'')+
   '</div>'+
   '<div class="vfx-cards">'+s.list.map((fx,i)=>{let d=VFX.get(fx.t);if(!d)return'<section class="vfx-card" data-id="'+fx.id+'"><header><b>'+vfxEsc(fx.t)+'</b><button type="button" class="vfx-x" data-fa="del" aria-label="Remove">×</button></header><p class="vfx-unk">Not in this version of vPresenter.</p></section>';
    return'<section class="vfx-card'+(fx.on?'':' off')+'" data-id="'+fx.id+'" aria-label="'+vfxEsc(d.name)+'"><header><label class="vfx-on" title="On / off"><input type="checkbox" data-fa="on"'+(fx.on?' checked':'')+' aria-label="'+vfxEsc(d.name)+' on"></label><b title="'+vfxEsc(d.desc)+'"><i class="vfx-ic" data-cat="'+d.cat+'"></i>'+vfxEsc(d.name)+'</b>'+
     '<span class="vfx-tools"><button type="button" data-fa="left" title="Earlier in the chain"'+(i?'':' disabled')+' aria-label="Move left">‹</button><button type="button" data-fa="right" title="Later in the chain"'+(i<s.list.length-1?'':' disabled')+' aria-label="Move right">›</button><button type="button" data-fa="reset" title="Back to the default settings" aria-label="Reset">↺</button><button type="button" class="vfx-x" data-fa="del" title="Remove '+vfxEsc(d.name)+'" aria-label="Remove '+vfxEsc(d.name)+'">×</button></span></header>'+
     '<div class="vfx-params">'+d.p.map(q=>vfxParamHtml(fx,q)).join('')+(fx.t==='chroma'?'<canvas class="vfx-pick" data-k="color" width="192" height="108" title="Click the color to remove" aria-label="Clip picture: click the color to remove"></canvas>':'')+'</div></section>'}).join('')+
   '<div class="vfx-dropzone">Drop effects here<br>to add them to this clip</div></div>';
  p.querySelectorAll('canvas.vfx-pick').forEach(cv=>vfxPickPaint(cv,s));
  if(p.hidden){p.hidden=false;dispatchEvent(new Event('resize'))}}
 p.classList.toggle('vfx-flashing',VFXO.flash||VFXO.strobe)}
/* the clip's thumbnail (a frame of the loop), for picking the key color */
function vfxPickPaint(cv,s){let l=S.vjLoops.find(x=>x.id===s.L.cells[s.c]),ctx=cv.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#111';ctx.fillRect(0,0,cv.width,cv.height);if(vplIsFeed(s.L.cells[s.c])){window.vpFeeds?.shot(s.L.cells[s.c],cv);return}if(!l?.thumbnail)return;
 let im=new Image();im.onload=()=>{let r=Math.max(cv.width/im.naturalWidth,cv.height/im.naturalHeight),w=im.naturalWidth*r,h=im.naturalHeight*r;ctx.drawImage(im,(cv.width-w)/2,(cv.height-h)/2,w,h)};im.src=l.thumbnail}
async function vfxEyeDropper(fx,k){if(!window.EyeDropper){msg('Click the color in the clip picture under the eyedropper');return}
 try{let r=await new EyeDropper().open();if(!r?.sRGBHex)return;let hex=r.sRGBHex.toLowerCase();if(!/^#[0-9a-f]{6}$/.test(hex)){let m=/(\d+),\s*(\d+),\s*(\d+)/.exec(hex);if(!m)return;hex='#'+[m[1],m[2],m[3]].map(n=>(+n).toString(16).padStart(2,'0')).join('')}
  fx.p[k]=hex;vfxPanelSig='';vfxPanelPaint();vfxOut();vplHistRec();save();msg('Key color '+hex.toUpperCase())}catch(e){}}
function vfxDragging(e){let t=e.dataTransfer?.types;return vfxDragType||(t&&[...t].includes('application/x-vp-effect')?'?':null)}
/* the library: the EFFECTS tab of the file manager, and the picker of a clip's right-click menu */
function vfxLibHtml(q){q=(q||'').trim().toLowerCase();let out='';
 for(const [cat,label] of VFX_CATS){let items=VFX_LIST.filter(d=>d.cat===cat&&(!q||d.name.toLowerCase().includes(q)||d.desc.toLowerCase().includes(q)));if(!items.length)continue;
  out+='<div class="vfx-cat" role="presentation">'+label+'</div>'+items.map(d=>'<div class="vfx-item" role="option" tabindex="-1" draggable="true" data-fx="'+d.id+'" title="'+vfxEsc(d.desc)+' — drag it onto a clip in VJ LAYERS"><i class="vfx-ic" data-cat="'+d.cat+'"></i><b>'+vfxEsc(d.name)+'</b><span>'+vfxEsc(d.desc)+'</span></div>').join('')}
 return out||'<p class="vfx-none">No effect has that name.</p>'}
function vfxLibWire(root,onPick){let list=root.querySelector('.vfx-lib'),search=root.querySelector('.vfx-search');
 const fill=()=>{list.innerHTML=vfxLibHtml(search.value)};fill();search.addEventListener('input',fill);
 list.addEventListener('dragstart',e=>{let it=e.target.closest('.vfx-item');if(!it)return;vfxDragType=it.dataset.fx;try{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/x-vp-effect',it.dataset.fx);e.dataTransfer.setData('text/plain',VFX.get(it.dataset.fx)?.name||'')}catch(err){}document.body.classList.add('vfx-dragging')});
 list.addEventListener('dragend',()=>{vfxDragType=null;document.body.classList.remove('vfx-dragging');all('#vplGrid .vfx-drop-on').forEach(x=>x.classList.remove('vfx-drop-on'))});
 list.addEventListener('click',e=>{let it=e.target.closest('.vfx-item');if(!it)return;list.querySelectorAll('.vfx-item.sel').forEach(x=>x.classList.remove('sel'));it.classList.add('sel');it.focus({preventScroll:true});if(onPick)onPick(it.dataset.fx)});
 list.addEventListener('dblclick',e=>{let it=e.target.closest('.vfx-item');if(it&&!onPick)vfxAddToSelected(it.dataset.fx)});
 return{fill,list,search}}
/* Enter / double-click in the library: the clip in Effects Settings, else the live clip of the selected layer */
function vfxAddToSelected(t){if(!vplOn()){msg('Effects work on clips in VJ LAYERS');return}let s=vfxSelected();if(s){vfxAdd(s.li,s.c,t);return}
 let C=S.comp,li=C.sel,L=C.layers[li];if(L&&L.liveCol!=null&&L.cells[L.liveCol]){vfxAdd(li,L.liveCol,t);return}msg('Drag the effect onto a clip, or click a clip first')}
function vfxLibKey(e){let a=document.activeElement,pane=a?.closest?.('.vfx-libpane');if(!pane)return false;if(a.classList.contains('vfx-search')){if(e.key==='ArrowDown'){e.preventDefault();pane.querySelector('.vfx-item')?.click();return true}return false}
 let items=[...pane.querySelectorAll('.vfx-item')],i=items.indexOf(a.closest('.vfx-item'));
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();let n=items[Math.max(0,Math.min(items.length-1,i+(e.key==='ArrowDown'?1:-1)))];n?.click();n?.scrollIntoView({block:'nearest'});return true}
 if(e.key==='Enter'&&i>=0){e.preventDefault();vfxAddToSelected(items[i].dataset.fx);return true}
 if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){let s=pane.querySelector('.vfx-search');s.focus();return false}
 return e.key==='ArrowLeft'||e.key==='ArrowRight'||e.key===' '}
window.vfxLibKey=vfxLibKey;
window.vfxLibPane=function(el){if(!el||el.__vfx)return;el.__vfx=true;el.classList.add('vfx-libpane');
 el.innerHTML='<div class="vpf-bar"><span class="vpf-tag">EFFECTS</span><input class="vfx-search" type="search" placeholder="Search effects" aria-label="Search effects" spellcheck="false"></div>'+
  '<p class="vfx-hint">Drag an effect onto a clip in VJ LAYERS. Its settings show in Clip Settings.</p><div class="vfx-lib" role="listbox" aria-label="Effects" tabindex="0"></div>';
 vfxLibWire(el)};
/* right-click on a clip: Add effect… opens the library at the click */
function vfxPick(li,c,x,y){vfxPickClose();let box=document.createElement('div');box.id='vfxPick';box.className='vfx-pickbox vfx-libpane';box.setAttribute('role','dialog');box.setAttribute('aria-label','Add an effect');
 box.innerHTML='<div class="vpf-bar"><span class="vpf-tag">ADD EFFECT</span><input class="vfx-search" type="search" placeholder="Search effects" aria-label="Search effects" spellcheck="false"></div><div class="vfx-lib" role="listbox" aria-label="Effects"></div>';
 document.body.append(box);vfxPickEl=box;let w=vfxLibWire(box,t=>{vfxPickClose();vfxAdd(li,c,t)});
 let r=box.getBoundingClientRect(),m=8;box.style.left=Math.max(m,Math.min(x,innerWidth-r.width-m))+'px';box.style.top=Math.max(m,Math.min(y,innerHeight-r.height-m))+'px';w.search.focus();
 const out=e=>{if(!box.contains(e.target))vfxPickClose()},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();vfxPickClose()}else if(e.key==='Enter'){let it=box.querySelector('.vfx-item.sel')||box.querySelector('.vfx-item');if(it){e.preventDefault();e.stopPropagation();it.click()}}else if(vfxLibKey(e))e.stopPropagation();else if(e.key.length===1||e.key==='Backspace')e.stopPropagation()};
 box.__off=()=>{removeEventListener('pointerdown',out,true);removeEventListener('keydown',key,true)};setTimeout(()=>{addEventListener('pointerdown',out,true);addEventListener('keydown',key,true)},0)}
function vfxPickClose(){if(vfxPickEl){vfxPickEl.__off?.();vfxPickEl.remove();vfxPickEl=null}}
window.vfxPick=vfxPick;
(function(){if(!VP141.ui)return;let g=$('#vplGrid');
 vfxPanelBuild();
 if(g){
  /* drop an effect on a clip */
  const mark=cell=>{all('#vplGrid .vfx-drop-on').forEach(x=>x!==cell&&x.classList.remove('vfx-drop-on'));cell?.classList.add('vfx-drop-on')};
  g.addEventListener('dragover',e=>{if(!vfxDragging(e))return;let cell=e.target.closest('.vpl-cell');e.stopImmediatePropagation();if(!cell||cell.classList.contains('empty')){mark(null);return}e.preventDefault();e.dataTransfer.dropEffect='copy';mark(cell)},true);
  g.addEventListener('dragleave',e=>{if(vfxDragging(e)&&(!e.relatedTarget||!g.contains(e.relatedTarget)))mark(null)},true);
  g.addEventListener('drop',e=>{let t=vfxDragging(e);if(!t)return;e.preventDefault();e.stopImmediatePropagation();mark(null);let cell=e.target.closest('.vpl-cell');if(t==='?')t=e.dataTransfer.getData('application/x-vp-effect');vfxDragType=null;document.body.classList.remove('vfx-dragging');
   if(!cell||!VFX.has(t))return;vfxAdd(+cell.dataset.layer,+cell.dataset.col,t)},true);
  /* 2.0.3: the FX mark on a clip is its on / off switch (vfxClipToggle; it also shows the clip's settings, without playing
     it); playing a clip shows its settings when it has effects */
  g.addEventListener('click',e=>{let b=e.target.closest('.vpl-fxb');if(b){e.preventDefault();e.stopImmediatePropagation();let cell=b.closest('.vpl-cell');vfxClipToggle(+cell.dataset.layer,+cell.dataset.col);return}
   let hit=e.target.closest('.vpl-cell .vpl-hit');if(hit){let cell=hit.closest('.vpl-cell'),li=+cell.dataset.layer,c=+cell.dataset.col,L=S.comp.layers[li];if(L&&L.cells[c]){let k=vplFxKey(L,c);if(S.comp.fxSel!==k){S.comp.fxSel=k;setTimeout(()=>{vplRender();vfxPanelPaint()},0)}}}},true)}
 /* the deck is redrawn by vplRender (render() runs it on every lyric change): keep the panel in step */
 let vr=window.vplRender;if(typeof vr==='function')window.vplRender=function(){let r=vr.apply(this,arguments);try{vfxPanelPaint()}catch(e){}return r};
 /* a new output window gets the flash / blackout state and the alpha setting */
 let po=window.publishOutput;window.publishOutput=function(){let r=po.apply(this,arguments);try{if(typeof outputBus!=='undefined'&&outputBus&&vpBooted){outputBus.postMessage({type:'vp-fxo',...VFXO,pulse:0});outputBus.postMessage({type:'vp-alpha',...vfxAlpha()})}}catch(e){}return r};
 /* commands (keyboard, MIDI): Flash, Blackout, Strobe and effects off. get / set let MIDI hold them (Momentary) or switch them (Toggle) */
 const G='EFFECTS',cmd=(id,label,ctx,run,get,set)=>{vpkAdd(id,G,label,ctx,null,run);let c=VPK_BY[id];c.get=get;c.set=set};
 cmd('fx.flash','Flash (white; MIDI: while held)','any',()=>vfxoPulse(),()=>VFXO.flash,v=>vfxoSet('flash',v));
 cmd('fx.blackout','Blackout (VJ picture to black)','any',()=>vfxoSet('black',!VFXO.black),()=>VFXO.black,v=>vfxoSet('black',v));
 cmd('fx.strobe','Strobe (white flicker)','any',()=>vfxoSet('strobe',!VFXO.strobe),()=>VFXO.strobe,v=>vfxoSet('strobe',v));
 const allOff=v=>{v=!!v;if(vplFxAllOff===v)return;vplFxAllOff=v;vplOutput();msg(v?'All effects off':'Effects on')};
 cmd('fx.all.off','All effects off','layers',()=>allOff(!vplFxAllOff),()=>vplFxAllOff,allOff);
 const layOff=(li,v)=>{let L=S.comp.layers[li];if(!L)return;v=!!v;if(!!L.fxOff===v)return;L.fxOff=v;vplRender();vplOutput();vplHistRec();save()};
 cmd('fx.sel.off','Selected layer: effects off','layers',()=>{let L=S.comp.layers[vpkSelLayer()];if(L)layOff(vpkSelLayer(),!L.fxOff)},()=>!!S.comp.layers[vpkSelLayer()]?.fxOff,v=>layOff(vpkSelLayer(),v));
 for(let li=1;li<=8;li++){let i=li-1;vpkAdd('fx.L'+li+'.off','LAYER '+li,'Layer '+li+': effects off','layers',null,()=>{let L=S.comp.layers[i];if(L)layOff(i,!L.fxOff)});let c=VPK_BY['fx.L'+li+'.off'];c.get=()=>!!S.comp.layers[i]?.fxOff;c.set=v=>layOff(i,v)}
 for(let li=1;li<=8;li++){let i=li-1,id='fx.L'+li+'.hold';vpkAdd(id,'LAYER '+li,'Layer '+li+': effects while held','layers',null,()=>vfxHoldSet(i,!VFXH.has(i)));let c=VPK_BY[id];c.get=()=>VFXH.has(i);c.set=v=>vfxHoldSet(i,v);c.hold=true}
 if(typeof vpkReindex==='function')try{vpkReindex()}catch(e){}
 /* a key given to or taken from "effects while held" turns the gate on or off */
 let vri=window.vpkReindex;if(typeof vri==='function')window.vpkReindex=function(){let r=vri.apply(this,arguments);vfxHoldRefresh();return r};
 /* a pad saved for "effects while held": the grid and outputs drawn while starting could not see it yet (see vplFxGated) */
 setTimeout(()=>{for(let n=1;n<=8;n++)if(vplFxHasCtl('fx.L'+n+'.hold')){vfxHoldRefresh();break}},0);
 /* on / off for MIDI (Momentary holds, Toggle follows the control) on the commands that already switch something */
 const gs=(id,get,set)=>{let c=VPK_BY[id];if(c){c.get=get;c.set=set}};
 gs('lyrics.toggle',()=>!!(lyricsVisible&&!lyricsHiding),v=>{if(v)showLyrics();else hideLyrics()});
 const lt=(i,k,v)=>{let L=S.comp.layers[i];if(L&&!!L[k]!==!!v)window.vpLayers.toggle(i,k)};
 for(const k of ['bypass','solo']){gs('layers.sel.'+k,()=>!!S.comp.layers[vpkSelLayer()]?.[k],v=>lt(vpkSelLayer(),k,v));for(let li=1;li<=8;li++)gs('layers.L'+li+'.'+k,()=>!!S.comp.layers[li-1]?.[k],v=>lt(li-1,k,v))}
 window.vpEffects={list:()=>VFX_LIST.map(d=>({id:d.id,name:d.name,cat:d.cat,params:d.p.map(q=>q.k)})),add:(li,c,t)=>vfxAdd(li,c,t),clear:vfxClear,select:vfxSelect,toggle:(li,c)=>vfxClipToggle(li,c),selected:()=>{let s=vfxSelected();return s&&{layer:s.li,col:s.c,list:JSON.parse(JSON.stringify(s.list))}},
  set:(li,c,i,k,v)=>{let L=S.comp.layers[li],l=L&&vplFxOf(L,c);if(!l?.[i])return false;l[i].p[k]=v;vplOutput();vfxPanelSig='';vfxPanelPaint();return true},
  output:()=>({...VFXO,allOff:vplFxAllOff}),flash:v=>v===undefined?vfxoPulse():vfxoSet('flash',v),blackout:v=>vfxoSet('black',v),strobe:v=>vfxoSet('strobe',v),
  engine:()=>({gl:!!VFXE.gl,failed:VFXE.failed,running:!!VFXE.raf,canvases:document.querySelectorAll('.vpl-fxc').length}),pick:vfxPick};
 vfxPanelPaint()})();
/* Alpha output for the browser outputs (web Project Output / VJ Loop Output): S.webAlpha.project / .vjloop */
function vfxAlpha(){let a=S.webAlpha&&typeof S.webAlpha==='object'?S.webAlpha:{};return{project:a.project===true,vjloop:a.vjloop===true}}
function vfxAlphaSet(kind,on){S.webAlpha={...vfxAlpha(),[kind==='vjloop'?'vjloop':'project']:!!on};save();try{if(typeof outputBus!=='undefined'&&outputBus)outputBus.postMessage({type:'vp-alpha',...vfxAlpha()})}catch(e){}}
vfxKick();
