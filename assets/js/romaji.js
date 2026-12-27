/* NICHIYOUBI — romaji & cara baca otomatis untuk teks Jepang.
   - toRomaji(kana): kana → romaji (Hepburn sederhana: ou/ei ditulis apa adanya, ー = vokal panjang diulang).
   - Bacaan kanji diambil dari kamus: semua item modul yang punya furi 漢字[かな] + kamus tambahan di bawah.
   - annotate(text): HTML aman (sudah di-escape) dengan romaji kecil di belakang setiap kalimat Jepang.
   Romaji memakai kelas .rmj sehingga ikut tombol "Sembunyikan romaji". */
window.JR = (function () {
  const K = {
    'きゃ':'kya','きゅ':'kyu','きょ':'kyo','しゃ':'sha','しゅ':'shu','しょ':'sho','しぇ':'she','ちゃ':'cha','ちゅ':'chu','ちょ':'cho','ちぇ':'che','にゃ':'nya','にゅ':'nyu','にょ':'nyo','ひゃ':'hya','ひゅ':'hyu','ひょ':'hyo','みゃ':'mya','みゅ':'myu','みょ':'myo','りゃ':'rya','りゅ':'ryu','りょ':'ryo','ぎゃ':'gya','ぎゅ':'gyu','ぎょ':'gyo','じゃ':'ja','じゅ':'ju','じょ':'jo','じぇ':'je','びゃ':'bya','びゅ':'byu','びょ':'byo','ぴゃ':'pya','ぴゅ':'pyu','ぴょ':'pyo',
    'ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo','てぃ':'ti','でぃ':'di','とぅ':'tu','どぅ':'du','うぃ':'wi','うぇ':'we','うぉ':'wo','ゔぁ':'va','ゔぃ':'vi','ゔぇ':'ve','ゔぉ':'vo','つぁ':'tsa','ちぇ ':'che',
    'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko','さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to','な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho','ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo','ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','ゐ':'i','ゑ':'e','を':'o','ん':'n',
    'が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo','だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do','ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo','ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ゔ':'vu',
    'ぁ':'a','ぃ':'i','ぅ':'u','ぇ':'e','ぉ':'o','ゃ':'ya','ゅ':'yu','ょ':'yo','ゎ':'wa'
  };
  const PUNCT = { '＿': '__', '。': '.', '、': ',', '？': '?', '！': '!', '「': '"', '」': '"', '『': '"', '』': '"', '（': '(', '）': ')', '・': ' ', '〜': '~', '～': '~', '…': '...', '　': ' ', '：': ':', '／': '/' };
  const kata2hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const PART = { 'は': 'wa', 'へ': 'e', 'を': 'o' };
  const MAC = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
  /* kata kerja berakhiran う di belakang kanji (思う, 迷う): う tetap ditulis u */
  const VU = (surf, r) => (r != null && /[\u3005\u4e00-\u9fff]う$/.test(surf) && /う$/.test(r)) ? r.slice(0, -1) + 'ぅ' : r;

  /* kana (boleh campur spasi/tanda baca) → romaji */
  function toRomaji(input) {
    const s = kata2hira(String(input || ''));
    let out = '', i = 0;
    while (i < s.length) {
      const c = s[i], two = s.slice(i, i + 2);
      if (c === 'っ') { const nx = K[s.slice(i + 1, i + 3)] || K[s[i + 1]]; out += nx ? (nx.startsWith('ch') ? 't' : nx[0]) : ''; i++; continue; }
      if (c === 'ー' && /_$/.test(out)) { out += '-'; i++; continue; }
      if (c === 'ー') { if (/[aiueo]$/.test(out)) out = out.slice(0, -1) + MAC[out.slice(-1)]; else { const m = out.match(/[aiueo](?=[^aiueo]*$)/); out += m ? m[0] : ''; } i++; continue; }
      /* vokal panjang ditulis dengan garis di atas: こう → kō, くう → kū, おお → ō, かあ → kā, ねえ → nē */
      if ((c === 'う' && /[ou]$/.test(out)) || (c === 'お' && /o$/.test(out)) || (c === 'あ' && /a$/.test(out)) || (c === 'え' && /e$/.test(out))) { out = out.slice(0, -1) + MAC[out.slice(-1)]; i++; continue; }
      if (c === 'ん') { const nx = K[s.slice(i + 1, i + 3)] || K[s[i + 1]] || ''; out += /^[aiueoy]/.test(nx) ? "n'" : 'n'; i++; continue; }
      if (K[two]) { out += K[two]; i += 2; continue; }
      if (K[c]) { out += K[c]; i++; continue; }
      if (PUNCT[c] != null) { out += PUNCT[c]; i++; continue; }
      out += c; i++;
    }
    return out.replace(/ +/g, ' ').trim();
  }
  /* romaji untuk satu kalimat berspasi: partikel は/へ/を di akhir potongan dibaca wa/e/o */
  function sentenceRomaji(kana) {
    /* nama katakana + さん dibaca "nama-san" (リナさん → rina-san) */
    return String(kana).replace(/([\u30a1-\u30faー])さん/g, '$1\ue000').split(/( +|[。、？！「」])/).map(ch => {
      if (!ch || /^ +$/.test(ch) || /^[。、？！「」]$/.test(ch)) return toRomaji(ch) + (/^ +$/.test(ch) ? ' ' : '');
      const h = ch;
      if (PART[h]) return PART[h];
      const dm = h.match(/^(.+?)(です|でした|ですか|でしたか|ではありません|じゃありません)$/);
      if (dm && dm[1].length > 0) return sentenceRomaji(dm[1]) + ' ' + toRomaji(dm[2]).replace(/ka$/, ' ka').replace(/dehaarimasen|jaarimasen/, m => m.startsWith('de') ? 'dewa arimasen' : 'ja arimasen');
      const last = h.slice(-1);
      if (h.length > 1 && PART[last] && /[\u3041-\u3096\ue000]$/.test(h.slice(-2, -1)) && !/^(はは|ちちは)$/.test(h)) return toRomaji(ch.slice(0, -1)) + ' ' + PART[last];
      return toRomaji(ch);
    }).join('').replace(/\ue000/g, '-san').replace(/([a-zāīūēō])de wa arimasen/g, '$1 dewa arimasen').replace(/([a-zāīūēō])(ja|dewa) arimasen/g, '$1 $2 arimasen').replace(/,(?=[a-zāīūēō])/g, ', ').replace(/\s*jārimasen/g, ' ja arimasen').replace(/\bde(?:h|w)?ārimasen/g, 'dewa arimasen').replace(/ +/g, ' ').replace(/ ([.,?!])/g, '$1').trim();
  }

  /* ---------- kamus bacaan kanji ---------- */
  const DICT = Object.create(null);
  /* kamus tambahan: kata yang muncul di teks/soal tetapi tidak selalu ada di item modul */
  const EXTRA = {
    '私': 'わたし', '学生': 'がくせい', '会社員': 'かいしゃいん', '先生': 'せんせい', '工場': 'こうじょう', '働': 'はたら', '靴': 'くつ', '本': 'ほん', '山': 'やま', '日曜日': 'にちようび', '月曜日': 'げつようび', '火曜日': 'かようび', '水曜日': 'すいようび', '木曜日': 'もくようび', '金曜日': 'きんようび', '土曜日': 'どようび', '曜日': 'ようび',
    '一万': 'いちまん', '万': 'まん', '一日': 'ついたち', '二日': 'ふつか', '三日': 'みっか', '四日': 'よっか', '五日': 'いつか', '六日': 'むいか', '七日': 'なのか', '八日': 'ようか', '九日': 'ここのか', '十日': 'とおか', '二十日': 'はつか', '4月': 'しがつ', '四月': 'しがつ',
    '4時': 'よじ', '7時': 'しちじ', '9時': 'くじ', '8時半': 'はちじはん', '六時': 'ろくじ', '七時': 'しちじ', '時': 'じ', '半': 'はん', '明日': 'あした', '今日': 'きょう', '昨日': 'きのう', '毎日': 'まいにち', '毎朝': 'まいあさ', '今': 'いま', '午前': 'ごぜん', '午後': 'ごご',
    'お疲れ様です': 'おつかれさまです', 'お疲れ様でした': 'おつかれさまでした', '疲れ様': 'つかれさま', 'お先に失礼します': 'おさきにしつれいします', '失礼します': 'しつれいします', '先': 'さき', '失礼': 'しつれい', '申します': 'もうします', '申': 'もう', 'お願いします': 'おねがいします', '願': 'ねが', '自己紹介': 'じこしょうかい', '一度': 'いちど',
    '食べます': 'たべます', '食べません': 'たべません', '食べました': 'たべました', '食べませんでした': 'たべませんでした', '食べましょう': 'たべましょう', '食': 'た', '飲': 'の', '行': 'い', '寝': 'ね', '起': 'お', '来': 'き', '帰': 'かえ', '見': 'み', '聞': 'き', '読': 'よ', '書': 'か', '話': 'はな', '買': 'か', '待': 'ま',
    '駅': 'えき', '家': 'いえ', '会社': 'かいしゃ', '病院': 'びょういん', '水': 'みず', 'ご飯': 'ごはん', '飯': 'はん', 'お金': 'おかね', '金': 'かね', '電車': 'でんしゃ', '田中': 'たなか', '基本': 'きほん', '文法': 'ぶんぽう', '生活': 'せいかつ', '言葉': 'ことば', '日本語': 'にほんご', '日本': 'にほん', '基礎': 'きそ',
    '日本語入門': 'にほんごにゅうもん', '文字': 'もじ', '平仮名': 'ひらがな', '片仮名': 'かたかな', '漢字': 'かんじ', '発音': 'はつおん', '数字': 'すうじ', '時間と日付': 'じかんとひづけ', '時間': 'じかん', '日付': 'ひづけ', '挨拶と自己紹介': 'あいさつとじこしょうかい', '挨拶': 'あいさつ', '日': 'ひ', '月': 'がつ', '円': 'えん', '分': 'ふん',
    '二': 'に', '一': 'いち', '三': 'さん', '四': 'よん', '五': 'ご', '六': 'ろく', '七': 'なな', '八': 'はち', '九': 'きゅう', '十': 'じゅう', '百': 'ひゃく', '千': 'せん', '人': 'ひと', '名前': 'なまえ', '国': 'くに', '何': 'なん', '何時': 'なんじ'
  };
  Object.keys(EXTRA).forEach(k => { DICT[k] = EXTRA[k]; });
  const KJ = /[々一-鿿]/;
  /* furi "食[た]べます" → pasangan {食: た} + kata utuh {食べます: たべます} */
  function learn(furi, jp, kana) {
    if (furi) {
      String(furi).replace(/([々一-鿿]+)\[([^\]]+)\]/g, (_, k, r) => { if (!DICT[k]) DICT[k] = r; return ''; });
      const surf = String(furi).replace(/\[[^\]]*\]/g, ''), read = String(furi).replace(/([々一-鿿]+)\[([^\]]+)\]/g, '$2');
      surf.split(/[ 　]+/).forEach((w, i) => { const r = read.split(/[ 　]+/)[i]; if (w && r && KJ.test(w) && w.length <= 8 && !DICT[w.replace(/[。、？！]/g, '')]) DICT[w.replace(/[。、？！]/g, '')] = r.replace(/[。、？！]/g, ''); });
    } else if (jp && kana && KJ.test(jp) && !/[ 　/]/.test(jp) && !/[ 　/]/.test(kana) && jp.length <= 8 && !DICT[jp]) DICT[jp] = kana;
  }
  function learnModule(m) {
    if (!m) return;
    (m.items || []).forEach(it => learn(it.furi, it.jp, it.kana));
    (m.readings || []).forEach(([k, r]) => { DICT[k] = r; });
  }
  /* ubah teks Jepang (dengan kanji) menjadi kana; null jika ada kanji yang bacaannya tidak diketahui */
  function reading(text) {
    const s = String(text);
    let out = '', i = 0;
    while (i < s.length) {
      if (!KJ.test(s[i]) && !/[0-9０-９]/.test(s[i])) { out += s[i]; i++; continue; }
      let hit = null;
      for (let L = Math.min(10, s.length - i); L > 0; L--) { const w = s.slice(i, i + L); if (DICT[w]) { hit = w; break; } }
      if (!hit) { if (/[0-9]/.test(s[i])) { out += s[i]; i++; continue; } return null; }
      out += DICT[hit]; i += hit.length;
    }
    return out;
  }
  const norm = r => r.toLowerCase().replace(/ā/g, 'aa').replace(/ī/g, 'ii').replace(/ū/g, 'uu').replace(/ē/g, 'ee').replace(/ō/g, 'ou').replace(/[^a-z]/g, '').replace(/oo/g, 'ou');
  /* romaji dari teks Jepang (kanji/kana); '' jika tidak bisa dibaca */
  const PRT = { 'は': 'wa', 'へ': 'e', 'を': 'o', 'では': 'dewa', 'には': 'niwa', 'とは': 'towa', 'へは': 'ewa' };
  const prtR = p => PRT[p] || toRomaji(p);
  function chunkRomaji(c, ctx) {
    const m0 = c.match(/^(.*?)([。、？！」』）]*)$/), core = m0[1], tail = m0[2];
    if (!core) return toRomaji(tail);
    if (core.length === 1 && PART[core]) return (ctx ? PART[core] : toRomaji(core)) + toRomaji(tail);
    const m = core.match(/^(.*[\u3005\u4e00-\u9fff\u30a1-\u30faー])(から|まで|では|には|とは|へは|は|を|に|で|が|も|と|の|へ|や|か)$/);
    if (m) { const r = VU(m[1], reading(m[1])); if (r == null) return null; return toRomaji(r) + ' ' + prtR(m[2]) + toRomaji(tail); }
    /* kanji + okurigana/さん + partikel (子どもの, 田中さんに, 曲がると); bentuk て (住んで, 泳いで) tidak dipisah */
    const m2 = core.match(/^(.*[\u3005\u4e00-\u9fff][\u3041-\u3093]{0,3})(では|には|は|を|に|が|も|と|の|へ|で)$/);
    if (m2 && !(m2[2] === 'で' && /[んい]$/.test(m2[1])) && !/[てっ]$/.test(m2[1]) || (m2 && m2[2] === 'は' && /て$/.test(m2[1]))) { const r = VU(m2[1], reading(m2[1])); if (r != null) return toRomaji(r) + ' ' + prtR(m2[2]) + toRomaji(tail); }
    const m3 = core.match(/^(こと|もの|とき|ところ|だれ|なに|どこ|わたし|あなた|これ|それ|あれ|ここ|そこ|あそこ|ともだち|みんな)(では|には|は|を|に|が|も|と|の|へ|で)$/);
    if (m3) return toRomaji(m3[1]) + ' ' + prtR(m3[2]) + toRomaji(tail);
    const r = VU(core, reading(core)); if (r == null) return null;
    return sentenceRomaji(r) + toRomaji(tail);
  }
  /* romaji dari teks Jepang (kanji/kana); '' jika ada bagian yang tidak bisa dibaca */
  function romajiOf(text, ctx) {
    const parts = String(text).replace(/^[「『（]+/, '').replace(/＿+/g, ' ＿ ')
      .replace(/([\u3005\u4e00-\u9fff\u30a1-\u30faー])(を|は|が|に|で|へ|と|も|の)(?=[\u3005\u4e00-\u9fff\u30a1-\u30fa])/g, '$1$2 ')
      .replace(/([\u30a1-\u30faー])さん/g, '$1 \ue000 ').split(/[ 　]+/).filter(Boolean);
    const out = [];
    for (const p of parts) { if (p === '\ue000') { out.push(p); continue; } if (out[out.length - 1] === '\ue000' && /^[\u3041-\u3096。、？！.,!?]+$/.test(p)) { out.push(sentenceRomaji(p)); continue; } if (/[0-9]/.test(p) && reading(p) && /[0-9]/.test(reading(p))) return ''; const r = chunkRomaji(p, ctx); if (r == null) return ''; out.push(r); }
    const res = out.join(' ').replace(/ ([.,?!])/g, '$1').replace(/([a-zāīūēō])(ja|dewa) arimasen/g, '$1 $2 arimasen').replace(/,(?=[a-zāīūēō])/g, ', ').replace(/\bjaarimasen/g, 'ja arimasen').replace(/\s*jārimasen/g, ' ja arimasen').replace(/\bde(?:h|w)?ārimasen/g, 'dewa arimasen').replace(/\bdehaarimasen/g, 'dewa arimasen').replace(/([A-Za-zāīūēō'])(gozaimasu|gozaimashita|kudasai)\b/g, '$1 $2').replace(/(desu|masu|mashita|deshita|masen|mashou|mashō)ka\b/g, '$1 ka').replace(/dōzo(?=yoroshiku)/g, 'dōzo ').replace(/yoroshiku(?=onegai)/g, 'yoroshiku ').replace(/onegai(shimasu|itashimasu)\b/g, 'onegai $1').replace(/\bosakini(?=shitsurei)/g, 'osaki ni ').replace(/shitsurei(shimasu|shimashita|itashimasu)\b/g, 'shitsurei $1').replace(/\bjikoshōkai\b/g, 'jiko shōkai').replace(/(^|\s|ta)raii\b/g, '$1ra ii').replace(/\bra ii(?=desu)/g, 'ra ii ').replace(/\b(ichi|ni|san|yo|go|roku|shichi|hachi|ku|jū)jikara\b/g, '$1ji kara').replace(/ \ue000/g, '-san').trim();
    return /[a-z]/i.test(res) ? res : '';
  }

  const PCTX = /partikel|particle|penanda|menandai|topik|arah|objek|kepemilikan|tujuan|menunjukkan/i;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RUN = /[0-9]*[\u3041-\u30ff\u3005\u4e00-\u9fff「『（＿][\u3041-\u30ff\u3005\u4e00-\u9fff々〜～ー・。、？！「」『』（）＿0-9]*(?: +[0-9]*[\u3041-\u30ff\u3005\u4e00-\u9fff「『＿][\u3041-\u30ff\u3005\u4e00-\u9fff々〜～ー・。、？！「」『』（）＿0-9]*)*/g;
  /* teks → HTML: setiap kalimat Jepang diberi romaji di belakangnya (dilewati jika romaji sudah tertulis) */
  /* romaji sudah tertulis tepat setelah teks Jepang? cocokkan per kata, bukan awalan kata lain ("を objek" bukan "o") */
  function startsWithReading(after, r) {
    const nr = norm(r); if (!nr) return false;
    let acc = '', i = 0;
    for (; i < after.length && acc.length < nr.length; i++) acc += norm(after[i]);
    return acc === nr && !/[A-Za-zāīūēō]/.test(after[i] || '');
  }
  /* teks bertanda furigana 漢字[かな]: romaji dibaca dari tanda itu, lalu tanda dikembalikan ke HTML agar app mengubahnya jadi <ruby> */
  const MK = /([0-9０-９]*[々〆一-鿿]+)\[([ぁ-ゖァ-ヺー・]+)\]/g;
  const k2h = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  function annotate(text, o = {}) {
    /* o.below: romaji tiap baris ditaruh di baris sendiri di bawahnya (tanpa kurung) */
    if (o.below && /\n/.test(String(text ?? ''))) return String(text).split('\n').map(l => annotate(l, o)).join('\n');
    const src = String(text ?? '');
    if (!/[々〆一-鿿]\[[ぁ-ゖァ-ヺー・]+\]/.test(src)) return annotate0(src, o);
    const marks = [], plain = src.replace(MK, (_, k, r) => { marks.push([k, r]); return k; });
    const saved = marks.map(([k]) => [k, DICT[k]]);
    marks.forEach(([k, r]) => { DICT[k] = k2h(r); });
    let html;
    try { html = annotate0(plain, o); } finally { saved.reverse().forEach(([k, v]) => { if (v === undefined) delete DICT[k]; else DICT[k] = v; }); }
    let pos = 0;
    marks.forEach(([k, r]) => { const i = html.indexOf(k, pos); if (i < 0) return; html = html.slice(0, i) + k + '[' + r + ']' + html.slice(i + k.length); pos = i + k.length + r.length + 2; });
    return html;
  }
  function annotate0(text, o = {}) {
    const s = String(text ?? ''), ctx = o.particle != null ? o.particle : PCTX.test(s);
    let out = '', last = 0;
    const pieces = [], rs = [];
    s.replace(RUN, (run, at) => { let off = 0; run.split(/(?<=[。！？])(?= )/).forEach(p => { pieces.push([p, at + off]); off += p.length; }); return run; });
    /* label tata bahasa seperti "い-adjektiva": kana tunggal sebelum tanda hubung tidak dibaca */
    for (let i = pieces.length - 1; i >= 0; i--) { const [run, at] = pieces[i]; if (s[at + run.length] !== '-') continue; const mm = run.match(/^(.*\S)( [ぁ-んァ-ン])$/); if (mm) pieces.splice(i, 1, [mm[1], at], [mm[2], at + mm[1].length, 1]); else if (/^ ?[ぁ-んァ-ン]$/.test(run)) pieces[i] = [run, at, 1]; }
    pieces.forEach(([run, at, label]) => {
      const lead = run.match(/^ +/); if (lead) { at += lead[0].length; run = run.slice(lead[0].length); }
      out += esc(s.slice(last, at)); last = at + run.length;
      const core = run.replace(/^[「『（]+|[」』）。、？！]+$/g, '');
      const r = label ? '' : romajiOf(core, ctx || /[A-Za-z]\s*$/.test(s.slice(0, at)));
      const after = s.slice(last, last + 40).replace(/^[\s(（"“]+/, '');
      const already = r && startsWithReading(after, r);
      if (r && !already) rs.push(r);
      out += esc(run) + (r && !already ? `<span class="rmj rr"> (${esc(r)})</span>` : '');
    });
    /* baris yang isinya kalimat Jepang saja: romaji di baris sendiri di bawahnya, tanpa kurung */
    if (o.below && rs.length) {
      /* pola seperti "て形 (tekei) + いただけませんか": romaji mengikuti urutan baris (tekei + itadakemasen ka), romaji dalam kurung pindah ke bawah */
      const rest = s.replace(RUN, '').replace(/\([A-Za-zāīūēō' .,?!~-]*\)/g, '');
      if (pieces.length > 1 || rest.trim().replace(/^[\s0-9０-９.,!?()\-~～〜…:\/"'・+＋]*$/, '')) {
        /* tiap bagian Jepang dapat romaji tepat di bawahnya: "て形 + いただけませんか" → tekei di bawah て形, itadakemasen ka di bawah いただけませんか */
        let html = '', at0 = 0, n = 0;
        pieces.forEach(([run, at, label]) => {
          const lead = run.match(/^ +/); if (lead) { at += lead[0].length; run = run.slice(lead[0].length); }
          html += esc(s.slice(at0, at)); at0 = at + run.length;
          const core = run.replace(/^[「『（]+|[」』）。、？！]+$/g, '');
          const pm = s.slice(at0).match(/^\s*\(([A-Za-zāīūēō' .,?!~-]+)\)/);
          let r = label ? '' : (pm ? pm[1].trim() : romajiOf(core, ctx || /[A-Za-z]\s*$/.test(s.slice(0, at))));
          if (pm) at0 += pm[0].length;
          else if (r && startsWithReading(s.slice(at0, at0 + 40).replace(/^[\s"“]+/, ''), r)) r = '';
          if (r) n++;
          /* titik/koma setelah kalimat ikut di dalam kotak agar tidak terpisah */
          const pt = r ? (s.slice(at0).match(/^[.,!?]+/) || [''])[0] : ''; at0 += pt.length;
          html += r ? `<span class="rst">${esc(run + pt)}<span class="rmj rr rrb">${esc(r)}</span></span>` : esc(run);
        });
        if (n) return html + esc(s.slice(at0));
      }
      return esc(s) + `<span class="rmj rr rrb">${esc(rs.join(/^[\s0-9０-９.,!?()\-~…:\/"'・]*$/.test(s.replace(RUN, '')) ? ' ' : ' · '))}</span>`;
    }
    return out + esc(s.slice(last));
  }
  /* untuk tombol/potongan: Jepang di atas, romaji kecil di bawah */
  function stack(text, ctx) {
    const s = String(text ?? ''), k = s.replace(MK, (_, a, b) => b), r = /[ぁ-ヿ一-鿿]/.test(k) ? romajiOf(k.replace(/[＿_]+/g, ''), ctx) : '';
    return esc(s) + (r ? `<small class="rmj rr2">${esc(r)}</small>` : '');
  }
  /* baris latihan menulis: "あいうえお" → "a i u e o" */
  function perKana(s) {
    return String(s).split(/\s*[·・]\s*/).map(part => { const h = kata2hira(part).replace(/\s+/g, ''); const out = []; for (let i = 0; i < h.length; i++) { const two = h.slice(i, i + 2); if (K[two] && /[ゃゅょぁぃぅぇぉ]/.test(h[i + 1])) { out.push(K[two]); i++; } else out.push(K[h[i]] || h[i]); } return out.join(' '); }).join(' · ');
  }
  /* ---------- tanpa romaji dalam kurung (N5 Bab 20 sampai modul SSW) ----------
     "外食業[がいしょくぎょう] (gaishokugyō)" → "外食業[がいしょくぎょう]". Furigana tetap, arti dalam kurung tetap: "寸法 (ukuran)". */
  const RSYL = /^(?:(?:(?:ch|sh|ts|[kgnhbpmrj]y|[kgsztdnhbpmrfvwyj])?[aiueoāīūēō]|n'?|kk(?=[aiueoyāīūēō])|k(?=k)|s(?=s)|t(?=t|ch|ts)|p(?=p)|g(?=g)|d(?=d)|b(?=b)|z(?=z))+|[~〜+/→=]|\d+)$/;
  const TAG = /^(?:[A-Z]{1,3}|\.{3})$/;
  /* kata Indonesia yang kebetulan berbentuk seperti romaji */
  const INDO = new Set('aman ada apa atau baja basa bagian bentangan bensin besi beda berurutan biasa bisa buangan buah bubu buka bukan cabe cara coba dada dan dapat dari daun datang dengan desa dua daya diberi dingin gudang gula gerakan getaran hama harian hidangan induk ingin ini isi itu jadi jaga jarang juga kaku kaca kayu kegiatan kena ke kira kiri kota kuku kuitansi kuning kutu lada laba lama licin lima maka makan mana mata mati meja mesin minyak muda mudah mutu nama nasi nadi negatif noda obat padi pada paha pakan panas pasta pegangan pemandu perawatan peta pipa potongan puluhan ramai rapi rata rawai roda rongga rotasi rusa sama sampai satu sayuran sawi semua sepi serat siku siput suhu suatu sudah susu tangga tanpa tata tegangan teh tiga timun tua tuna tunggu tungau udara udang uji ujian ukuran ungu urutan usaha utama bedengan biji bijian penggemukan jantan betina ratu buku panduan bangunan budidaya buritan kanan anjungan kemudi tanaman hari saya ketua regu diare jadikan kebiasaan benda satuan masehi kantin di'.split(' '));
  const rn = t => norm(t).replace(/ou|uu|aa|ii|ee/g, m => m[0]);
  function isRomaji(x, before) {
    const tk = String(x).trim().split(/[\s,、-]+/).map(t => t.replace(/^[.,!?~]+|(?!^\.\.\.$)[.,!?~;:]+$/g, '')).filter(Boolean);
    if (!tk.length || !tk.some(t => /[a-zāīūēō]/.test(t))) return false;
    const jp = (before.match(/[\u3040-\u30ff\u3005\u4e00-\u9fff\[\]・ー]+$/) || [''])[0];
    if (jp) { const k = jp.replace(MK, (_, a, b) => b).replace(/[\[\]・]/g, ''), rd = KJ.test(k) ? reading(k) : k; if (rd && rn(toRomaji(rd)) === rn(x)) return true; }
    if (!tk.every(t => TAG.test(t) || RSYL.test(t.toLowerCase()))) return false;
    return /[āīūēō]/.test(x) || !tk.every(t => INDO.has(t.toLowerCase()));
  }
  const JPB = /[\u3040-\u30ff\u3005\u4e00-\u9fff][\]」』）。、？！?!.〜ー]*\s*$/;
  function bare(text) {
    return String(text ?? '')
      .replace(/([ \t]*)\(([^()\n]*)\)/g, (all, sp, x, at, src) => {
        const before = src.slice(0, at);
        if ((JPB.test(before) || /[āīūēō]/.test(x)) && isRomaji(x, before)) return /[A-Za-z0-9]$/.test(before) && /^[A-Za-z0-9]/.test(src.slice(at + all.length)) ? ' ' : '';
        /* "笑顔 (egao, senyum)" → "笑顔 (senyum)" */
        const g = x.match(/^([A-Za-zāīūēō' -]+),\s*(.+)$/), jb = before.match(/[\u3040-\u30ff\u3005\u4e00-\u9fff\[\]・ー]+(?=\s*$)/);
        if (g && jb && !isRomaji(g[2], '')) { const k = jb[0].replace(MK, (_, a, b) => b).replace(/[\[\]・]/g, ''), rd = KJ.test(k) ? reading(k) : k; if (/[āīūēō]/.test(g[1]) || (rd && rn(toRomaji(rd)) === rn(g[1]))) return `${sp}(${g[2]})`; }
        /* "lansia (高齢者[こうれいしゃ], kōreisha)" → "lansia (高齢者[こうれいしゃ])" */
        const m = x.match(/^(.*[\u3040-\u30ff\u3005\u4e00-\u9fff\]]),\s*([A-Za-zāīūēō' ,.-]+)$/);
        return m && isRomaji(m[2], m[1]) ? `${sp}(${m[1]})` : all;
      });
  }
  /* buang baris bacaan di bawah kalimat Jepang: "Cara baca: …" dan baris menjorok yang isinya romaji saja. Baris arti (Indonesia) tetap:
     sebuah baris dianggap romaji jika bunyinya cocok dengan kalimat Jepang di atasnya, atau semua katanya romaji dan ada partikelnya. Daftar nama tanpa tulisan Jepang (gobō, renkon) tetap. */
  const letters = t => rn(t).replace(/[^a-z]/g, '');
  function sameSound(jp, ro) {
    const a = letters(toRomaji(jp.replace(MK, (_, k, r) => r).replace(/^\s*(?:\d{1,2}\)|-)\s*/, ''))), b = letters(ro);
    if (!a || !b) return false;
    let prev = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) { const cur = [0]; for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; }
    return prev[b.length] / Math.max(a.length, b.length) >= 0.7;
  }
  function noLines(text) {
    const ls = String(text ?? '').split('\n');
    return ls.filter((l, i) => {
      const up = ls[i - 1] || '';
      if (!/[\u3040-\u30ff\u4e00-\u9fff]/.test(up)) return true;
      if (/^\s*Cara baca:/.test(l)) return false;
      if (/^ {2,}[a-zāīūēō][A-Za-zāīūēōŌ' .,?!"~-]*$/.test(l) && sameSound(up, l)) return false;
      return !(/^ {2,}[A-Za-zāīūēōŌ' .,?!"~-]+$/.test(l) && /\b(wa|ga|o|no|ni|desu|kudasai)\b/.test(l) && isRomaji(l.replace(/["!?.]/g, ' '), ''));
    }).join('\n');
  }
  return { bare, noLines, perKana, toRomaji, sentenceRomaji, romajiOf, reading, annotate, stack, learn, learnModule, DICT };
})();
