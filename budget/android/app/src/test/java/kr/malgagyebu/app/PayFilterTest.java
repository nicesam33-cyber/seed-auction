package kr.malgagyebu.app;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class PayFilterTest {
    /** 해석기가 읽을 수 있는 알림을 앱이 먼저 버리면 안 됩니다. */
    @Test public void keepsEveryNoticeTheParserReads() throws Exception {
        JSONArray all = new JSONArray(new String(Files.readAllBytes(Paths.get(System.getProperty("notices"))), StandardCharsets.UTF_8));
        assertTrue(all.length() > 50);
        for (int i = 0; i < all.length(); i++) {
            JSONObject n = all.getJSONObject(i);
            if (!n.isNull("want")) assertTrue(n.getString("id"), PayFilter.looksLikePay(n.getString("title"), n.getString("text")));
        }
    }

    @Test public void dropsOrdinaryMessages() {
        assertFalse(PayFilter.looksLikePay("친구", "내일 7시에 만나자"));
        assertFalse(PayFilter.looksLikePay("택배", "상품이 배송되었습니다. 운송장 123456789"));
        assertFalse(PayFilter.looksLikePay("뉴스", "계란값 5,000원 넘어"));
    }
}
