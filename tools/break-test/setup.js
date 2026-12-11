// Injected into the main window: helpers for break tests. Songs come from the app's own library.
window.__bt = {
  pick(title) { const e = libraryEntries.find(x => String(x.title).toUpperCase() === title.toUpperCase()) || libraryEntries.find(x => String(x.title).toUpperCase().includes(title.toUpperCase())); return e; },
  load(titles) {
    cancelLyricMotion();
    S.songs = [];
    for (const t of titles) {
      const e = this.pick(t); if (!e) throw new Error('missing ' + t);
      const lines = standardSongLines(e.title, e.lines.join('\n'));
      S.songs.push({ name: e.title, lines, settings: defaultSongSettings() });
    }
    S.song = 0; S.live = 0; lyricsVisible = true; lyricsHiding = false;
    restoreSongSettings(0); render(); save();
    return S.songs.map(s => s.name + ' (' + s.lines.length + ')');
  },
  state() {
    const t = $('#outputText');
    return { song: S.song, live: S.live, pending: pendingLyric, visible: lyricsVisible, hiding: lyricsHiding, wait: lyricTransitionPending,
      text: t.textContent, expect: song() ? formatOutputLyric(song().lines[S.live] || '') : null, opacity: getComputedStyle(t).opacity,
      badge: $('#lyricsState').textContent, modal: $('#modal').classList.contains('open') };
  }
};
'ok'
