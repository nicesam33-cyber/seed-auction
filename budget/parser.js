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

  // 카드 승인·은행 입출금 문자
  function parseSms(text, book, now) {
    if (!/\[Web발신\]|승인|출금|입금/.test(text) || !/\d[\d,]*\s*원|(?:출금|입금)\s*[\d,]+/.test(text)) return null;
    if (!/\[Web발신\]/.test(text) && !/승인/.test(text) && !(/\d{1,2}[/.-]\d{1,2}/.test(text) && /잔액/.test(text))) return null;
    now = now || new Date();
    const body = text.replace(/\[Web발신\]/g, ' ').replace(/(누적|잔액|한도)[^\d\n]*[\d,]+\s*원?/g, ' ');
    const am = body.match(/(\d[\d,]*)\s*원/) || body.match(/(?:출금|입금)\s*(\d[\d,]*)/); if (!am) return null;
    const d = takeDate(body.replace(/(\d{1,2})[.-](\d{1,2})(?=\s+\d{1,2}:)/, '$1/$2'), now), tm = body.match(/(\d{1,2}):(\d{2})/);
    let account = ''; const al = [];
    for (const [n, xs] of Object.entries(BANKS)) for (const x of xs) al.push([n, x]);
    al.sort((a, b) => b[1].length - a[1].length);
    // 상호가 아니라 발신사 이름을 잡도록 가장 앞에 나온 이름을 고릅니다.
    let pos = 1e9; for (const [n, x] of al) { const i = low(body).indexOf(low(x)); if (i >= 0 && i < pos) { pos = i; account = n; } }
    const memo = d.rest.replace(am[0], ' ').replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ').split(/[\n\s]+/).filter(t => t &&
      !/승인|취소|출금|입금|일시불|할부|개월|체크|카드|은행|님$|\*|^[\d,.\-()/\[\]]+$/.test(t) && !accountOf(t.replace(/[^\w가-힣]|\d/g, ''), null)).join(' ').trim();
    const income = /입금/.test(body), r = learned(memo, book);
    return { kind: income ? 'income' : 'expense', cancel: /취소/.test(body), amount: +am[1].replace(/,/g, ''), date: d.date,
      time: tm ? pad(tm[1]) + ':' + tm[2] : '', account, to: '', cat: income ? '' : (r && r.cat) || '생활',
      type: income ? '기타수입' : (r && r.type) || lookup(memo.replace(/\s/g, ''), dict(TYPES, book && book.types)) || '기타', memo };
  }

  // 앱이 읽은 결제 알림 {app, pkg, title, text, at}. 결제가 아니면 null
  function parseNotice(n, book) {
    const now = new Date(n.at), title = String(n.title || ''), text = String(n.text || ''), raw = title + '\n' + text;
    if (/광고|쿠폰|이벤트|최대|예정|청구|명세서|인증번호|실패|거절|부족|요청|카드\s*대금|카드값|결제대금/.test(raw)) return null;
    if (!/승인|결제|출금|입금|이체|송금|사용|취소|보냈|받았/.test(raw)) return null;
    const drop = s => s.replace(/\[Web발신\]/g, ' ').replace(/(누적|잔액|한도|적립|할인|포인트|캐시백)[^\d\n]*[\d,]+\s*(원|P|점)?/gi, ' ');
    const body = drop(text), am = body.match(/(\d[\d,]*)\s*원/) || body.match(/(?:출금|입금)\s*(\d[\d,]*)/) || drop(title).match(/(\d[\d,]*)\s*원/);
    const amount = am ? +am[1].replace(/,/g, '') : 0; if (!amount) return null;
    const d = takeDate(body.replace(am[0], ' ').replace(/(\d{1,2})[.-](\d{1,2})(?=\s+\d{1,2}:)/, '$1/$2'), now), tm = body.match(/(\d{1,2}):(\d{2})/);
    const al = []; for (const [k, xs] of Object.entries(BANKS)) for (const x of xs) al.push([k, x]); al.sort((a, b) => b[1].length - a[1].length);
    const first = s => { let p = 1e9, r = ''; for (const [k, x] of al) { const i = low(s).indexOf(low(x)); if (i >= 0 && i < p) { p = i; r = k; } } return r; };
    // 가게 이름(예: 현대백화점)을 카드사로 읽지 않도록 제목과 앱 이름을 먼저 봅니다.
    const account = first(title) || first(n.app || '') || first(body);
    const memo = d.rest.replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ').split(/\s+/).map(t => t.replace(/^[^\w가-힣(]+|[^\w가-힣)]+$/g, '').replace(/(에서|에게|님께|님이|님에게)$/, '')).filter(t => t &&
      !/승인|취소|결제|출금|입금|이체|송금|보냈|받았|일시불|할부|개월|체크|카드|은행|통장|계좌|완료|되었|됐|했어요|했습니다|사용|님$|\*|^원?[을를이가]?$|^[\d,.\-()/\[\]:]+$/.test(t) && !accountOf(t.replace(/[^\w가-힣]|\d/g, ''), null)).join(' ').trim().slice(0, 60);
    const cancel = /취소|환불/.test(raw), income = !cancel && /입금|받았/.test(raw), r = learned(memo, book);
    return { kind: income ? 'income' : 'expense', cancel, amount, date: d.date, time: tm ? pad(tm[1]) + ':' + tm[2] : pad(now.getHours()) + ':' + pad(now.getMinutes()),
      account, to: '', cat: income ? '' : (r && r.cat) || '생활', type: income ? '기타수입' : (r && r.type) || lookup(memo.replace(/\s/g, ''), dict(TYPES, book && book.types)) || '기타', memo, src: n.pkg || '' };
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
  const api = { interpret, nextDate, parseEntry, parseSms, parseNotice, accountOf, ymd, won, BANKS, CATS, TYPES, INC };
  if (typeof module !== 'undefined') module.exports = api; else root.Budget = api;
})(typeof self !== 'undefined' ? self : this);
