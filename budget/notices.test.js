// notices.json에 모은 알림 형식을 하나씩 읽어 봅니다. 출처는 NOTICES.md를 보세요.
const test = require('node:test'), A = require('node:assert/strict'), B = require('./parser.js'), LIST = require('./notices.json');
const book = { me: '홍길동', accounts: [], tx: [] };
for (const n of LIST) test(`[${n.src}] ${n.id}`, () => {
  const got = B.parseNotice({ ...n, at: +new Date(n.at) }, book);
  if (!n.want) return A.equal(got, null, JSON.stringify(got));
  A.ok(got, '읽지 못함');
  if (n.want.amount) A.equal(got.cancel, !!n.want.cancel, 'cancel ' + JSON.stringify(got));
  for (const [k, v] of Object.entries(n.want)) if (v !== null) A.equal(got[k], v, k + ' ' + JSON.stringify(got));
});

// 여러 알림이 이어서 올 때 장부가 맞는지 봅니다.
const at = t => +new Date('2026-12-23T' + t), CARD = 'com.samsung.android.messaging';
const sms = (t, title, text) => ({ pkg: CARD, app: '메시지', title, text: '[Web발신]\n' + text, at: at(t) });
const kakao = (t, title, text) => ({ pkg: 'com.kakaobank.channel', app: '카카오뱅크', title, text, at: at(t) });
const toss = (t, title, text) => ({ pkg: 'viva.republica.toss', app: '토스', title, text, at: at(t) });
const wallet = (t, won, shop) => ({ pkg: 'com.samsung.android.spay', app: '삼성월렛', title: `₩${won} 결제 완료`, text: shop, at: at(t) });
const shinhan = (t, what, won, shop, sum) => sms(t, '1544-7000', `신한(1234)${what} 홍*동 ${won}원 12/23 ${t} ${shop} 누적${sum}원`);
function run(list, start) {
  const b = { accounts: [], tx: [], rules: {}, me: '', ...start }; let id = 0;
  const r = B.take(b, list.map(n => B.parseNotice(n, b)), e => { b.tx.push({ ...e, id: String(++id) }); return String(id); });
  return { b, r, sum: b.tx.map(x => [x.kind, x.amount, x.account, x.to, x.memo].join(' ').trim()) };
}
test('페이 앱과 카드 문자가 같은 결제를 알리면 한 건', () => {
  const { b, r } = run([wallet('19:30', '19,800', '과일가게'), shinhan('19:30', '승인', '19,800', '과일가게(본점)', '50,000')]);
  A.equal(b.tx.length, 1); A.equal(r.dup, 1); A.equal(b.tx[0].account, '신한');
});
test('같은 가게에서 같은 금액을 연달아 두 번 결제하면 두 건', () => {
  A.equal(run([shinhan('19:30', '승인', '4,500', '가나커피', '10,000'), shinhan('19:30', '승인', '4,500', '가나커피', '14,500')]).b.tx.length, 2);
  // 페이 앱 알림까지 네 개가 와도 두 건입니다.
  A.equal(run([wallet('19:30', '4,500', '가나커피'), shinhan('19:30', '승인', '4,500', '가나커피', '10,000'), wallet('19:32', '4,500', '가나커피'), shinhan('19:32', '승인', '4,500', '가나커피', '14,500')]).b.tx.length, 2);
});
test('다른 카드의 같은 금액은 두 건', () => {
  A.equal(run([shinhan('19:30', '승인', '4,500', '가나커피', '10,000'), sms('19:31', '1588-8700', '삼성1234승인 홍*동\n4,500원 일시불\n12/23 19:31\n가나커피\n누적9,000원')]).b.tx.length, 2);
});
test('취소는 가게가 같은 결제를 지움', () => {
  const { sum, r } = run([shinhan('10:00', '승인', '9,000', '가나식당', '9,000'), shinhan('12:00', '승인', '9,000', '다라서점', '18,000'), shinhan('13:00', '승인취소', '9,000', '가나식당', '9,000')]);
  A.deepEqual(sum, ['expense 9000 신한  다라서점']); A.equal(r.can[0].memo, '가나식당');
});
test('취소를 두 앱이 알려도 한 건만 지움', () => {
  const buy = [shinhan('10:00', '승인', '9,000', '가나식당', '9,000'), shinhan('12:00', '승인', '9,000', '가나식당', '18,000')];
  const app = { pkg: 'com.shinhan.smartcaremgr', app: '신한 SOL페이', title: '신한카드 승인취소', text: '9,000원 가나식당 12/23 13:00', at: at('13:01') };
  const { b, r } = run([...buy, shinhan('13:00', '승인취소', '9,000', '가나식당', '9,000'), app]);
  A.equal(b.tx.length, 1); A.equal(r.dup, 1); A.equal(r.can.length, 1);
});
test('맞는 결제가 없으면 다른 내역을 지우지 않음', () => {
  const { b, r } = run([shinhan('10:00', '승인', '9,000', '가나식당', '9,000'), shinhan('13:00', '승인취소', '9,000', '다라서점', '0')]);
  A.equal(b.tx.length, 1); A.equal(r.miss.length, 1);
});
test('내 은행에서 내 은행으로 옮긴 돈은 이체 한 건', () => {
  const out = kakao('14:00', '출금 300,000원', '입출금통장(1111) → 홍길동\n잔액 1원'), inn = toss('14:00', '300,000원 입금', '홍길동 → 내 토스뱅크 통장');
  for (const me of ['', '홍길동']) for (const l of [[out, inn], [inn, out]]) {
    const { b } = run(l, { me }); A.equal(b.tx.length, 1, me); A.equal(b.tx[0].kind, 'transfer'); A.equal(b.tx[0].account, '카카오뱅크'); A.equal(b.tx[0].to, '토스뱅크');
  }
  // 같은 이체를 문자로 한 번 더 받아도 늘지 않습니다.
  A.equal(run([out, inn, sms('14:01', '1661-7654', '[토스뱅크] 12/23 14:00\n입금 300,000원\n홍길동')]).b.tx.length, 1);
});
test('이름을 적어 두면 우연히 금액이 같은 남의 돈은 묶지 않음', () => {
  const { sum } = run([kakao('14:00', '출금 50,000원', '입출금통장(1111) → 김가나\n잔액 1원'), toss('14:01', '50,000원 입금', '이다라 → 내 토스뱅크 통장')], { me: '홍길동' });
  A.deepEqual(sum, ['expense 50000 카카오뱅크  김가나', 'income 50000 토스뱅크  이다라']);
});
test('카드 결제와 은행 입금은 금액이 같아도 묶지 않음', () => {
  A.equal(run([shinhan('14:00', '승인', '50,000', '가나식당', '50,000'), toss('14:01', '50,000원 입금', '이다라 → 내 토스뱅크 통장')]).b.tx.length, 2);
});
test('붙여 넣은 문자가 이미 읽은 알림과 같으면 건너뜀', () => {
  const n = shinhan('19:30', '승인', '4,500', '가나커피', '10,000'), { b } = run([n]);
  const r = B.take(b, B.interpret(n.text, b, new Date(2026, 11, 24, 9)).items, () => A.fail('중복'));
  A.equal(r.dup, 1);
});
