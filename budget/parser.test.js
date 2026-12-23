const test = require('node:test'), A = require('node:assert/strict'), B = require('./parser.js');
const now = new Date(2026, 11, 23, 12), one = (s, b) => { const r = B.interpret(s, b, now); A.equal(r.do, 'add', s); return r.items[0]; };
const has = (o, w) => { for (const k in w) A.equal(o[k], w[k], k + ' ' + JSON.stringify(o)); };
test('대표 문장', () => has(one('16500원 국민 데이트 식사'), { kind: 'expense', amount: 16500, account: '국민', cat: '데이트', type: '식사', memo: '', date: '2026-12-23' }));
test('어순과 조사', () => has(one('어제 신한카드로 여친이랑 커피 9,800원 썼어'), { amount: 9800, account: '신한', cat: '데이트', type: '카페', date: '2026-12-22' }));
test('금액 표기', () => { for (const [s, n] of [['1만6천5백원', 16500], ['1.5만원', 15000], ['3만', 30000], ['5천원', 5000], ['1만 6500원', 16500], ['4500', 4500], ['12만3400원', 123400], ['2천만원', 2e7], ['1,234,000원', 1234000]]) A.equal(one(s + ' 국민 식사').amount, n, s); });
test('날짜', () => { for (const [s, d] of [['12/20', '2026-12-20'], ['12월 3일', '2026-12-03'], ['3일 전', '2026-12-20'], ['30일', '2026-11-30'], ['5일에', '2026-12-05']]) has(one(s + ' 택시 12000원'), { date: d, amount: 12000, type: '교통' }); });
test('수입과 이체', () => {
  has(one('월급 300만원 국민'), { kind: 'income', amount: 3e6, type: '월급', account: '국민' });
  has(one('국민에서 신한으로 10만원 이체'), { kind: 'transfer', account: '국민', to: '신한', amount: 1e5 });
  has(one('엄마 용돈 10만원 보냄'), { kind: 'expense', cat: '가족' });
});
test('여러 건', () => { const r = B.interpret('국민 점심 9,000원, 신한 택시 1만2천원\n스벅 4500', null, now); A.deepEqual(r.items.map(x => x.amount), [9000, 12000, 4500]); });
test('금액이 없으면 묻기', () => A.equal(B.interpret('국민 데이트 식사', null, now).do, 'ask'));
test('사용자 항목과 학습', () => {
  has(one('비상금 고양이 사료 2만원', { accounts: [{ name: '비상금' }], cats: ['고양이'], types: [], rules: {} }), { account: '비상금', cat: '고양이' });
  has(one('김밥나라 7000원', { accounts: [], rules: { '김밥나라': { cat: '회사', type: '식사' } } }), { cat: '회사', type: '식사' });
});
test('카드 문자', () => {
  has(B.interpret('[Web발신]\nKB국민카드1234승인\n홍*동님\n16,500원 일시불\n12/20 19:30\n스타벅스강남점\n누적1,234,567원', null, now).items[0], { amount: 16500, account: '국민', date: '2026-12-20', time: '19:30', type: '카페', memo: '스타벅스강남점', cancel: false });
  has(B.interpret('[Web발신]\n신한카드(1234)승인취소 홍*동 8,000원 12/21 10:00 다이소', null, now).items[0], { cancel: true, account: '신한', amount: 8000 });
  A.equal(B.interpret('국민 5만원 입금', null, now).do, 'add');
});
test('결제 알림', () => {
  const at = +new Date(2026, 11, 23, 19, 31), N = (app, title, text) => B.parseNotice({ app, pkg: 'p', title, text, at }, null);
  has(N('KB Pay', 'KB국민카드 승인', '16,500원 일시불 승인\n현대백화점 12/23 19:30\n누적 1,234,567원'), { amount: 16500, account: '국민', memo: '현대백화점', time: '19:30', kind: 'expense' });
  has(N('토스', '스타벅스에서 5,600원 결제', '토스뱅크 체크카드 · 잔액 120,000원'), { amount: 5600, account: '토스뱅크', date: '2026-12-23', time: '19:31' });
  has(N('카카오뱅크', '출금 12,000원', '김밥나라 | 잔액 88,000원'), { amount: 12000, account: '카카오뱅크', memo: '김밥나라', type: '식사' });
  has(N('신한 SOL뱅크', '입금 안내', '홍길동 50,000원 입금'), { kind: 'income', amount: 50000, account: '신한', memo: '홍길동' });
  has(N('메시지', '1588-1688', '[Web발신]\n신한카드 승인취소 홍*동 8,000원 12/21 10:00 다이소'), { cancel: true, account: '신한', amount: 8000, date: '2026-12-21' });
  for (const t of ['(광고) 5,000원 결제하면 쿠폰 증정', '이번 달 카드대금 350,000원 출금', '결제 예정 금액 17,000원', '잔액 부족으로 9,000원 결제 실패', '내일 만나자']) A.equal(N('x', '', t), null, t);
});
test('할부', () => {
  const r = B.interpret('노트북 100만원 3개월 할부 신한', null, new Date(2026, 11, 31)).items;
  A.deepEqual(r.map(x => [x.amount, x.date, x.part]), [[333334, '2026-12-31', '1/3'], [333333, '2027-01-31', '2/3'], [333333, '2027-02-28', '3/3']]);
  has(r[0], { account: '신한', memo: '노트북' });
});
test('반복', () => {
  const r = B.interpret('매달 25일 월세 50만원 국민', null, now); A.deepEqual(r.rule, { freq: 'month', day: 25, next: '2026-12-25' });
  has(r.item, { amount: 5e5, account: '국민', type: '주거·통신' });
  A.equal(B.interpret('매달 5일 넷플릭스 17000원', null, now).rule.next, '2027-01-05');
  A.equal(B.interpret('매주 금요일 커피 5천원', null, now).rule.next, '2026-12-25');
  A.equal(B.nextDate({ freq: 'month', day: 31 }, '2027-01-31'), '2027-02-28'); A.equal(B.nextDate({ freq: 'month', day: 31 }, '2027-02-28'), '2027-03-31');
});
test('질문·수정·삭제', () => {
  const q = B.interpret('이번 달 데이트 얼마 썼어?', null, now); has(q, { do: 'query', from: '2026-12-01', to: '2026-12-31' }); A.equal(q.filter.cat, '데이트');
  A.deepEqual(B.interpret('방금 거 신한으로 바꿔줘', null, now), { do: 'edit', patch: { account: '신한' } });
  A.equal(B.interpret('방금 거 삭제', null, now).do, 'undo');
});
