// 한국어 가계부 문장 해석기. 화면과 분리되어 있어 브라우저와 Node 양쪽에서 씁니다.
(function (root) {
  const BANKS = {
    '국민': ['국민', 'kb국민', 'kb', '케이비'], '신한': ['신한'], '우리': ['우리'], '하나': ['하나', 'keb하나'],
    '농협': ['농협', 'nh농협', 'nh'], '기업': ['기업', 'ibk기업', 'ibk'], '카카오뱅크': ['카카오뱅크', '카뱅', '카카오'],
    '토스뱅크': ['토스뱅크', '토스'], '케이뱅크': ['케이뱅크', '케뱅'], '새마을금고': ['새마을금고', '새마을'], '우체국': ['우체국'],
    '삼성카드': ['삼성카드', '삼성'], '현대카드': ['현대카드', '현대'], '롯데카드': ['롯데카드'], 'BC카드': ['bc카드', 'bc', '비씨'],
    '현금': ['현금'],
  };
  const CATS = { '데이트': ['데이트', '여친', '남친', '여자친구', '남자친구', '애인'], '생활': ['생활', '생활비'],
    '가족': ['가족', '엄마', '아빠', '부모님'], '모임': ['모임', '친구', '친구들', '동창', '회식'], '회사': ['회사', '업무', '출장'],
    '여행': ['여행'], '기타': [] };
  const TYPES = {
    '식사': ['식사', '밥', '점심', '저녁', '아침', '외식', '식당', '배달', '배민', '요기요', '치킨', '피자', '고기', '삼겹살', '국밥', '맥도날드', '버거', '김밥', '술', '맥주', '술집'],
    '카페': ['카페', '커피', '스타벅스', '스벅', '이디야', '투썸', '메가커피', '빽다방', '디저트', '빵', '베이커리'],
    '장보기': ['장보기', '마트', '이마트', '홈플러스', '편의점', 'gs25', 'cu', '세븐일레븐', '과일', '반찬'],
    '교통': ['교통', '택시', '버스', '지하철', '기차', 'ktx', 'srt', '주유', '기름값', '주차', '톨비', '카카오t', '교통비'],
    '쇼핑': ['쇼핑', '쿠팡', '무신사', '다이소', '옷', '신발', '선물', '네이버페이'],
    '문화': ['문화', '영화', 'cgv', '메가박스', '공연', '전시', '게임', '노래방', '책', '교보문고'],
    '의료': ['의료', '병원', '약국', '약', '치과'], '미용': ['미용', '미용실', '헤어', '네일', '올리브영', '화장품'],
    '주거·통신': ['월세', '관리비', '전기세', '가스비', '수도세', '통신비', '인터넷', '핸드폰'],
    '구독': ['구독', '넷플릭스', '유튜브', '멜론'], '숙박': ['숙박', '호텔', '펜션', '모텔'], '기타': [] };
  const INC = { '월급': ['월급', '급여', '알바비'], '용돈': ['용돈'], '환급': ['환급', '환불', '캐시백'], '이자': ['이자'], '기타수입': ['수입', '보너스', '상여금'] };
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
  const low = s => String(s || '').toLowerCase();

  // 1만6천5백원 / 1.5만 / 16,500원 / 4500
  const UNIT = '(?:\\d[\\d,]*(?:\\.\\d+)?\\s*(?:[천백]\\s*[억만]|[억만천백])\\s*)+(?:\\d[\\d,]*)?\\s*원?';
  function unitValue(s) {
    let total = 0, sec = 0; const M = { '천': 1e3, '백': 100 };
    for (const m of s.replace(/[,\s원]/g, '').matchAll(/(\d+(?:\.\d+)?)([천백][억만]|[억만천백]?)/g)) {
      const n = +m[1];
      if (m[2].length === 2) { total += (sec + n * M[m[2][0]]) * (m[2][1] === '만' ? 1e4 : 1e8); sec = 0; }
      else if (M[m[2]]) sec += n * M[m[2]];
      else if (m[2]) { total += (sec + n) * (m[2] === '만' ? 1e4 : 1e8); sec = 0; }
      else sec += n;
    }
    return Math.round(total + sec);
  }
  function takeAmount(s) {
    let m = s.match(/(\d[\d,]*)\s*원/), u = s.match(new RegExp(UNIT));
    if (u && (!m || u.index <= m.index)) return { amount: unitValue(u[0]), rest: s.replace(u[0], ' ') };
    if (!m) for (const x of s.matchAll(/(?<![\w가-힣.,-])(\d[\d,]*)(?![\d,]|\s*(?:일|월|시|분|개|명|번|잔|인분|년|%))(?![a-z])/gi))
      if (+x[1].replace(/,/g, '') >= 100) { m = x; break; }
    if (!m) return { amount: 0, rest: s };
    return { amount: +m[1].replace(/,/g, ''), rest: s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length) };
  }
  function takeDate(s, now) {
    const at = (y, mo, d) => new Date(y, mo, d); const Y = now.getFullYear(), M = now.getMonth(), D = now.getDate();
    const cut = (m, d) => ({ date: ymd(d), rest: s.replace(m[0], ' '), found: true }); let m;
    const valid = (mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(2024, mo, 0).getDate();
    if ((m = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/)) && valid(+m[2], +m[3])) return cut(m, at(+m[1], m[2] - 1, +m[3]));
    if ((m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:에)?/) || s.match(/(?<!\d)(\d{1,2})\/(\d{1,2})(?!\d)/)) && valid(+m[1], +m[2])) {
      let d = at(Y, m[1] - 1, +m[2]); if (d > at(Y, M, D + 1)) d = at(Y - 1, m[1] - 1, +m[2]); return cut(m, d);
    }
    if ((m = s.match(/(\d{1,3})\s*일\s*전(?:에)?/))) return cut(m, at(Y, M, D - m[1]));
    for (const [re, n] of [[/그저께|그제|엊그제/, 2], [/어제/, 1], [/오늘|방금/, 0]]) if ((m = s.match(re))) return cut(m, at(Y, M, D - n));
    if ((m = s.match(/(?<!\d)(\d{1,2})\s*일(?:에)?(?=\s|$)/)) && +m[1] >= 1 && +m[1] <= 31) {
      let mo = +m[1] > D ? M - 1 : M; if (+m[1] <= at(Y, mo + 1, 0).getDate()) return cut(m, at(Y, mo, +m[1]));
    }
    return { date: ymd(now), rest: s, found: false };
  }
  const TAIL = '(?:은행|카드|통장|계좌|체크카드|체크|뱅크|페이)?(?:에서|으로|로|은|는|이|가|에|의|꺼|거)?';
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function accountOf(tok, book) {
    const t = low(tok), all = [];
    for (const a of (book && book.accounts) || []) all.push([a.name, a.name]);
    for (const [name, al] of Object.entries(BANKS)) for (const x of al) all.push([name, x]);
    all.sort((a, b) => b[1].length - a[1].length);
    for (const [name, x] of all) if (new RegExp('^' + esc(low(x)) + TAIL + '$').test(t)) return name;
    return '';
  }
  function dict(base, extra) { const o = {}; for (const k in base) o[k] = base[k]; for (const k of extra || []) if (!o[k]) o[k] = [k]; return o; }
  function lookup(tok, d) {
    const t = low(tok); let best = '', len = 0;
    for (const [name, words] of Object.entries(d)) for (const w of [name, ...words]) {
      const k = low(w); if (k.length <= len) continue;
      if (t === k || (k.length > 1 && t.includes(k)) || (k.length === 1 && new RegExp('^' + k + '(값|비|집)?(을|를|이|은)?$').test(t))) { best = name; len = k.length; }
    }
    return best;
  }
  const learned = (memo, book) => (book && book.rules && Object.hasOwn(book.rules, low(memo)) && book.rules[low(memo)]) || null;
  const NOISE = /^(썼어|썼음|썼다|씀|사용|결제|결제함|결제했어|냈어|냄|샀어|샀음|삼|먹음|먹었어|마심|마셨어|지출|했어|함|했음|추가|기록|기록해줘|입력|해줘|에서|으로|로|에|받았어|받음|받았다|들어옴|들어왔어|입금|입금됨|이체|이체함|이체했어|송금|보냄|보냈어|옮김|좀|나|내가|및|랑|하고)$/;

  function parseEntry(text, book, now) {
    now = now || new Date();
    const d = takeDate(text, now), a = takeAmount(d.rest);
    const cats = dict(CATS, book && book.cats), types = dict(TYPES, book && book.types);
    const e = { kind: 'expense', amount: a.amount, date: d.date, time: '', account: '', to: '', cat: '', type: '', memo: '' };
    const move = /이체|송금|옮[김겼]|보[냄냈]/.test(text), memo = []; let incType = '', incWord = /입금|받[음았]|들어[옴왔]|수입/.test(text);
    for (const raw of a.rest.split(/[\s,]+/)) {
      const tok = raw.replace(/^[^\w가-힣]+|[^\w가-힣]+$/g, ''); if (!tok) continue;
      const acc = accountOf(tok, book);
      if (acc && !e.account) { e.account = acc; continue; }
      if (acc && move && !e.to && acc !== e.account) { e.to = acc; continue; }
      const i = lookup(tok, INC); if (i && !incType) { incType = i; if (low(tok) !== low(i)) memo.push(tok); continue; }
      if (NOISE.test(tok)) continue;
      const c = lookup(tok, cats), t = lookup(tok, types);
      // 같은 낱말이 둘 다에 걸리면 이름이 정확히 같은 쪽을 우선합니다.
      if (c && !e.cat && !(t && tok === t)) { e.cat = c; if (low(tok) !== low(c)) memo.push(tok); continue; }
      if (t && !e.type) { e.type = t; if (low(tok) !== low(t)) memo.push(tok); continue; }
      memo.push(tok);
    }
    e.memo = memo.join(' ');
    if (move && e.to) { e.kind = 'transfer'; e.cat = e.type = ''; return e; }
    // "엄마 용돈 보냄"처럼 보낸 돈은 지출입니다.
    if ((incType && !move && !/드[림렸]|줬|줌/.test(text)) || incWord) { e.kind = 'income'; e.type = incType || '기타수입'; e.cat = ''; return e; }
    if (incType && !e.memo) e.memo = incType;
    const r = learned(e.memo, book); if (r) { e.cat = e.cat || r.cat; e.type = r.type || e.type; }
    e.cat = e.cat || '생활'; e.type = e.type || '기타';
    return e;
  }

  // ── 카드·은행 알림과 문자 ──────────────────────────────────────────
  // 형식별 예시와 출처는 notices.json과 NOTICES.md에 있습니다.
  const PKG = { 'com.kakaobank.channel': '카카오뱅크', 'viva.republica.toss': '토스뱅크', 'com.kbankwith.smartbank': '케이뱅크', 'com.shinhan.sbanking': '신한',
    'com.kbcard.cxh.appcard': '국민', 'com.hanaskcard.paycla': '하나', 'com.lcacapp': '롯데카드' };
  const CARD_APP = /^com\.(kbcard\.cxh\.appcard|hanaskcard\.paycla|lcacapp)$/i, CHAT_APP = /messag|\.mms|kakao\.talk/i;
  // 알림에서만 쓰는 이름. '롯데'나 '씨티'는 말로 적을 때 가게 이름일 수 있어 BANKS에는 넣지 않습니다.
  const ISSUERS = Object.entries(BANKS).filter(([n]) => n !== '현금').flatMap(([n, xs]) => xs.map(x => [n, low(x)]))
    .concat([['롯데카드', '롯데'], ['씨티', '씨티']]).filter(([, x]) => x !== '카카오').sort((a, b) => b[1].length - a[1].length);
  const WALLET = /(?:삼성|samsung|네이버|카카오|애플|apple)\s*(?:페이|월렛|pay|wallet)|npay/gi;
  const ISS_TAIL = '(?:국민|카드|은행|뱅크|체크|법인|가족|개인|bc|sol)';
  // 가게 이름(현대백화점, 우리사랑동물병원, 하나로마트)과 구별하려고 뒤에 오는 글자까지 봅니다.
  const issuerRe = x => new RegExp((/^[a-z]/.test(x) ? '(?<![a-z가-힣])' : '(?:(?<![가-힣])|(?<=keb|kb|nh|ibk|oo))') + esc(x) +
    '(?:' + ISS_TAIL + '|\\s*[(\\]]|\\s?[\\d*]|,\\s?\\d|\\s?(?:출금|입금)|(?:해외)?(?:승인|취소)|\\*?카드|$|\\n' + (x === '현대' ? '| [^\\n\\d]{0,20}(?:승인|취소)' : /^[가-힣]{2}$/.test(x) ? '' : '|(?![가-힣a-z])') + ')', 'i');
  const ISSUER_RES = ISSUERS.map(([n, x]) => [n, issuerRe(x)]);
  function issuerOf(s) {
    let p = 1e9, r = ''; s = low(s).replace(WALLET, ' ');
    for (const [n, re] of ISSUER_RES) { const m = re.exec(s); if (m && m.index < p) { p = m.index; r = n; } }
    return r;
  }
  function appIssuer(n) {
    if (PKG[low(n.pkg)]) return PKG[low(n.pkg)];
    const a = low(n.app).replace(WALLET, ' ').trim(); if (!a || CHAT_APP.test(n.pkg || '')) return '';
    for (const [name, x] of ISSUERS) if (a.startsWith(x)) return name;
    return '';
  }
  // 보이지 않는 글자를 없애고 금액 쓰는 법을 하나로 맞춥니다.
  const tidy = s => String(s || '').normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\u00a0\u2000-\u200a\u3000]/g, ' ').replace(/\r\n?/g, '\n')
    .replace(/(?:₩|￦|\bKRW)\s*(-?\d[\d,]*)(?:\.0+)?(?!\s*원)/g, '$1원');
  // 결제한 돈이 아닌 숫자(누적, 잔액, 할인 등)를 지웁니다.
  const dropSums = s => s.replace(/(?:누적|잔액|잔여|한도|적립|할인|포인트|캐시백|수수료|출금\s?가능|사용\s?가능)(?:이용|사용|한도|예정|취소|가능|금액|액)*(?:이|은|는)?\s*[:：]?\s*-?\d[\d,]*\s*(?:원|P\b|점)?/gi, ' ');
  const CUR = 'USD|JPY|EUR|CNY|HKD|TWD|THB|VND|GBP|AUD|CAD|SGD|PHP|MYR|IDR|CHF|NZD|US\\$';
  const FOREIGN = new RegExp('(?:' + CUR + ')\\s*\\d[\\d,.]*\\d|\\d[\\d,.]*\\s*(?:\\((?:' + CUR + ')\\)|(?:' + CUR + ')\\b|달러|엔(?![가-힣])|유로|위안)', 'i');
  const CANCEL = /(?:취소(?!\s*(?:내역|문의|방법|가능|신청|시\s|요청|수수료))(?=$|[\s)\]|.,:\d]|완료|처리|되|됐|승인|접수|금액)|환불(?!\s*(?:내역|문의|방법|가능|신청|요청|정책))(?=$|[\s)\]|.,:]|완료|처리|되|됐|받))/;
  const NEVER = /\(광고\)|\[광고\]|^광고|인증번호|본인\s*확인|실패|거절|부족|안\s*(?:됐|되었)|예정|승인\s*(?:요청|불가|대기)|카드\s*대금|카드값|결제\s*대금|이용\s*대금|선결제|초과\s*납부|한도\s*초과/;
  const MAYBE_NOT = /광고|쿠폰|이벤트|최대|청구|명세서|요청|결제\s*금액|하실|하세요|주세요|기준\)|안내서/;
  // 같은 은행 안에서 자리만 옮긴 돈
  const POCKET = /세이프박스|저금통|돈\s*모으기|나눠\s*모으기|이자\s*받는\s*저금통/;
  const STATUS = '(?:해외|자동납부|자동결제|온라인|체크카드?|신용)?(?:승인|취소|결제|출금|입금|이체|송금|환불|사용|이용|납부|처리)';
  const STATUS_TOK = new RegExp('^(?:' + STATUS + ')+(?:금액|내역|알림|안내|완료|처리|거래|취소)*(?:이|가|을|를)?(?:되었습니다|되었어요|됐습니다|됐어요|됨|했습니다|했어요|하였습니다|완료)?$|^(?:되었습니다|되었어요|됐어요|됐습니다|완료|완료되었습니다|완료됐어요|했어요|했습니다|보냈어요|보냈습니다|받았어요|받았습니다|냈어요|금액|일시불|할부|원|님|님이|님께|님에게|신용|체크|체크카드|카드|통장|계좌|내|에|에서|으로|로|잔액|누적|건|을|를|이|가)$');
  function noticeDate(s, now) {
    const near = s.match(/(?<![\d*-])(?:(\d{4})[-./]\s?)?(\d{1,2})[-./](\d{1,2})[.,]?\s*(?<=[\s,])(\d{1,2}):(\d{2})(?::\d{2})?/) || s.match(/(?<![\d*])()(\d{1,2})월\s*(\d{1,2})일\s*(\d{1,2}):(\d{2})/)
      || s.match(/(?<![\d*-])(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?!\d)/) || s.match(/(?<![\d*/-])()(\d{1,2})\/(\d{1,2})(?![\d/])/) || s.match(/()(\d{1,2})월\s*(\d{1,2})일/);
    if (near && +near[2] >= 1 && +near[2] <= 12 && +near[3] >= 1 && +near[3] <= 31) {
      const Y = now.getFullYear(), mo = near[2] - 1, d = +near[3]; let at = new Date(near[1] ? +near[1] : Y, mo, d);
      if (!near[1] && at > new Date(Y, now.getMonth(), now.getDate() + 1)) at = new Date(Y - 1, mo, d);
      const ok = near[4] && +near[4] < 24 && +near[5] < 60;
      return { date: ymd(at), time: ok ? pad(near[4]) + ':' + near[5] : '', rest: s.replace(near[0], ' ') };
    }
    const t = s.match(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?(?!\d)/);
    return { date: '', time: t ? pad(t[1]) + ':' + t[2] : '', rest: t ? s.replace(t[0], ' ') : s };
  }
  // 돈의 방향이 화살표로 적힌 알림: "내 통장(1111) → 가게", "가게 ← 통장(1111)"
  const MINE = /통장|계좌|^내\s|예금/;
  function arrow(s) {
    for (const l of s.split('\n')) { const m = l.match(/^(.*?)\s*(→|←|->|<-)\s*(.*)$/); if (m) { const [a, b] = [m[1].trim(), m[3].trim()]; return m[2] === '→' || m[2] === '->' ? { from: a, to: b } : { from: b, to: a }; } }
    return null;
  }
  const namesOf = book => String((book && book.me) || '').split(/[,\s]+/).filter(x => x.length >= 2);
  // 가려진 이름(홍*동)도 내 이름(홍길동)과 맞춰 봅니다.
  function isMe(s, book) {
    const words = String(s || '').split(/[\s()|·,]+/).map(w => w.replace(/(님께|님에게|님이|님|에게|께)$/, ''));
    return namesOf(book).some(n => words.some(w => w === n || (w.includes('*') && w.length === n.length && [...w].every((c, i) => c === '*' || c === n[i]) && /[가-힣]/.test(w))));
  }
  const ISS_ANY = '(?:' + ISSUERS.map(([, x]) => esc(x)).join('|') + ')';
  const HEAD = new RegExp('^(?:\\d차 )?[^\\n\\d]{0,12}?(?<![가-힣])(?:keb|kb|nh|ibk|oo)?\\s?' + ISS_ANY + '(?:' + ISS_TAIL + '|\\*카드)*\\s*(?:\\([\\d*]+\\)|[\\d*]{4})?\\s*[\\])]?\\s*-?\\s?(?:(?<=현대 )(?:[a-z가-힣]+ ){1,3})?(?:자동납부\\s?|해외)?(?:승인|취소)(?:\\s?취소)?(?:\\d{4}|\\([\\d*]+\\))?', 'gim');
  const ISS_BIT = new RegExp('\\[[^\\]\\n]*' + ISS_ANY + '[^\\]\\n]*\\]|(?<![가-힣])(?:keb|kb|nh|ibk|oo)?' + ISS_ANY + '(?:(?:' + ISS_TAIL + '|\\*카드)+(?![가-힣])(?:\\s?\\([\\d*]+\\)|\\s?[\\d*]{4})?|\\s?\\([\\d*]+\\)|\\s?[\\d*]{4}(?![\\d*]))|^\\s*(?:keb하나|kb국민)(?=\\s)', 'gim');
  const LEAD = new RegExp('^\\s*' + ISS_ANY + '(?=[\\s,]|$)(?=[\\s,]*(?:출금|입금|$|\\n|\\s\\*))', 'i');
  function shopOf(s) {
    const label = s.match(/(?:가맹점명?|사용처|이용처|받는\s?분|보낸\s?분)\s*[:：]\s*([^\n]+?)(?=\s+-\s|\n|$)/); if (label) return label[1].trim().slice(0, 60);
    s = s.replace(/<제목:[^>]*>|\[Web발신\]|\[국제발신\]/g, ' ').replace(/^.*(?:채널 추가하고|채널을 추가|수신거부|https?:\/\/).*$/gm, ' ').replace(/\[(?:체크|신용)?[.\s]?(?:승인|취소)\]/g, ' ');
    s = s.replace(/^[^\n|]*카드\s*\|/gm, ' ').replace(HEAD, ' ').replace(ISS_BIT, ' ').replace(/\((?:신용|체크)?,?\s*(?:일시불|할부)[^)]*\)|(?:신용|체크)\([^)\n]*\)|[가-힣A-Za-z ]*(?:통장|계좌|카드|예금)\s?\([\d*-]+\)|입출금\([\d*-]+\)/g, ' ')
      .replace(/일시불|할부\s*\d*\s*개?월?|(?<!\d)\d{1,2}\s*개월|\(\s?\d+건\)/g, ' ')
      .replace(/(?<![가-힣*])[가-힣]{0,3}\*{1,3}[가-힣]{0,2}(?:\s?\([\d*]+\))?(?:\s?님)?[.,]?(?=[\s\n]|$)/g, ' ').replace(/(?<![가-힣])[가-힣]{2,4}\s?(?:회원님|고객님|님)[.,]?(?=[\s\n]|$)/g, ' ')
      .replace(/\[?(?<!\S)\[?[\d-]*\*[\d*-]*\]?/g, ' ').replace(/(?<!\S)\([A-Z]{2}\)/g, ' ');
    return s.split(/[\s|]+/).map(t => t.replace(/^[^\w가-힣(]+|[^\w가-힣)+]+$/g, '').replace(/^\)+|^\((?![^)]*\))|(?<!\([^()]*)\)$/g, '').replace(/(에서|에게|님께|님이|님에게)$/, ''))
      .filter(t => t && !STATUS_TOK.test(t) && !/^[\d,.\-()/[\]:*]+$/.test(t)).join(' ').trim().slice(0, 60);
  }
  /* 앱이 읽은 결제 알림 {app, pkg, title, text, at}를 내역으로 바꿉니다. 기록할 것이 아니면 null.
     원화 금액이 없는 해외 결제는 { foreign } 으로 돌려줍니다. */
  function parseNotice(n, book) {
    const now = new Date(n.at), pkg = low(n.pkg), title = tidy(n.title).trim(), text = tidy(n.text).trim(), raw = title + '\n' + text;
    const chat = CHAT_APP.test(pkg), web = /\[Web발신\]/.test(text), body = dropSums(text.replace(/\[Web발신\]/g, '\n')).trim(), head = dropSums(title);
    if (NEVER.test(raw)) return null;
    const named = issuerOf(title), inBody = issuerOf(body.trim()), when = noticeDate(body, now);
    // 사람이 보낸 문자나 대화는 결제 알림이 아닙니다.
    if (chat && (/^\+?(82)?[\s-]?0?10[-\s\d]/.test(title) || !(web || named || (inBody && when.date && when.time)))) return null;
    const cancel = CANCEL.test(raw), strong = !!(named || inBody || PKG[pkg]) && /승인|취소|체크카드\s?출금/.test(raw) && (!!when.time || cancel);
    if (!strong && MAYBE_NOT.test(raw)) return null;
    // 승인이라는 말 없이 카드사, 시각, 일시불/누적만 적는 형식도 있습니다.
    const bare = !!inBody && !!when.date && !!when.time && (web || chat);
    if (!bare && !/승인|결제|출금|입금|이체|송금|사용|취소|환불|보냈|받았|납부\s?완료|냈어요/.test(raw)) return null;
    // 카드사가 카드값을 받았거나 돌려줬다는 안내입니다. 실제 돈은 은행 알림으로 기록합니다.
    if (!/승인|체크/.test(raw) && !cancel && /(출금|입금)\s?되|돌려받/.test(raw) && (CARD_APP.test(pkg) || /\[[^\]\n]*(카드|법인)\]/.test(text))) return null;
    const pay = /승인|결제|체크카드|사용|일시불/.test(raw), src = (n.pkg || '') + (chat ? ':' + title.slice(0, 24) : '');
    const won = s => s.match(/(\d[\d,]*)\s*원/) || s.match(/(?:출금|입금|이체)\s*(\d{1,3}(?:,\d{3})+|\d{3,})(?![\d*/:.-])/), hm = won(head), am = hm || won(body);
    const amount = am ? +am[1].replace(/,/g, '') : 0;
    const issuer = PKG[pkg] || named || appIssuer(n) || inBody;
    if (!amount) {
      const f = strong && !cancel && (body.match(FOREIGN) || head.match(FOREIGN));
      return f ? { foreign: f[0].trim(), account: issuer, memo: shopOf(when.rest.replace(f[0], ' ')), src } : null;
    }
    const cut = s => (hm ? s.replace(/-?\d[\d,]*\s*원/g, ' ') : s.replace(am[0], x => ' ' + x.replace(/[\d,]+\s*원?/, '') + ' '));
    const ar = arrow(body), clean = s => s.replace(/^내\s+/, '').trim();
    const flow = (hm && /입금|출금|받았|보냈|이체|송금/.test(head) ? head : raw).replace(/입출금/g, '');
    let income = !cancel && /입금|받았/.test(flow) && !/출금/.test(flow);
    let memo, other = '', own = false;
    if (ar) {
      const from = MINE.test(ar.from), to = MINE.test(ar.to);
      other = clean(income ? ar.from : ar.to); own = (from && to) || isMe(other, book);
      memo = other;
      if (from && to) other = issuerOf(other);
    } else {
      const sent = body.match(/통장에서\s+(\S+?)(?:으로|로)\s+[\d,]+\s*원/), at = head.match(/^(.+?)에서\s+[\d,]+\s*원/);
      memo = sent ? sent[1] : at && !MINE.test(at[1]) ? at[1].trim() : shopOf(cut(when.rest).replace(LEAD, ' ').replace(/내\s*(?:\S+\s)?통장에서(?:\s*이)?/, ' ').replace(/(?:^|\s)(?:이|가|을|를)\s+(?=출금|입금|결제|송금|이체)/g, ' '));
      if (!memo && hm) memo = shopOf(cut(head));
      if (/납부\s?완료|냈어요/.test(raw)) memo = memo.replace(/(의)?\s*(이자)?[을를]?\s*(냈어요)?\s*[을를]?$/, m => (/이자/.test(m) ? ' 이자' : ''));
      other = memo; own = isMe(when.rest.replace(/[가-힣]\*[가-힣]\s?\([\d*]+\)/g, ' '), book);
    }
    if (POCKET.test(body) && !pay) return null;
    const bank = !cancel && (/출금|입금|이체|송금|보냈|받았/.test(raw)) && !/승인|결제|체크카드/.test(raw);
    const kind = income ? 'income' : 'expense', r = learned(memo, book), bal = (text.match(/(?:누적|잔액)(?:이용)?(?:금액)?\s*[:：]?\s*(-?[\d,]+)/) || [])[1] || '';
    const e = { kind, cancel, amount, date: when.date || ymd(now), time: when.time || (when.date && when.date !== ymd(now) ? '' : pad(now.getHours()) + ':' + pad(now.getMinutes())), account: issuer, to: '',
      cat: income ? '' : (r && r.cat) || '생활', type: income ? lookup(raw.replace(/\s/g, ''), { '월급': ['월급', '급여'], '이자': ['이자'] }) || '기타수입' : (r && r.type) || lookup(memo.replace(/\s/g, ''), dict(TYPES, book && book.types)) || '기타',
      memo, src, bal, said: !!when.time, via: bank ? 'bank' : 'card', at: +now };
    if (!bank) return e;
    // 은행에서 카드사로 나간 돈은 카드값입니다. 결제할 때 이미 지출로 적었으므로 계좌 사이의 이체로 둡니다.
    const card = !income && /카드(\s?자동이체|대금)?$/.test(other.replace(/\([\d*]+\)/g, '').trim()) && issuerOf(other);
    if (card) return card === issuer ? null : { ...e, kind: 'transfer', to: card, cat: '', type: '' };
    if (!own) return e;
    const peer = issuerOf(other);
    return { ...e, kind: 'transfer', cat: '', type: '', account: income ? peer : issuer, to: income ? issuer : peer };
  }

  // 붙여 넣은 카드 승인·은행 입출금 문자
  function parseSms(text, book, now) {
    if (!/\[Web발신\]|승인|출금|입금/.test(text) || !/\d[\d,]*\s*원|(?:출금|입금)\s*[\d,]+/.test(text)) return null;
    if (!/\[Web발신\]/.test(text) && !/승인/.test(text) && !(/\d{1,2}[/.-]\d{1,2}/.test(text) && /잔액/.test(text))) return null;
    const e = parseNotice({ app: '', pkg: '', title: '', text, at: +(now || new Date()) }, book); if (!e || e.foreign) return null;
    if (!e.said) e.time = '';
    e.src = 'paste'; return e;
  }

  // 분 단위 시각. 시각이 없으면 NaN
  const mins = x => { if (!x.time) return NaN; const [y, m, d] = x.date.split('-'), [a, b] = x.time.split(':'); return Date.UTC(y, m - 1, d, a, b) / 6e4; };
  const plain = s => low(s).replace(/\(주\)|㈜|주식회사|[^a-z0-9가-힣]/g, '');
  const alike = (a, b) => { a = plain(a); b = plain(b); return !!a && !!b && (a.includes(b) || b.includes(a)); };
  const fits = (a, b) => !a || !b || a === b;
  const mark = e => [e.src, e.bal, e.said ? e.time : '', plain(e.memo).slice(0, 20)].join('|');
  /* 해석한 알림을 차례로 장부에 반영합니다. add(e)는 내역을 만들고 id를 돌려줍니다.
     카드 앱, 은행 앱, 문자, 페이 앱이 같은 거래를 따로 알려도 한 건만 남깁니다. */
  function take(book, items, add) {
    const out = { ids: [], dup: 0, can: [], miss: [], foreign: [], moved: 0 }, tx = book.tx, cx = (book.cx = book.cx || []);
    const near = (x, e, n) => { const g = Math.abs(mins(x) - mins(e)); return Number.isNaN(g) ? x.date === e.date : g <= n; };
    const seenBy = x => String(x.seen || '').split('\n').filter(Boolean).map(s => s.split('|'));
    const same = (x, e) => {
      if (x.amount !== e.amount || !near(x, e, 3)) return false;
      if (x.kind === 'transfer' && e.kind !== 'transfer') { if (e.kind === 'income' ? x.to !== e.account : x.account !== e.account) return false; }
      else if (x.kind === 'transfer' && e.kind === 'transfer') { if (!(x.account && x.account === e.account && fits(x.to, e.to)) && !(x.to && x.to === e.to && fits(x.account, e.account))) return false; }
      else if (x.kind !== e.kind || !fits(x.account, e.account)) return false;
      if (!x.src) return false;
      const mine = seenBy(x).filter(s => s[0] === e.src);
      // 같은 앱이 보낸 알림은 누적·잔액이나 적힌 시각이 다르면 서로 다른 결제입니다.
      if (mine.length) return mine.some(s => s[3] === plain(e.memo).slice(0, 20) && !(s[1] && e.bal && s[1] !== e.bal) && !(s[2] && e.said && s[2] !== e.time));
      return x.src !== e.src || alike(x.memo, e.memo) || !x.memo;
    };
    for (const e of items) {
      if (!e) continue;
      if (e.foreign) { out.foreign.push(e); continue; }
      if (e.cancel) {
        // 같은 취소를 두 앱이 알리면 한 번만 지웁니다.
        const again = cx.find(c => c.amount === e.amount && Math.abs(c.at - e.at) <= 6e5 && fits(c.account, e.account) && !c.src.split('\n').includes(e.src) && (fits(c.memo, e.memo) || alike(c.memo, e.memo)));
        if (again) { again.src += '\n' + e.src; out.dup++; continue; }
        const from = Date.parse(e.date) - 120 * 864e5, l = tx.filter(x => x.kind === 'expense' && !x.grp && x.amount === e.amount && fits(x.account, e.account) && x.date <= e.date && Date.parse(x.date) >= from)
          .map((x, i) => ({ x, i, p: e.memo && x.memo ? (alike(x.memo, e.memo) ? 2 : 0) : 1 })).filter(c => c.p).sort((a, b) => b.p - a.p || b.x.date.localeCompare(a.x.date) || (b.x.time || '').localeCompare(a.x.time || '') || b.i - a.i);
        cx.push({ amount: e.amount, account: e.account, memo: e.memo, src: e.src, at: e.at }); if (cx.length > 50) cx.shift();
        if (l.length) { tx.splice(tx.indexOf(l[0].x), 1); out.can.push(l[0].x); } else out.miss.push(e);
        continue;
      }
      const d = tx.findLast(x => same(x, e));
      if (d) {
        const s = mark(e); if (!String(d.seen || '').split('\n').includes(s)) d.seen = (d.seen ? d.seen + '\n' : '') + s;
        if (!d.account && d.kind === e.kind) d.account = e.account;
        if (!d.memo && e.memo) { d.memo = e.memo; if (d.kind === 'expense' && e.cat) { d.cat = e.cat; d.type = e.type; } }
        out.dup++; continue;
      }
      // 한 은행에서 나간 돈이 곧바로 다른 내 은행에 들어오면 내 계좌끼리의 이체입니다.
      if (e.via === 'bank') {
        const p = tx.findLast(x => {
          if (x.via !== 'bank' || x.amount !== e.amount || !near(x, e, 3) || !e.time || !x.time) return false;
          // 내 이름을 적어 두었으면 이름으로 확인된 것만 묶습니다.
          if (namesOf(book).length && x.kind !== 'transfer' && e.kind !== 'transfer') return false;
          if (x.kind === 'transfer' && e.kind === 'transfer') return (!x.to && !!e.to && fits(x.account, e.account)) || (!x.account && !!e.account && fits(x.to, e.to));
          const a = x.kind === 'transfer' ? (x.to ? 'income' : 'expense') : x.kind, b = e.kind === 'transfer' ? (e.account ? 'expense' : 'income') : e.kind;
          if (x.kind === 'transfer' && x.to && x.account) return false; if (e.kind === 'transfer' && e.to && e.account) return false;
          const xa = x.to || x.account, ea = e.to || e.account; return a !== b && !!xa && !!ea && xa !== ea;
        });
        if (p) {
          const out1 = p.kind === 'expense' || (p.kind === 'transfer' && !!p.account), acc = e.kind === 'transfer' ? (out1 ? e.to : e.account) : e.account;
          if (out1) p.to = acc; else { p.to = p.to || p.account; p.account = acc; }
          p.kind = 'transfer'; p.cat = p.type = ''; p.seen = (p.seen ? p.seen + '\n' : '') + mark(e); if (!out.ids.includes(p.id)) out.moved++; continue;
        }
      }
      out.ids.push(add({ ...e, seen: mark(e) }));
    }
    return out;
  }

  // 메시지 하나 -> 할 일
  function interpret(text, book, now) {
    text = text.trim(); now = now || new Date();
    if (/\[Web발신\]/.test(text)) {
      const list = text.split(/(?=\[Web발신\])/).map(s => parseSms(s, book, now)).filter(Boolean);
      if (list.length) return { do: 'sms', items: list };
    } else { const one = parseSms(text, book, now); if (one) return { do: 'sms', items: [one] }; }
    if (/얼마|합계|총액|총\s*지출|내역|보여|알려/.test(text)) return query(text, book, now);
    const last = /방금|아까|마지막|직전/.test(text);
    if (/^(취소|삭제|지워)(해?줘)?$/.test(text) || (last && /삭제|취소|지워/.test(text))) return { do: 'undo' };
    if (/바꿔|수정|고쳐|변경|아니라/.test(text)) {
      const s = text.replace(/방금|아까|마지막|직전|바꿔\S*|수정\S*|고쳐\S*|변경\S*/g, ' ').replace(/^.*아니라/, ' ');
      const dt = takeDate(s, now), am = takeAmount(dt.rest), p = {}; if (dt.found) p.date = dt.date; if (am.amount) p.amount = am.amount;
      const cats = dict(CATS, book && book.cats), types = dict(TYPES, book && book.types);
      for (const t of am.rest.split(/\s+/).filter(Boolean)) {
        const a = accountOf(t, book), c = lookup(t, cats), y = lookup(t, types); if (a) p.account = a; else if (c) p.cat = c; else if (y) p.type = y;
      }
      return { do: 'edit', patch: p };
    }
    const rep = parseRepeat(text, book, now); if (rep) return rep;
    const parts = [];
    for (const s of text.split(/\n|,(?!\d{3}(?!\d))|\s그리고\s/).map(x => x.trim()).filter(Boolean)) {
      const has = takeAmount(takeDate(s, now).rest).amount > 0, prev = parts[parts.length - 1];
      if (prev && (!has || !prev.has)) { prev.s += ' ' + s; prev.has = prev.has || has; } else parts.push({ s, has });
    }
    const items = parts.filter(p => p.has).flatMap(p => parseInstallment(p.s, book, now));
    return items.length ? { do: 'add', items } : { do: 'ask', text };
  }
  const monthDay = (y, mo, day) => new Date(y, mo, Math.min(day, new Date(y, mo + 1, 0).getDate()));
  // 반복 규칙의 다음 날짜. date가 규칙에 맞는 날이면 그 다음 회차를 돌려줍니다.
  function nextDate(rule, date) {
    const [y, m, d] = date.split('-').map(Number);
    return ymd(rule.freq === 'week' ? new Date(y, m - 1, d + 7) : monthDay(y, m, rule.day));
  }
  function parseRepeat(text, book, now) {
    let freq, day, m, first; const Y = now.getFullYear(), M = now.getMonth(), D = now.getDate();
    if ((m = text.match(/매(?:달|월)(?:\s*(?:(\d{1,2})\s*일|(말일))(?:에|마다)?)?/))) {
      freq = 'month'; day = m[2] ? 31 : m[1] ? +m[1] : D; if (day < 1 || day > 31) return null;
      first = monthDay(Y, M, day); if (first < new Date(Y, M, D)) first = monthDay(Y, M + 1, day);
    } else if ((m = text.match(/매주(?:\s*([일월화수목금토])(?:요일(?:에|마다)?|(?=\s)))?/))) {
      freq = 'week'; day = m[1] ? '일월화수목금토'.indexOf(m[1]) : now.getDay(); first = new Date(Y, M, D + (day - now.getDay() + 7) % 7);
    } else return null;
    const item = parseEntry(text.replace(m[0], ' '), book, now); if (!item.amount) return { do: 'ask', text };
    return { do: 'repeat', rule: { freq, day, next: ymd(first) }, item };
  }
  // "120만원 12개월 할부"는 달마다 한 건씩 나누고, 나머지 원은 첫 회차에 더합니다.
  function parseInstallment(text, book, now) {
    const m = /할부/.test(text) && text.match(/(\d{1,2})\s*개월/), n = m ? +m[1] : 0;
    const e = parseEntry(text.replace(m ? m[0] : /$^/, ' ').replace(/할부(로)?/g, ' '), book, now);
    if (n < 2 || n > 60 || e.kind !== 'expense') return [e];
    const each = Math.floor(e.amount / n), [y, mo, d] = e.date.split('-').map(Number);
    return Array.from({ length: n }, (_, i) => ({ ...e, amount: i ? each : e.amount - each * (n - 1),
      date: ymd(monthDay(y, mo - 1 + i, d)), part: i + 1 + '/' + n }));
  }
  function query(text, book, now) {
    const Y = now.getFullYear(), M = now.getMonth(), D = now.getDate(), f = {}; let from, to, label, m;
    if (/오늘/.test(text)) { from = to = ymd(now); label = '오늘'; }
    else if (/어제/.test(text)) { from = to = ymd(new Date(Y, M, D - 1)); label = '어제'; }
    else if (/이번\s*주/.test(text)) { from = ymd(new Date(Y, M, D - (now.getDay() + 6) % 7)); to = ymd(now); label = '이번 주'; }
    else {
      let mo = M; label = '이번 달'; if (/지난\s*달|저번\s*달/.test(text)) { mo = M - 1; label = '지난달'; }
      else if ((m = text.match(/(\d{1,2})\s*월/)) && +m[1] >= 1 && +m[1] <= 12) { mo = m[1] - 1; if (mo > M) mo -= 12; label = m[1] + '월'; }
      from = ymd(new Date(Y, mo, 1)); to = ymd(new Date(Y, mo + 1, 0));
    }
    const kind = /수입|벌었|들어온/.test(text) ? 'income' : 'expense', cats = dict(CATS, book && book.cats), types = dict(TYPES, book && book.types);
    for (const t of text.replace(/이번\s*[달주]|지난\s*달|저번\s*달|[?？]/g, ' ').split(/\s+/).filter(Boolean)) {
      const a = accountOf(t, book), c = lookup(t, cats), y = lookup(t, types); if (a) f.account = a; else if (c) f.cat = c; else if (y) f.type = y;
    }
    return { do: 'query', from, to, label, kind, filter: f };
  }
  const api = { interpret, nextDate, parseEntry, parseSms, parseNotice, take, accountOf, ymd, won, BANKS, CATS, TYPES, INC };
  if (typeof module !== 'undefined') module.exports = api; else root.Budget = api;
})(typeof self !== 'undefined' ? self : this);
