// All cue times here are integer milliseconds. Always derive a new preview
// from the input to avoid cumulative rounding or losing a cue on reset.
window.CaptionShift = (() => {
  'use strict';
  function read(raw, format) {
    if (format === 'json') return window.CaptionTranscript.parse(raw).cues;
    const names = {amp:'&', lt:'<', gt:'>', lrm:'\u200e', rlm:'\u200f', nbsp:'\u00a0'};
    return window.CaptionFiles.captions(raw, Number.MAX_SAFE_INTEGER, format, 1, true)
      .map(([start,end,words]) => {
        // Decode WebVTT entities exactly once. Never interpret markup as HTML.
        if (format === 'vtt') words = words.replace(/&(amp|lt|gt|lrm|rlm|nbsp);/g, (_,name) => names[name]);
        return {start, end, text:words.trim().replace(/\s+/gu,' ')};
      });
  }

  function shift(original, offset, duration) {
    if (!Number.isSafeInteger(offset)) throw Error('offset');
    let clipped = 0, removed = 0;
    const cues = [];
    for (const row of original) {
      const a = row.start + offset, b = row.end + offset;
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) throw Error('offset');
      const start = Math.max(0, a), end = Math.min(b, duration);
      if (start >= end) { removed++; continue; }
      if (start !== a || end !== b) clipped++;
      cues.push({start, end, text:row.text});
    }
    return {cues, clipped, removed};
  }

  // Score the union so two overlapping captions cannot count speech twice.
  function speech(cues, scores, duration) {
    const regions = [];
    for (const {start, end} of cues) {
      const last = regions[regions.length-1];
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else regions.push({start,end});
    }
    let index = 0, total = 0, covered = 0;
    scores.forEach((score,i) => {
      if (score < 0.5) return;
      const a = i*160, b = Math.min(duration,a+160);
      total += b-a;
      while (regions[index] && regions[index].end <= a) index++;
      for (let j=index; j<regions.length && regions[j].start < b; j++) {
        covered += Math.min(b,regions[j].end)-Math.max(a,regions[j].start);
      }
    });
    return {total, covered};
  }
  return {read, shift, speech};
})();
