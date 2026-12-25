# 결제 알림 형식과 출처

`notices.json`에는 시험에 쓰는 알림 90가지가 있습니다. 카드사나 은행이 알림 문구를 공식 문서로 공개한 것은 찾지 못했습니다.
그래서 공개된 다른 프로그램의 시험 자료를 참고했고, 얼마나 믿을 수 있는지 `src`에 세 단계로 적었습니다.
이름, 카드번호, 가게 이름은 모두 가짜로 바꾸고 금액과 날짜도 일부 바꿨습니다. 문구의 모양만 원래와 같습니다.
2026년 12월 25일에 확인했습니다. 카드사는 예고 없이 문구를 바꿀 수 있습니다.

## `real`: 만든 사람이 실제로 받은 문구라고 밝힌 형식 (34가지)

| 출처 | 알림 |
|---|---|
| [kakao/credit-card-sms-parser](https://github.com/kakao/credit-card-sms-parser) | `hyundai-no-time`, `nhbc-dots`, `hana-slash`, `keb-hana`, `keb-hana-lotte-shop`, `kb-no-verb`, `kb-check-out`, `kb-check-out-balance`, `kb-cancel-other-name`, `kb-check-use`, `samsung-family`, `samsung-corp-no-verb`, `citi-bc`, `shinhan-old` |
| [boeing00/dulssencard](https://github.com/boeing00/dulssencard) | `woori-alimtalk`, `samsung-alimtalk` |
| [nonasking/crow](https://github.com/nonasking/crow) | `shinhan-lump`, `shinhan-install`, `shinhan-voucher`, `shinhan-short` |
| [wooooooooooook/ha-card-benefit](https://github.com/wooooooooooook/ha-card-benefit) | `shinhan-labeled`, `shinhan-usd` |
| [lshdainty/groo-damda-back](https://github.com/lshdainty/groo-damda-back) | `kbank-check`, `hyundai-app` |
| [bab-works/bab-zip](https://github.com/bab-works/bab-zip) | `hyundai-m`, `hyundai-autopay`, `lotte-merchant-first`, `lotte-jpy`, `kb-approve`, `kb-install`, `kb-cancel`, `lotte-cancel`, `hyundai-cancel`, `year-rollover` |

- `kakao` 자료는 원래 저장소를 직접 보지 않고 dulssencard의 `RealCorpusTest.kt`에 옮겨진 것을 보았습니다. 오래된 형식이 섞여 있을 수 있습니다.
- crow는 "실제 수신된 SMS 샘플", ha-card-benefit은 "Real messages provided by the card owner", groo-damda-back은 "실측(2026-08)", bab-zip은 "문자 모양은 실제와 같고"라고 적어 두었습니다.

## `open`: 공개된 시험 자료지만 익명 처리한 것인지 지어낸 것인지 구분되지 않는 형식 (43가지)

| 출처 | 알림 |
|---|---|
| [redchupa/kr_ledger_kit](https://github.com/redchupa/kr_ledger_kit) | `hyundai-business`, `hyundai-naver-tax`, `lotte-corp`, `lotte-cancel-late`, `lotte-autopay`, `lotte-krw-abroad`, `hana-one-line`, `hana-app`, `hana-app-cancel`, `samsung-wallet`, `shinhan-bank-out`, `kb-bank-out`, `shinhan-sol-out`, `kakaobank-out`, `kakaobank-in`, `kakaobank-interest`, `kbank-out`, `toss-bill-sentence`, `kakaobank-own-in`, `toss-own-in`, `toss-own-auto`, `kbank-own-out`, `kakaobank-card-bill`, `toss-card-bill`, `toss-card-bill-sentence`, `safebox`, `bill-lotte`, `bill-hyundai`, `bill-kb`, `bill-hana`, `bill-paid-hyundai`, `bill-paid-lotte`, `bill-paid-kb`, `prepaid-hana`, `overpaid-lotte`, `toss-failed`, `toss-soon`, `person-sms`, `person-forward`, `friend-chat` |
| [leejinh0225/iphone-bank-alert-ledger](https://github.com/leejinh0225/iphone-bank-alert-ledger) | `kakaobank-check` |
| [boeing00/dulssencard](https://github.com/boeing00/dulssencard) | `kb-check-one-line` |
| [lshdainty/groo-damda-back](https://github.com/lshdainty/groo-damda-back) | `toss-pay` |

- iphone-bank-alert-ledger의 문구는 아이폰 알림입니다. 안드로이드에서는 다를 수 있습니다.

## `guess`: 출처 없이 추정한 형식 (13가지)

`woori-check`, `nh-card`, `nh-bank-out`, `woori-bank-in`, `ibk-bank-in`, `hana-bank-out`, `kakaopay`, `naverpay`, `shop-named-cancel`, `shop-named-today`, `discount-line`, `pay-request`, `card-company-ad`

**농협, 우리, 하나, 기업은행의 입출금 문자와 카카오페이, 네이버페이 알림은 추정입니다.** 실제 문구를 받으면 먼저 고쳐야 할 곳입니다.

## 형식을 더할 때

1. 이름, 카드번호, 계좌번호, 가게 이름을 가짜로 바꿉니다. 저장소에는 실제 내역을 올리지 않습니다.
2. `notices.json`에 알림과 기대하는 결과(`want`)를 적습니다. 기록하면 안 되는 알림은 `want`를 `null`로 둡니다.
3. `node --test`로 시험합니다.
