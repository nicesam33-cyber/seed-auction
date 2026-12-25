package kr.malgagyebu.app;

import java.util.regex.Pattern;

/** 결제처럼 보이는 알림만 고릅니다. 넉넉하게 고르고, 정확한 해석은 parser.js가 합니다. */
final class PayFilter {
    static final int MAX = 2000;
    private static final Pattern MONEY = Pattern.compile(
        "\\d\\s*원|[₩￦]\\s*\\d|(출금|입금|이체)\\s*[\\d,]{3,}|(KRW|USD|JPY|EUR|CNY|HKD|TWD|THB|VND|GBP|AUD|CAD|SGD|PHP|US\\$)\\s*\\d|\\d\\s*(\\(?(USD|JPY|EUR|CNY|US\\$)|달러|엔|유로|위안)");
    private static final Pattern VERB = Pattern.compile("승인|결제|출금|입금|이체|송금|사용|취소|환불|보냈|받았|납부|냈어요|일시불|누적");

    private PayFilter() {}

    static boolean looksLikePay(String title, String text) {
        String all = title + "\n" + text;
        return all.length() <= MAX && MONEY.matcher(all).find() && VERB.matcher(all).find();
    }
}
