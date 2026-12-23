package kr.malgagyebu.app;

import android.app.Notification;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.regex.Pattern;
import org.json.JSONException;
import org.json.JSONObject;

/** 결제처럼 보이는 알림만 골라 보관합니다. 나머지 알림은 저장하지 않고 버립니다. */
public class PayListener extends NotificationListenerService {
    private static final Pattern MONEY = Pattern.compile("\\d\\s*원|(출금|입금)\\s*[\\d,]{3,}");
    private static final Pattern VERB = Pattern.compile("승인|결제|출금|입금|이체|송금|사용|취소|보냈|받았");

    /** 꺼져 있는 동안 온 알림도, 아직 알림창에 남아 있으면 읽습니다. */
    @Override public void onListenerConnected() {
        try {
            StatusBarNotification[] all = getActiveNotifications();
            if (all != null) for (StatusBarNotification n : all) read(n);
        } catch (SecurityException ignored) { }
    }

    @Override public void onNotificationPosted(StatusBarNotification n) { read(n); }

    private void read(StatusBarNotification sbn) {
        if (sbn == null || sbn.getPackageName().equals(getPackageName())) return;
        Notification n = sbn.getNotification();
        if ((n.flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_ONGOING_EVENT)) != 0) return;
        Bundle x = n.extras;
        String title = str(x, Notification.EXTRA_TITLE);
        Parcelable[] msgs = x.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (msgs != null && msgs.length > 0) {
            // 문자 앱은 한 알림에 여러 통을 담습니다.
            for (Parcelable m : msgs) if (m instanceof Bundle) {
                long at = ((Bundle) m).getLong("time", sbn.getPostTime());
                keep(sbn.getPackageName(), title, str((Bundle) m, "text"), at);
            }
            return;
        }
        String big = str(x, Notification.EXTRA_BIG_TEXT), text = str(x, Notification.EXTRA_TEXT);
        keep(sbn.getPackageName(), title, big.length() >= text.length() ? big : text, sbn.getPostTime());
    }

    private void keep(String pkg, String title, String text, long at) {
        String all = title + "\n" + text;
        if (all.length() > 2000 || !MONEY.matcher(all).find() || !VERB.matcher(all).find()) return;
        String label = label(pkg);
        if (!Store.allowed(this, pkg, label)) return;
        try {
            // 같은 알림이 갱신되어 다시 와도 한 번만 남도록 내용과 분 단위 시각으로 id를 만듭니다.
            String id = Integer.toHexString((pkg + all).hashCode()) + "-" + at / 60000;
            Store.enqueue(this, new JSONObject().put("id", id).put("pkg", pkg).put("app", label).put("title", title).put("text", text).put("at", at));
        } catch (JSONException e) { return; }
        MainActivity.wake();
    }

    private String label(String pkg) {
        PackageManager pm = getPackageManager();
        try { return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString(); } catch (PackageManager.NameNotFoundException e) { return pkg; }
    }

    private static String str(Bundle b, String key) { CharSequence s = b.getCharSequence(key); return s == null ? "" : s.toString(); }
}
