// Wireless Control's live preview (electron/control-rtc.cjs): a hidden window whose own process captures Project Output
// (or the stage in the main window while Project Output is closed) and sends it to each phone as WebRTC video: 30 frames a
// second, hardware encoded where the computer can, over the local network only (no outside servers). It never runs in the
// main window's process, which also draws Project Output.
const { ipcRenderer } = require("electron");

let raw = null;      // the capture
let out = null;      // what the phones get: the capture cropped to the picture
let crop = null;     // the picture inside the captured window, as fractions; "hold" = keep the last frame (a dialog covers the stage)
let sourceKey = "";
const pcs = new Map(); // viewer key -> RTCPeerConnection

async function capture(src) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: src.id, maxWidth: src.maxWidth, maxHeight: src.maxHeight, maxFrameRate: 30 } }
  });
  return stream.getVideoTracks()[0];
}

// The capture goes through a cropper (insertable streams): only the picture is sent, at the size it was captured.
function cropped(track) {
  if (typeof MediaStreamTrackProcessor !== "function" || typeof MediaStreamTrackGenerator !== "function") return track;
  const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
  const gen = new MediaStreamTrackGenerator({ kind: "video" });
  const writer = gen.writable.getWriter();
  (async () => {
    for (;;) {
      let r;
      try { r = await reader.read(); } catch { break; }
      if (r.done) break;
      const f = r.value;
      if (crop === "hold") { f.close(); continue; }
      let frame = f;
      if (crop) {
        const W = f.displayWidth, H = f.displayHeight;
        let x = Math.round(crop.x * W / 2) * 2, y = Math.round(crop.y * H / 2) * 2;
        let w = Math.round(crop.w * W / 2) * 2, h = Math.round(crop.h * H / 2) * 2;
        x = Math.max(0, Math.min(W - 2, x)); y = Math.max(0, Math.min(H - 2, y));
        w = Math.max(2, Math.min(W - x, w)); h = Math.max(2, Math.min(H - y, h));
        if (w < W || h < H) {
          try { frame = new VideoFrame(f, { visibleRect: { x, y, width: w - (w & 1), height: h - (h & 1) } }); } catch { frame = f; }
          if (frame !== f) f.close();
        }
      }
      try { await writer.write(frame); } catch { try { frame.close(); } catch {} break; }
    }
  })();
  gen.contentHint = "motion";
  return gen;
}

async function setSource(src) {
  crop = src.crop || null;
  if (!src.id || src.key === sourceKey) return;
  let track = null;
  try { track = await capture(src); } catch (e) { console.warn("vPresenter live preview: no capture:", e && (e.name + " " + e.message)); track = null; }
  if (!track) return;
  track.contentHint = "motion";
  const old = raw, oldOut = out;
  raw = track; out = cropped(track); sourceKey = src.key;
  for (const pc of pcs.values()) for (const s of pc.getSenders()) s.replaceTrack(out).catch(() => {});
  if (old) old.stop();
  if (oldOut && oldOut !== old) oldOut.stop();
}

function gathered(pc, ms) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise(resolve => {
    const t = setTimeout(resolve, ms);
    pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); resolve(); } });
  });
}

function close(key) {
  const pc = pcs.get(key);
  if (!pc) return;
  pcs.delete(key);
  try { pc.close(); } catch {}
  ipcRenderer.send("vp:rtc-viewers", pcs.size);
}

async function answer(key, sdp) {
  close(key);
  const pc = new RTCPeerConnection({ iceServers: [] }); // the phones are on this network: no outside servers
  pcs.set(key, pc);
  ipcRenderer.send("vp:rtc-viewers", pcs.size);
  let quiet = 0;
  pc.addEventListener("connectionstatechange", () => {
    const s = pc.connectionState;
    clearTimeout(quiet);
    if (s === "failed" || s === "closed") close(key);
    else if (s === "disconnected") quiet = setTimeout(() => close(key), 8000); // a phone that went away
  });
  await pc.setRemoteDescription({ type: "offer", sdp });
  const tr = pc.getTransceivers().find(t => t.receiver && t.receiver.track && t.receiver.track.kind === "video");
  if (!tr) throw new Error("no video in the offer");
  tr.direction = "sendonly";
  await tr.sender.replaceTrack(out);
  // H.264 first (most computers encode it in hardware and every phone decodes it in hardware), then VP8
  const rank = c => /h264/i.test(c.mimeType) ? (/packetization-mode=1/.test(c.sdpFmtpLine || "") ? (/42e01f/i.test(c.sdpFmtpLine || "") ? 0 : 1) : 2) : /vp8/i.test(c.mimeType) ? 3 : /rtx|red|ulpfec|flexfec/i.test(c.mimeType) ? 9 : 4;
  for (const C of [RTCRtpSender, RTCRtpReceiver]) { // Chromium checks the list against one or the other, by version
    try { tr.setCodecPreferences(C.getCapabilities("video").codecs.slice().sort((a, b) => rank(a) - rank(b))); break; } catch (e) { console.warn("vPresenter live preview: codec order:", e && e.message); }
  }
  await pc.setLocalDescription(await pc.createAnswer());
  try {
    const p = tr.sender.getParameters();
    p.degradationPreference = "maintain-framerate"; // smooth first: on a weak link the picture gets softer, not choppier
    if (p.encodings && p.encodings[0]) { p.encodings[0].maxBitrate = 3500000; p.encodings[0].maxFramerate = 30; }
    await tr.sender.setParameters(p);
  } catch {}
  await gathered(pc, 1500);
  return pc.localDescription.sdp;
}

ipcRenderer.on("vp:rtc-source", (event, src) => { setSource(src || {}).catch(() => {}); });
ipcRenderer.on("vp:rtc-offer", async (event, id, key, sdp) => {
  let sdpOut = null;
  try { sdpOut = await answer(key, String(sdp || "")); } catch { close(key); sdpOut = null; }
  ipcRenderer.send("vp:rtc-answer", id, sdpOut);
});
ipcRenderer.on("vp:rtc-close", (event, key) => { if (key === "*") for (const k of [...pcs.keys()]) close(k); else close(key); });
ipcRenderer.on("vp:rtc-stats", async (event, id) => {
  const list = [];
  for (const [key, pc] of pcs) {
    let fps = 0, w = 0, h = 0, codec = "", sent = 0;
    try {
      const st = await pc.getStats();
      st.forEach(r => { if (r.type === "outbound-rtp" && r.kind === "video") { fps = r.framesPerSecond || 0; w = r.frameWidth || 0; h = r.frameHeight || 0; sent = r.framesSent || 0; const c = r.codecId && st.get(r.codecId); codec = c ? c.mimeType : ""; } });
    } catch {}
    list.push({ key, state: pc.connectionState, fps, w, h, codec, sent });
  }
  ipcRenderer.send("vp:rtc-answer", id, { viewers: list, source: sourceKey, crop });
});
