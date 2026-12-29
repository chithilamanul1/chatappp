package com.seranex.chat;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

public class NotificationPollService extends Service {

    private static final String POLL_URL = "https://chat.seranex.lk/api/notifications/poll?userId=i";
    private static final long POLL_INTERVAL_MS = 25000; // 25 seconds

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private boolean isRunning = false;

    private final Runnable pollRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isRunning) return;
            executor.execute(() -> pollServer());
            handler.postDelayed(this, POLL_INTERVAL_MS);
        }
    };

    public static void start(Context context) {
        try {
            Intent intent = new Intent(context, NotificationPollService.class);
            context.startService(intent);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationHelper.initChannel(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!isRunning) {
            isRunning = true;
            handler.post(pollRunnable);
        }
        return START_STICKY;
    }

    private void pollServer() {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(POLL_URL);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Accept", "application/json");

            int responseCode = conn.getResponseCode();
            if (responseCode == 200) {
                BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = in.readLine()) != null) {
                    sb.append(line);
                }
                in.close();

                JSONObject json = new JSONObject(sb.toString());
                boolean hasNew = json.optBoolean("hasNew", false);
                if (hasNew) {
                    JSONArray arr = json.optJSONArray("notifications");
                    if (arr != null && arr.length() > 0) {
                        for (int i = 0; i < arr.length(); i++) {
                            JSONObject notif = arr.getJSONObject(i);
                            String title = notif.optString("title", "Calculator");
                            String body = notif.optString("body", "New books are updated, go see on the calculator");
                            handler.post(() -> NotificationHelper.showNotification(this, title, body));
                        }
                    } else {
                        handler.post(() -> NotificationHelper.showNotification(
                            this,
                            "Calculator",
                            "New books are updated, go see on the calculator"
                        ));
                    }
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        handler.removeCallbacks(pollRunnable);
        executor.shutdownNow();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
