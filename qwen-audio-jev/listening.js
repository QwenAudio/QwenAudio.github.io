(() => {
  const {text,escape} = window.JevUI;
  const cases = window.JEV_CASES;
  const vocabulary = new Map();
  function add(keys, translated) {
    keys.split('|').forEach((key,i)=>vocabulary.set(key.toLowerCase(),translated.split('|')[i]));
  }
  add('Owl|Robot|Rooster|Parrot|Man|Woman|Child|twelve|five|seventeen|one|New Zealand|Ireland|South Africa|Australia','猫头鹰|机器人|公鸡|鹦鹉|成年男性|成年女性|儿童|十二|五|十七|一|新西兰|爱尔兰|南非|澳大利亚');
  add('bus|cafe|car|crowdedindoor|elevator|kitchen|park|residentialarea|restaurant|restroom|street|subway|subwaystation','公交车|咖啡馆|汽车|拥挤的室内|电梯|厨房|公园|居民区|餐厅|洗手间|街道|地铁车厢|地铁站');
  add('female|male|anger|disgust|fear|joy|neutral|sadness|surprise|breath|cough|crying|laugh|screaming|sneeze|yawn','女性|男性|愤怒|厌恶|恐惧|喜悦|平静|悲伤|惊讶|呼吸|咳嗽|哭声|笑声|尖叫|喷嚏|哈欠');
  add('airplane|breathing|brushing_teeth|can_opening|car_horn|cat|chainsaw|chirping_birds|church_bells|clapping|clock_alarm|clock_tick|coughing|cow|crackling_fire|crickets|crow|crying_baby|dog|door_wood_creaks|door_wood_knock|drinking_sipping|engine|fireworks|footsteps|frog|glass_breaking|hand_saw|helicopter|hen|insects|keyboard_typing|laughing|mouse_click|pig|pouring_water|rain|rooster|sea_waves|sheep|siren|sneezing|snoring|thunderstorm|toilet_flush|train|vacuum_cleaner|washing_machine|water_drops|wind','飞机|呼吸|刷牙|开罐|汽车鸣笛|猫叫|链锯|鸟鸣|教堂钟声|拍手|闹钟|时钟滴答|咳嗽|牛叫|火焰噼啪|蟋蟀|乌鸦|婴儿啼哭|狗叫|木门吱呀|敲木门|啜饮|引擎|烟花|脚步|蛙鸣|玻璃破碎|手锯|直升机|母鸡|昆虫|键盘打字|笑声|鼠标点击|猪叫|倒水|雨声|公鸡|海浪|羊叫|警笛|喷嚏|鼾声|雷暴|冲水|火车|吸尘器|洗衣机|水滴|风声');
  add('Mandarin Chinese|Cantonese|English|Japanese|Korean|French|German|Spanish|Italian|Portuguese|Russian|Arabic|Hindi|Vietnamese|Thai|Indonesian|Malay|Turkish|Persian|Tamil','普通话|粤语|英语|日语|韩语|法语|德语|西班牙语|意大利语|葡萄牙语|俄语|阿拉伯语|印地语|越南语|泰语|印尼语|马来语|土耳其语|波斯语|泰米尔语');
  add('bass|brass|flute|guitar|keyboard|mallet|organ|reed|string|vocal|Child (7-14 years)|Youth (15-24 years)|Adult (25-54 years)|Senior (55-80 years)','贝斯|铜管|长笛|吉他|键盘|槌击乐器|管风琴|簧管|弦乐|人声|儿童（7–14 岁）|青年（15–24 岁）|成人（25–54 岁）|老年（55–80 岁）');
  add('down|go|left|no|off|on|right|stop|up|yes|silence|unknown|air_conditioner|children_playing|dog_bark|drilling|engine_idling|gun_shot|jackhammer|street_music','向下|前进|向左|否|关闭|开启|向右|停止|向上|是|静音|未知|空调|儿童嬉戏|狗叫|钻孔|引擎怠速|枪声|风镐|街头音乐');
  const translations = Object.assign({},...cases.map(c=>c.labels));
  const strip = str => str.replace(/^[（(][A-Z]+[)）]\s*/,'');
  function caption(key) {
    const plain=strip(key);
    const pair=translations[key];
    return pair?strip(text(...pair)):text(vocabulary.get(plain.toLowerCase())||plain,plain.replaceAll('_',' '));
  }
  function letter(i) {
    let label='';
    do {label=String.fromCharCode(65+i%26)+label;i=Math.floor(i/26)-1;} while(i>=0);
    return label;
  }
  function options(rows, selected) {
    return `<ol class="answer-deck">${rows.map(([key,label,prob],i)=>`<li style="--enter:${Math.min(i,9)*44}ms" class="${key===selected?'picked':''}"><span class="option-letter">${letter(i)}</span><span class="option-copy">${escape(label)}</span><span class="option-value">${(100*prob).toFixed(2)}%</span><i aria-hidden="true" style="--fill:${100*prob}%"></i></li>`).join('')}</ol>`;
  }
  window.JevListening={caption,letter,options,scene:window.JevCaseScene};
})();
