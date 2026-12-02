(() => {
  // Each illustration depicts the listening task. Only the waveform at the foot
  // of the scene uses measurements from the recording.
  const ink='#e5ddff', jade='#8be2c5', gold='#f6cc83', lilac='#a591e1';
  const line=(d,color=ink,w=2,cls='')=>`<path class="${cls}" d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fill=(d,color)=>`<path d="${d}" fill="${color}"/>`;
  const dot=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const rect=(x,y,w,h,r,color)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
  const text=(x,y,value,size=14,color=ink)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${size}" font-weight="600" fill="${color}">${value}</text>`;
  const group=(content,cls)=>`<g class="${cls}">${content}</g>`;
  const move=(content,x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">${content}</g>`;
  const rings=(x,y)=>move(group(line('M0 -7q10 7 0 14m5-20q16 13 0 26',gold,2),'echo'),x,y);
  const burst=()=>group(line('M0 -7v14m6-18v22m6-15v8',jade,2),'echo');
  const bird=()=>fill('M-24 16q12-5 16-20c5-16 23-18 29-5l11 4-10 4q-2 19-23 20l-21 10 8-12z',jade)+group(fill('M-10 12q9-16 23-16-4 14-18 20z',lilac),'wing')+dot(14,-8,2,'#312948');
  const skyline=()=>fill('M12 86V61h16v25h8V44h21v42h7V56h19v30h10V33h24v53h8V48h17v38h8V52h18v34h10V39h20v47z','#69618e')+line('M45 51v22m57-33v34m83-28v29','#ad9dca',3);
  const head=(x,y,color)=>move(dot(0,-7,9,color)+fill('M-16 18q0-22 16-22t16 22z',color),x,y);
  const mic=()=>rect(-7,-22,14,30,7,jade)+line('M-13-5v6a13 13 0 0 0 26 0v-6M0 15v9m-8 0H8',ink);
  const micScene=(label)=>move(mic(),78,58,1.12)+rings(103,52)+group(rect(130,41,57,28,9,'#65578a')+text(158,60,label,14),'caption-pop');
  const bubble=(x,y,content,color='#5e5284')=>move(fill('M-24-12h47q7 0 7 7v11q0 7-7 7H-9l-10 8 2-8h-7q-6 0-6-7V-5q0-7 6-7z',color)+text(0,5,content,13),x,y);
  const conversation=(kind)=>head(61,65,lilac)+head(162,65,jade)+group(bubble(94,35,kind==='end'?'···':kind==='sarcasm'?'♪ ?':'···'),'bubble-left')+group(bubble(143,28,kind==='verify'?'≈':kind==='end'?'✓':'···','#486862'),'bubble-right');
  const pin=(x,y)=>move(fill('M0 4q-15-16-7-23 7-7 14 0Q14-12 0 4z',gold)+dot(0,-13,3,'#51465d'),x,y);
  const globe=(label)=>move(line('M-30 0a30 30 0 1 0 60 0a30 30 0 1 0-60 0M-30 0h60M-25-15q25 9 50 0M-25 15q25-9 50 0',lilac)+line('M0-30Q-26 0 0 30Q26 0 0-30',jade),80,58)+group(bubble(151,52,label),'caption-pop');
  const music=(kind)=>kind==='bass'?move(fill('M-23 21q-12-13 0-21 5-3 5-9 4-10 12-4l3 8 30-32 8 7L3 2q6 10-1 18-11 13-25 1z',lilac)+line('M-15 11 32-34m-45 48 47-45',gold,1.5)+dot(-9,7,3,ink),98,63,1.25)+rings(157,47):move(mic(),86,57)+group(text(138,60,'♫',29,jade)+text(158,41,'♪',17,gold),'notes');
  const trace=(kind)=>{
    const paths={
      color:'M31 67q11-33 22-14t21-1 22-2 23 2 22-1 25-3 24 3',
      gaps:'M31 65l7-13 5 17 7-23 8 14h13m13-2 6 13 8-28 6 17h18m13 0 7-16 6 24 8-11h16',
      volume:'M34 61l7-3 6 5 7-6 6 9 8-14 8 20 7-25 9 32 8-37 9 39 8-43 10 47 9-52 11 57 10-64',
      noise:'M30 63l7-9 4 18 7-32 4 43 6-35 5 17 8-20 4 31 6-40 7 46 5-29 6 15 5-20 5 27 5-33 5 41 6-27 6 16 6-22 6 28 6-19 4 13 7-6',
      prosody:'M32 72q21-45 41-22t36-6q14-16 29 4t42-9',
      fluent:'M30 68q14-28 28-8t26-4 28-3 26-2 30-6',
      snr:'M33 75h19V65h20v-9h21v3h23V46h18v-8h18v9h29',
      activity:'M32 74h21V47h33v27h24V40h42v34h28',
      synthetic:'M30 64l8-20 8 36 8-36 8 36 8-36 8 36 8-36 8 36 8-36 8 36 8-36 8 36 8-36 8 36 8-36'
    };
    return line('M28 35v47h160m-148-14h142m-142-16h142','#655b80',1)+line(paths[kind],jade,2.7,'traced')+group(line('M43 29v55',gold,1.2),'sweep');
  };
  const meter=()=>line('M72 73a38 38 0 1 1 76 0','#8373ab',8)+line('M111 35a38 38 0 0 1 34 24',jade,8)+group(line('M110 73l22-25',gold,3.5),'gauge')+dot(110,73,5,ink);
  const tiles=(values)=>values.map((v,i)=>group(move(rect(-15,-15,30,30,7,i%2?'#435f61':'#695a88')+text(0,5,v,14),55+i*36,58), 'tile t'+i)).join('');
  const lane=(kind)=>line('M30 39h155M30 58h155M30 77h155','#685f80',1)+line('M39 39h34m29 0h39M59 76h32',lilac,7)+line(kind==='overlap'?'M55 58h34m29 0h41':'M83 58h21m25 0h30',jade,7)+group(line('M41 29v57',gold,1.4),'sweep');
  const location=()=>fill('M43 37l39-10 51 11 37-9v46l-37 12-51-12-39 10z','#6e6489')+line('M82 27v48m51-37v49','#a49bb8')+line('M56 64q22-31 47-12t50-8',jade,2,'traced')+group(pin(146,58),'caption-pop');
  const bus=()=>skyline()+group(move(rect(0,0,77,29,7,jade)+rect(7,5,16,10,2,'#51496a')+rect(27,5,16,10,2,'#51496a')+rect(47,5,21,10,2,'#51496a')+dot(15,29,5,gold)+dot(60,29,5,gold),52,55),'passing');
  const dog=()=>skyline()+move(fill('M-23 11v-18l-8-8 4-3 11 9 20 1 8-11 9-1 6 8 7 3-8 7-7-1-3 17h-5v-11h-22v11h-6v-13z',jade),102,72)+rings(143,54);
  const air=()=>move(fill('M-34 4l53-16 12 1-1 5-20 11-3 16-7 2-2-14-15 5-8-7z',jade),109,54)+line('M36 80q20-17 51-12',lilac,2,'traced');
  const bottle=()=>move(fill('M-14-17h28l-4 37h-20z',lilac)+line('M4-16l4-18h13',jade,3)+line('M-15-18h30',ink),85,61)+rings(118,53);
  function artwork(c){
    switch(c.id){
      case 'C01':case 'C04':return line('M26 84q70 10 154-27M59 86 43 65m76 12 13-16',jade,3)+move(bird(),95,55)+rings(135,44)+(c.id==='C04'?move(bird(),153,43,.51):'');
      case 'C02':return bus();case 'C16':return dog();case 'T01':return skyline()+move(burst(),130,62);
      case 'C03':return micScene('声');case 'C06':return micScene('Voice');case 'C09':return head(91,59,lilac)+rings(114,49);
      case 'C05':return globe('أ ب');case 'C11':return globe('NZ');case 'C17':case 'C21':return globe('粵');case 'N09':return globe('方言');
      case 'C07':return conversation('surprise')+group(text(109,68,'!',18,gold),'caption-pop');
      case 'C08':return air();case 'C20':return location();
      case 'C10':return tiles(['˘','ˈ','˘','˘']);case 'C12':return move(line('M-28 5q13-17 27-6t31-5m-50 17q10-8 19-4t27-3',jade,3,'traced'),105,56)+rings(145,57);
      case 'C13':return music('bass');case 'C14':return head(66,65,lilac)+head(108,60,jade)+head(151,56,gold);
      case 'C15':return move(mic(),74,56)+line('M102 60h70',jade,2,'traced');
      case 'C18':return music('sing');case 'C19':return conversation('debate')+move(burst(),102,70);
      case 'N01':case 'T07':return lane('overlap');case 'N02':case 'T02':case 'T08':return trace('activity');
      case 'N03':return head(71,64,lilac)+group(text(123,62,'♫',29,jade)+text(149,47,'♪',19,gold),'notes');
      case 'N04':return trace('synthetic');case 'N05':return micScene('Aa ✓');case 'N06':return conversation('sarcasm');
      case 'N07':case 'N12':case 'T05':return conversation('end');case 'N08':case 'N10':return conversation('verify');case 'N11':return bottle();
      case 'S01':return trace('color');case 'S02':case 'S13':return trace('gaps');case 'S03':return trace('volume');case 'S04':case 'S12':return trace('noise');
      case 'S05':case 'S10':case 'S11':return meter();case 'S06':return tiles(['/p/','/æ/','/t/','✓']);case 'S07':return trace('fluent');case 'S08':return trace('prosody');
      case 'S09':return tiles(['听','音','辨','字']);case 'T03':case 'T09':return trace('snr');
      case 'T04':return fill('M61 57l49-34 49 34v30H61z','#71638d')+rect(83,62,18,25,2,'#a8d9cc')+rings(123,56);
      case 'T06':return lane('dialogue');
    }
  }
  window.JevCaseScene=c=>{
    const peaks=c.audio[0].peaks;
    const envelope=Array.from({length:55},(_,i)=>{
      const h=2+7*peaks[Math.floor(i*peaks.length/55)];
      return `M${23+i*3.25} ${101-h/2}v${h}`;
    }).join(' ');
    return `<div class="question-scene" aria-hidden="true"><svg viewBox="0 0 220 116"><defs><pattern id="scene-grid" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#bcb2d4" opacity=".34"/></pattern></defs>
      <rect width="220" height="116" fill="url(#scene-grid)"/>${artwork(c)}${line(envelope,'#b5a9cb',1.4)}</svg></div>`;
  };
})();
