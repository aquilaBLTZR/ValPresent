// DHPrompter's songs as vPresenter's library entries: which of its texts are songs, and their lyrics as plain lines.
// Used by the app (dhprompter.cjs, new songs) and by tools/dhn-library/convert.cjs (the library that comes with the app).
const text = h => String(h).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(div|p)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
const PROGRAM = [/^\[(PROMPTER|FOR PROMPTER|PRE-PROGRAM|PROGRAM|NOTIFICATION|PLAYLIST)/i, /^PROMPTER \[/i, /\|\s*\d{6,7}\b/, /\bPROGRAM\b|\bPROG$|LINE-?UP|PROMPTER|^LMI DAY|^BAPTISM DAY|^SPBB|PAGBATI|GREETINGS|APPROVED DATES|GATHERING BATCHES|ORIENTATION|WEDDING|^INTERACTIVE$|^TG NAV$|^DH |^KAKT$|^MUSIC 1$|CELEBRANTS|WELCOME KUYA|GENERAL ASSEMBLY|THANKSGIVING CHANT|^NMS 2003$|TEATRO KRISTIANO|^05-Dec|^ADD JINGLE$/i];
// song, archived, program (event run-sheets, greetings), playlist or empty
function classify(s) {
  if (typeof s.content !== "string") return "playlist";
  if (!text(s.content)) return "empty";
  const t = s.title.trim();
  if (/^\[ARCHIVED\]/i.test(t)) return "archived";
  if (/^MALIGAYANG PAGBATI/i.test(t)) return "song";
  if (PROGRAM.some(r => r.test(t))) return "program";
  return "song";
}

const ENT = { "&amp;": "&", "&nbsp;": " ", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
// The language by DHPrompter's own colours (its multilang-generator.js): purple the second language, blue Portuguese, italic Spanish.
const colour = attrs => { const c = /(?:^|[;"'\s])color\s*[:=]\s*["']?\s*([^;"'>]+)/i.exec(attrs)?.[1].replace(/\s/g, "").toLowerCase(); return !c ? null : /^(rgb\(153,0,255\)|#9900ff|#90f|purple)$/.test(c) ? "e" : /^(blue|#0000ff|#00f|rgb\(0,0,255\))$/.test(c) ? "p" : "o"; };
// HTML -> [{text, italic, k}] lines. <br> and literal \n always break; <div>/<p> break unless already at line start.
function htmlToLines(html) {
  const lines = []; let cur = "", curItalic = false, curHasText = false, k = null; const stack = [];
  const italicNow = () => stack.some(x => x.italic), colourNow = () => stack.findLast(x => x.colour)?.colour || "o";
  const push = () => { lines.push({ text: cur, italic: curItalic && curHasText, k: curItalic && curHasText ? "s" : k || "o" }); cur = ""; curItalic = false; curHasText = false; k = null; };
  const re = /<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g; let m;
  while ((m = re.exec(html))) {
    if (m[3] != null) {
      const parts = m[3].replace(/&[a-z#0-9]+;/gi, e => ENT[e.toLowerCase()] ?? " ").split("\n");
      parts.forEach((p, i) => { if (i > 0) push(); if (p.trim()) { if (!curHasText) { curItalic = italicNow(); k = colourNow(); } else if (!italicNow()) curItalic = false; curHasText = true; } cur += p; });
      continue;
    }
    const tag = m[1].toLowerCase(), closing = m[0][1] === "/", attrs = m[2] || "";
    if (tag === "br") { push(); continue; }
    const block = tag === "div" || tag === "p";
    if (block && (cur !== "" || curHasText)) push();
    if (closing) { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === tag) { stack.splice(i, 1); break; } }
    else stack.push({ tag, italic: !block && (tag === "i" || tag === "em" || /italic/i.test(attrs)), colour: colour(attrs) });
  }
  if (cur !== "" || curHasText) push();
  return lines.map(l => ({ ...l, text: l.text.replace(/\u2011/g, "-").replace(/[\u00a0\u200b\u200c\u200d\ufeff]/g, " ").replace(/\s+/g, " ").trim() }));
}
const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const isUpper = s => /[A-Za-z]/.test(s) && s === s.toUpperCase();
const CREDIT = /^(composed|written|lyrics|music|words|arranged|arrangement|adapted)\b.*\bby\b/i;
const CREDITS = /^\(?(composed|lyrics|music|words|arranged|adaptation|adapted)\b|\((adaptation|version)\b.*\)$/i;
const MARKER = /^(\(?\s*)(instrumental|interlude|intro|outro|chorus|verse|bridge|coda|refrain|pre-?chorus|ad[- ]?lib|repeat|modulation|key change|ending|end)(\s*\d*\s*[:.)]?\s*)$/i;
const ROMAN = /^[ivxIVX]{1,5}[.)]?$/;
// The lyrics alone: without the title and credits on top and the section markers. {lines, removed, g: the language of each line}
function cleanLines(raw, title) {
  let L = raw.slice(); const removed = [];
  while (L.length && !L[0].text) L.shift();
  // header block = lines before the first blank line
  const blank = L.findIndex(l => !l.text);
  if (blank > 0 && blank <= 4) {
    const head = L.slice(0, blank), nt = norm(title);
    const headerish = l => { const n = norm(l.text); return l.italic || CREDIT.test(l.text) || /^\(.*\)$/.test(l.text) || isUpper(l.text) || (n && (nt.includes(n) || n.includes(nt))); };
    if (headerish(head[0]) && head.every(headerish)) { head.forEach((l, i) => removed.push({ line: i + 1, text: l.text, type: "header (title/credit)", k: l.k })); L = L.slice(blank); }
  } else if (L.length && norm(L[0].text) === norm(title)) { removed.push({ line: 1, text: L[0].text, type: "header (title)" }); L.shift(); }
  const out = [];
  L.forEach((l, i) => {
    if (l.text && (MARKER.test(l.text) || ROMAN.test(l.text) || /^[*\-_=~]{3,}$/.test(l.text))) removed.push({ line: i + 1, text: l.text, type: "section marker" });
    else if (l.text || out.at(-1)?.text) out.push(l); // no two empty lines together, none at the start
  });
  while (out.length && !out.at(-1).text) out.pop();
  return { lines: out.map(l => l.text), removed, g: out.map(l => !l.text ? "-" : CREDITS.test(l.text) ? "c" : l.k).join("") };
}

const LANGS = [["english_content", "ENGLISH", "en"], ["portuguese_content", "PORTUGUESE", "pt"], ["spanish_content", "SPANISH", "es"], ["multi_content", "MULTI-LANGUAGE", "multi"]];
// DHPrompter's records -> [{title, base: the song's own title, lines, g?, removed, song, language}]: each song, then its translations that differ from it.
function songsOf(records) {
  const songs = records.filter(s => s && typeof s.title === "string" && classify(s) === "song"), base = s => s.title.trim().replace(/\s+/g, " "), byTitle = new Map(), name = new Map(), out = [];
  // The same title twice: the newest keeps it, older ones get a suffix.
  for (const s of songs) { const k = base(s).toUpperCase(); byTitle.set(k, [...(byTitle.get(k) || []), s]); }
  for (const l of byTitle.values()) l.sort((a, b) => String(b.modified).localeCompare(String(a.modified))).forEach((s, i) => name.set(s, base(s) + (i === 0 ? "" : i === 1 ? " (OLDER COPY)" : ` (OLDER COPY ${i})`)));
  for (const s of songs) {
    const title = name.get(s), main = cleanLines(htmlToLines(s.content), title);
    out.push({ title, base: title, lines: main.lines, removed: main.removed, song: s, language: "main" });
    for (const [field, label, language] of LANGS) {
      if (!s[field] || typeof s[field] !== "string") continue;
      const t = cleanLines(htmlToLines(s[field]), title);
      if (!t.lines.length || norm(t.lines.join(" ")) === norm(main.lines.join(" "))) continue;
      const g = language === "multi" && /[eps]/.test(t.g) ? { g: t.g } : {}; // no colours at all: nothing to tell the languages apart by
      out.push({ title: `${title} (${label})`, base: title, lines: t.lines, ...g, removed: t.removed, song: s, language });
    }
  }
  return out.filter(x => x.lines.some(Boolean));
}
// The language of each line of a multilanguage text without colours, from the words: (index: the library) -> tag(lines, title), one letter per line
function tagger(index) {
  /* word lists */
  const N={o:new Map(),e:new Map(),p:new Map(),s:new Map()},T={},add=(k,x)=>x.lines.forEach(l=>norm(l).split(' ').forEach(w=>w&&N[k].set(w,(N[k].get(w)||0)+1)));
  const EN=/\b(the|and|of|you|your|we|our|is|to|in|for|with|my|me|will|that|are|i|us|it|on|he|his)\b/g,isEn=t=>(t.match(EN)||[]).length/Math.max(1,t.split(' ').length)>.18;
  for(const x of index){const k=/\((ENGLISH|PORTUGUESE|SPANISH|MULTI-LANGUAGE)\)$/.exec(x.title)?.[1];if(k!=='MULTI-LANGUAGE')add(k==='ENGLISH'?'e':k==='PORTUGUESE'?'p':k==='SPANISH'?'s':isEn(norm(x.lines.join(' ')))?'e':'o',x)}
  for(const k in N)T[k]=[...N[k].values()].reduce((a,b)=>a+b,0);
  const score=l=>{const w=norm(l).split(' ').filter(Boolean),r={};for(const k in N)r[k]=w.reduce((s,x)=>s+Math.log(((N[k].get(x)||0)+.05)/(T[k]+5e3)),0);return r};
  /* A block goes original, English, Portuguese, Spanish (some leave one out, long lines take two rows, some blocks hold two
     rounds): the likeliest path through each block. The original is Tagalog or English: what the song's first rows say. */
  return function tag(lines,title){const blocks=[];let b=[];lines.concat('').forEach((l,i)=>{if(l.trim())b.push(i);else{if(b.length)blocks.push(b);b=[]}});
   const first=blocks.slice(1).map(b=>lines[b[0]]).join(' '),q=score(first),orig=q.e>q.o?'e':'o',ST=['o','e','p','s'],ORD='oeps',g=lines.map(()=>'-');
   for(const b of blocks){let V=null;const back=[];for(const i of b){const s=score(lines[i]),E=k=>s[k==='o'?orig:k==='e'&&orig==='e'?'o':k],n={},bk={};
     for(const k of ST){let best=-1/0,from=null;if(!V){best=k==='o'?0:-3}else for(const j of ST){const c=V[j]-(j===k?1.2:ORD.indexOf(k)>ORD.indexOf(j)?0:k==='o'?.8:4);if(c>best){best=c;from=j}}n[k]=best+E(k);bk[k]=from}
     V=n;back.push(bk)}
    let k=ST.reduce((a,c)=>V[c]>V[a]?c:a);for(let i=b.length-1;i>=0;i--){g[b[i]]=k;k=back[i][k]}
    /* DHN Prompter puts the song's own line first, in whichever of the two it is sung; a first block without one lost its title (scroll.js adds it) */
    for(const i of b)if(!/\p{L}/u.test(lines[i]))g[i]='o';
    const t=b.filter(i=>/\p{L}/u.test(lines[i])&&!CREDITS.test(lines[i].trim())),two=t.some(i=>g[i]==='o');
    if(t.length&&g[t[0]]==='e'&&(two||b!==blocks[0]))for(const i of t)g[i]=g[i]==='e'?'o':g[i]==='o'?'e':g[i];
    if(b===blocks[0]&&!two)for(const[n,i]of t.entries())if(norm(title.replace(/\(MULTI-LANGUAGE\)$/,'')).includes(norm(lines[i]))&&(!n||n===1&&g[t[0]]==='o'&&norm(lines[i])!==norm(lines[t[0]])))g[i]='o'}
   return lines.map((l,i)=>l.trim()?CREDITS.test(l.trim())?'c':g[i]:'-').join('')};
}
// A text of songsOf as the library keeps it. A multilanguage one: g = the language of each line, t = the title rows that were taken off its top,
// [[language, text], ...], for the scrolling lyrics. tag(): the tagger, for a text without colours.
function entryOf({ title, lines, g, removed, language }, tag) {
  if (language !== "multi") return { title, lines };
  const head = removed.filter(r => /^header/.test(r.type)), k = g ? head.map(r => CREDITS.test(r.text) ? "c" : r.k || "o") : head.length ? tag()([...head.map(r => r.text), "", ...lines], title) : "";
  return { title, lines, g: g || tag()(lines, title), ...(head.length ? { t: head.map((r, i) => [k[i], r.text]) } : {}) };
}
module.exports = { classify, htmlToLines, songsOf, tagger, entryOf };
