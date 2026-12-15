// Timed ASR exports. Keep the source time units until rounding to milliseconds.
window.CaptionTranscript = (() => {
  'use strict';
  const expect = (ok, code='asr') => { if (!ok) throw new Error(code); };
  const object = v => v && typeof v === 'object' && !Array.isArray(v);
  const formats = {segments:'whisper', chunks:'transformers', transcription:'whisper_cpp', sentence_info:'funasr'};

  function read(raw) {
    // Validate with the native parser, then keep numeric tokens as strings in a
    // parallel copy. A double alone cannot reliably round ties such as 1.0005.
    let data, literals, members = 0;
    try {
      data = JSON.parse(raw);
      const tokens = /"(?:[^"\\]|\\.)*"|:|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g;
      literals = JSON.parse(raw.replace(tokens, token => {
        if (token[0] === '"') return token;
        if (token === ':') { members++; return token; }
        return '"'+token+'"';
      }));
    } catch { throw new Error('asr'); }
    // A repeated key (including an escaped spelling) loses a member on parse.
    const todo = [data];
    while (todo.length) {
      const node = todo.pop();
      if (!node || typeof node !== 'object') continue;
      const keys = Object.keys(node);
      if (!Array.isArray(node)) members -= keys.length;
      for (const key of keys) if (typeof node[key] === 'object') todo.push(node[key]);
    }
    expect(members === 0, 'duplicate');
    if (Array.isArray(data)) {
      expect(data.length === 1 && object(data[0]) && Object.hasOwn(data[0], 'sentence_info'));
      data = data[0];
      literals = literals[0];
    }
    expect(object(data));
    const keys = Object.keys(formats).filter(k => Object.hasOwn(data,k));
    expect(keys.length === 1 && Array.isArray(data[keys[0]]));
    const key = keys[0];
    return {format:formats[key], rows:data[key], literals:literals[key]};
  }

  function pair(row, format) {
    if (format === 'transformers') {
      expect(Array.isArray(row.timestamp) && row.timestamp.length === 2, 'asrtime');
      return row.timestamp;
    }
    if (format === 'whisper_cpp') {
      expect(object(row.offsets), 'asrtime');
      return [row.offsets.from, row.offsets.to];
    }
    return [row.start, row.end];
  }

  function milliseconds(value, token, seconds) {
    expect(Number.isFinite(value) && value >= 0, 'asrtime');
    if (!seconds) {
      expect(Number.isSafeInteger(value) && /^-?\d+$/.test(token), 'asrtime');
      return value;
    }
    const [mantissa, exponent='0'] = token.toLowerCase().split('e');
    if (value === 0) {
      expect(!mantissa.startsWith('-') || !/[1-9]/.test(mantissa), 'asrtime');
      return 0;
    }
    const [whole, fraction=''] = mantissa.split('.');
    const digits = whole + fraction;
    const cut = whole.length + Number(exponent) + 3;
    if (cut < 0) return 0;
    const ms = Number(digits.slice(0,cut).padEnd(cut,'0')) + (digits[cut] >= '5' ? 1 : 0);
    expect(Number.isSafeInteger(ms), 'asrtime');
    return ms;
  }

  function parse(raw) {
    const {format, rows, literals} = read(raw);
    const seconds = format === 'whisper' || format === 'transformers';
    const cues = [];
    rows.forEach((row,i) => {
      expect(object(row) && typeof row.text === 'string');
      const speaker = key => typeof row[key] === 'string' ||
        (Number.isSafeInteger(row[key]) && /^-?\d+$/.test(literals[i][key]));
      if (Object.hasOwn(row,'spk')) expect(speaker('spk'));
      if (format === 'whisper_cpp' && Object.hasOwn(row,'speaker')) {
        expect(speaker('speaker') && (!Object.hasOwn(row,'spk') || row.spk === row.speaker));
      }
      const [a,b] = pair(row,format);
      const [first,last] = pair(literals[i],format);
      const start = milliseconds(a,first,seconds), end = milliseconds(b,last,seconds);
      expect(a <= b && start <= end, 'asrtime');
      const text = row.text.trim().replace(/\s+/gu,' ');
      if (text && end > start) cues.push({start, end, text});
    });
    cues.sort((a,b) => a.start-b.start);
    return {format, cues, skipped:rows.length-cues.length};
  }

  function render(result, includeText=false) {
    const srt = [], vtt = ['WEBVTT\n\n'];
    result.cues.forEach(({start,end,text},i) => {
      const words = includeText ? text : 'Cue '+(i+1);
      expect(!/[\x00-\x1f\x7f-\x9f]|-->|<[/!?a-zA-Z]|\{\\|[\ud800-\udfff]/u.test(words), 'markup');
      const safe = words.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
      const a = window.CaptionFiles.time(start), b = window.CaptionFiles.time(end);
      srt.push((i+1)+'\n'+a.replace('.',',')+' --> '+b.replace('.',',')+'\n'+words+'\n\n');
      vtt.push(a+' --> '+b+'\n'+safe+'\n\n');
    });
    return {srt:srt.join(''), vtt:vtt.join('')};
  }

  return {parse, render};
})();
