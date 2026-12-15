// Local file readers for the Jev-Tiny caption check. Intervals are half-open. Use milliseconds for media and 16 kHz samples for Tiny.
window.CaptionFiles = (() => {
  'use strict';
  const rate = 16000, step = 2560;
  const expect = (ok, reason) => { if (!ok) throw new Error(reason); };

  function samples(buffer) {
    const b = new DataView(buffer);
    const id = n => b.getUint32(n), size = n => b.getUint32(n, true), value = n => b.getUint16(n, true);
    // RIFF/WAVE, one PCM format chunk and one data chunk. Skip padded ancillary chunks.
    expect(b.byteLength >= 44 && id(0) === 0x52494646 && id(8) === 0x57415645 &&
      size(4) + 8 === b.byteLength, 'wav');
    let format = false, count = 0;
    for (let n = 12; n < b.byteLength;) {
      expect(n + 8 <= b.byteLength, 'wav');
      const length = size(n + 4), next = n + 8 + length + length % 2;
      expect(next <= b.byteLength, 'wav');
      if (id(n) === 0x666d7420) { // fmt
        expect(!format && length >= 16 && value(n+8) === 1 && value(n+10) === 1 &&
          size(n+12) === rate && size(n+16) === rate * 2 && value(n+20) === 2 && value(n+22) === 16, 'wav');
        format = true;
      } else if (id(n) === 0x64617461) { // data
        expect(format && !count && length > 0 && length % 2 === 0, 'wav');
        count = length / 2;
      }
      n = next;
    }
    expect(count, 'wav');
    return count;
  }

  function probabilities(raw, count) {
    // The accepted CLI schema has no colons inside keys or string values.
    // Count object members before and after parsing to reject duplicate keys.
    let fields = 0;
    const keys = (obj, total) => {
      expect(obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length === total, 'vad');
      fields += total;
    };
    let data;
    try { data = JSON.parse(raw); } catch { throw new Error('vad'); }
    keys(data, 6);
    const length = Math.ceil(count / step);
    const padding = length * step - count;
    expect(data.streaming === true && data.sample_rate === rate && data.chunk_samples === step &&
      Array.isArray(data.steps), 'vad');
    expect(data.audio_samples === count, 'duration');
    expect(data.steps.length === length && data.padded_samples === padding, 'vad');
    const scores = data.steps.map((row, i) => {
      const end = Math.min((i+1) * step, count);
      const pad = i+1 === length ? padding : 0;
      keys(row, pad ? 5 : 4);
      expect(row.step === i+1 && row.end_sample === end && row.time_seconds === end / rate &&
        (!pad || row.padded_samples === pad), 'vad');
      keys(row.response, 2);
      expect(row.response.model === 'qwen-audio-3.1-jev-tiny', 'vad');
      keys(row.response.answers, 1);
      const answer = row.response.answers.vad;
      keys(answer, 2);
      expect(answer.type === 'noul' && Number.isFinite(answer.noul) && answer.noul >= 0 && answer.noul <= 1, 'vad');
      return answer.noul;
    });
    expect((raw.match(/:/g) || []).length === fields, 'vad');
    return scores;
  }

  function captions(raw, count, format='srt', unitsPerMs=16, withText=false) {
    const web = format === 'vtt';
    const pattern = web ? /^(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})$/ :
                          /^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/;
    function time(s) {
      const m = pattern.exec(s);
      expect(m, 'srt');
      return ((Number(m[1] || 0)*60 + Number(m[2]))*60 + Number(m[3]))*1000 + Number(m[4]);
    }
    expect(!raw.includes('\0'), 'srt');
    const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    let start = 0, end = lines.length;
    while (lines[start] === '\n') start++;
    while (end > start && lines[end-1] === '\n') end--;
    const content = lines.slice(start, end);
    const blocks = content.trim() ? content.split(/\n(?:[ \t]*\n)+/) : [];
    if (web) expect(blocks.length && blocks.shift().trim() === 'WEBVTT', 'srt');
    const cues = [];
    for (const block of blocks) {
      const parts = block.split('\n');
      if (!web) expect(/^\d+$/.test(parts[0].trim()), 'srt');
      const i = web && parts[0].includes('-->') ? 0 : 1;
      expect(parts.length >= i+2, 'srt');
      const pair = parts[i].trim().split(/\s+/);
      const words = parts.slice(i+1).join('\n');
      expect(pair.length === 3 && pair[1] === '-->' && !words.includes('-->'), 'srt');
      const start = time(pair[0]), end = time(pair[2]);
      expect(start <= end && end <= Math.ceil(count / unitsPerMs), 'clock');
      const a = Math.min(start*unitsPerMs, count), b = Math.min(end*unitsPerMs, count);
      if (a < b && words.trim()) cues.push(withText ? [a,b,words] : [a,b]);
    }
    return cues.sort((a,b) => a[0]-b[0]);
  }

  // Use only cue boundaries. The result may include silence, music or undetected speech.
  function coverage(input, minimum) {
    const {count, units, cues, format} = input;
    const ms = n => Math.round(n*1000/units);
    let cursor = 0;
    const gaps = [];
    function keep(end) {
      if (end-cursor >= minimum*units/1000) gaps.push({start_ms:ms(cursor), end_ms:ms(end)});
    }
    for (const [a,b] of cues) {
      keep(a);
      cursor = Math.max(cursor,b);
    }
    keep(count);
    return {mode:'timing_only', format, duration_ms:ms(count), cues_used:cues.length,
            min_gap_ms:minimum, gaps};
  }

  function append(list, start, end) {
    const last = list[list.length - 1];
    if (last && start <= last.end_sample) last.end_sample = Math.max(last.end_sample, end);
    else list.push({start_sample:start, end_sample:end});
  }

  function check(input, threshold, minimum, pad) {
    const {count, scores, cues} = input;
    const speech = [], gaps = [], regions = [], frames = [];
    scores.forEach((score,i) => {
      if (score >= threshold) append(speech, i*step, Math.min(count, (i+1)*step));
    });
    // Filter before adding context. One long caption can cover several speech runs.
    const keep = (a,b) => { if (b-a >= minimum*16) gaps.push({start_sample:a, end_sample:b}); };
    let index = 0;
    for (const r of speech) {
      let start = r.start_sample;
      while (index < cues.length && cues[index][0] < r.end_sample) {
        const [a,b] = cues[index];
        keep(start,a);
        start = Math.max(start,b);
        if (b > r.end_sample) break;
        index++;
      }
      keep(start, r.end_sample);
    }
    for (const g of gaps) append(regions, Math.max(0, g.start_sample-pad*16), Math.min(count, g.end_sample+pad*16));
    for (const r of regions) {
      const a = Math.floor(r.start_sample/160);
      const b = Math.min(Math.floor(count/160), Math.ceil(r.end_sample/160));
      if (a < b) append(frames, a, b);
    }
    const times = frames.flatMap(f => [f.start_sample, f.end_sample]).map(t => (t/100).toFixed(2));
    return {sample_rate:rate, audio_samples:count, threshold, pad_ms:pad,
      caption_check:{format:input.format || 'srt', cues_used:cues.length, min_gap_ms:minimum, gaps}, regions,
      whisper_clip_timestamps:times.join(',') || null};
  }

  function time(ms) {
    const two = n => String(n).padStart(2,'0');
    return two(Math.floor(ms/3600000))+':'+two(Math.floor(ms/60000)%60)+':'+
      two(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0');
  }

  function vtt(gaps, timing=false) {
    return 'WEBVTT\n\n'+gaps.map((g,i) =>
      time(timing ? g.start_ms : Math.round(g.start_sample/16))+' --> '+
      time(timing ? g.end_ms : Math.round(g.end_sample/16))+'\n'+
      (timing ? 'No caption ' : 'Check captions ')+(i+1)+'\n\n').join('');
  }
  return {samples, probabilities, captions, coverage, check, time, vtt};
})();
