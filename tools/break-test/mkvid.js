window.__mkvid=async(color,ms=1500)=>{
  let c=document.createElement('canvas');c.width=320;c.height=180;let g=c.getContext('2d');
  let mime=['video/mp4;codecs=avc1.42E01E','video/mp4;codecs=avc1','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime)throw new Error('no mp4 recorder');
  let st=c.captureStream(30),rec=new MediaRecorder(st,{mimeType:mime}),chunks=[];rec.ondataavailable=e=>chunks.push(e.data);
  let t0=performance.now(),raf;const draw=()=>{let t=(performance.now()-t0)/1000;g.fillStyle=color;g.fillRect(0,0,320,180);g.fillStyle='#fff';g.fillRect((t*120)%320,80,40,20);};raf=setInterval(draw,33);draw();
  rec.start(200);await new Promise(r=>setTimeout(r,ms));rec.stop();await new Promise(r=>rec.onstop=r);clearInterval(raf);
  return new Blob(chunks,{type:'video/mp4'});
};
// The first recording in a freshly started app can come back empty: record again (up to 3 times).
{const rec1=window.__mkvid;window.__mkvid=async(color,ms)=>{let b;for(let i=0;i<3;i++){b=await rec1(color,ms);if(b.size>0)return b}return b}}
window.__addLoop=async(name,color)=>{let b=await __mkvid(color);return handleVJFile(new File([b],name,{type:'video/mp4'}))};
'ok'
