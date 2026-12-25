package kr.malgagyebu.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** 앱 전용 폴더에 가계부 내용과 아직 기록하지 않은 알림을 보관합니다. */
final class Store {
    private static final Object LOCK = new Object();
    private static final int MAX_QUEUE = 2000, MAX_SEEN = 3000;

    private Store() {}

    private static AtomicFile file(Context c, String name) { return new AtomicFile(new File(c.getFilesDir(), name)); }

    static String read(Context c, String name) {
        synchronized (LOCK) {
            try { return new String(file(c, name).readFully(), StandardCharsets.UTF_8); } catch (IOException e) { return ""; }
        }
    }

    static boolean write(Context c, String name, String text) {
        synchronized (LOCK) {
            AtomicFile f = file(c, name);
            FileOutputStream out = null;
            try {
                out = f.startWrite();
                out.write(text.getBytes(StandardCharsets.UTF_8));
                f.finishWrite(out);
                return true;
            } catch (IOException e) {
                if (out != null) f.failWrite(out);
                return false;
            }
        }
    }

    private static JSONArray queue(Context c) {
        try { return new JSONArray(read(c, "queue.json")); } catch (JSONException e) { return new JSONArray(); }
    }

    static String pending(Context c) { synchronized (LOCK) { return queue(c).toString(); } }

    /**
     * 한 번 받은 알림은 다시 넣지 않습니다. 휴대폰을 껐다 켜면 알림창에 남은 알림을 다시 읽는데,
     * 이미 기록한 결제가 또 들어가거나 취소가 두 번 처리되면 안 되기 때문입니다.
     */
    static void enqueue(Context c, JSONObject item) {
        synchronized (LOCK) {
            String id = item.optString("id");
            JSONArray seen, q = queue(c);
            try { seen = new JSONArray(read(c, "seen.json")); } catch (JSONException e) { seen = new JSONArray(); }
            for (int i = 0; i < seen.length(); i++) if (seen.optString(i).equals(id)) return;
            for (int i = 0; i < q.length(); i++) if (q.optJSONObject(i).optString("id").equals(id)) return;
            while (q.length() >= MAX_QUEUE) q.remove(0);
            q.put(item);
            // 목록에 넣는 데 성공한 뒤에만 받은 것으로 적습니다.
            if (!write(c, "queue.json", q.toString())) return;
            while (seen.length() >= MAX_SEEN) seen.remove(0);
            seen.put(id);
            write(c, "seen.json", seen.toString());
        }
    }

    static void ack(Context c, String idsJson) {
        synchronized (LOCK) {
            Set<String> ids = new HashSet<>();
            try { JSONArray a = new JSONArray(idsJson); for (int i = 0; i < a.length(); i++) ids.add(a.getString(i)); } catch (JSONException e) { return; }
            JSONArray q = queue(c), left = new JSONArray();
            for (int i = 0; i < q.length(); i++) if (!ids.contains(q.optJSONObject(i).optString("id"))) left.put(q.opt(i));
            write(c, "queue.json", left.toString());
        }
    }

    // 알림을 읽을 앱 목록. 카카오톡은 대화가 섞이므로 처음에는 꺼 둡니다.
    private static SharedPreferences apps(Context c) { return c.getSharedPreferences("apps", Context.MODE_PRIVATE); }

    static boolean allowed(Context c, String pkg, String label) {
        SharedPreferences p = apps(c);
        boolean on = p.getBoolean("on:" + pkg, !pkg.equals("com.kakao.talk"));
        if (!p.contains("on:" + pkg)) p.edit().putBoolean("on:" + pkg, on).putString("name:" + pkg, label).apply();
        return on;
    }

    static void setAllowed(Context c, String pkg, boolean on) { apps(c).edit().putBoolean("on:" + pkg, on).apply(); }

    static String sources(Context c) {
        JSONArray out = new JSONArray();
        SharedPreferences p = apps(c);
        for (String k : p.getAll().keySet()) if (k.startsWith("on:")) {
            String pkg = k.substring(3);
            try { out.put(new JSONObject().put("pkg", pkg).put("name", p.getString("name:" + pkg, pkg)).put("on", p.getBoolean(k, true))); } catch (JSONException ignored) { }
        }
        return out.toString();
    }
}
