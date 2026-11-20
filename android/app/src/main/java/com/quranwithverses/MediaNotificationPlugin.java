package com.quranwithverses;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MediaNotification")
public class MediaNotificationPlugin extends Plugin {
    private static final int NOTIFICATION_PERMISSION_REQUEST_CODE = 1002;
    private static MediaNotificationPlugin instance;
    private boolean hasRequestedNotificationPermission = false;

    @Override
    public void load() {
        super.load();
        instance = this;
    }

    public static void onActionTriggered(String action) {
        if (instance != null) {
            JSObject ret = new JSObject();
            ret.put("action", action);
            instance.notifyListeners("onNotificationAction", ret);
        }
    }

    private void ensureNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || hasRequestedNotificationPermission) {
            return;
        }
        Context context = getContext();
        Activity activity = getActivity();
        if (context == null || activity == null) {
            return;
        }
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
            != PackageManager.PERMISSION_GRANTED) {
            hasRequestedNotificationPermission = true;
            ActivityCompat.requestPermissions(
                activity,
                new String[] { Manifest.permission.POST_NOTIFICATIONS },
                NOTIFICATION_PERMISSION_REQUEST_CODE
            );
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context context = getContext();
        String title = call.getString("title", "Quran Recitation");
        String artist = call.getString("artist", "Continuous Stream");
        boolean isPlaying = call.getBoolean("isPlaying", true);

        ensureNotificationPermission();

        Intent serviceIntent = new Intent(context, MediaNotificationService.class);
        serviceIntent.setAction(MediaNotificationService.ACTION_START);
        serviceIntent.putExtra(MediaNotificationService.EXTRA_TITLE, title);
        serviceIntent.putExtra(MediaNotificationService.EXTRA_ARTIST, artist);
        serviceIntent.putExtra(MediaNotificationService.EXTRA_IS_PLAYING, isPlaying);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
        } catch (IllegalStateException e) {
            e.printStackTrace();
        }

        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        Context context = getContext();
        String title = call.getString("title", "Quran Recitation");
        String artist = call.getString("artist", "Continuous Stream");
        boolean isPlaying = call.getBoolean("isPlaying", true);

        Intent serviceIntent = new Intent(context, MediaNotificationService.class);
        serviceIntent.setAction(MediaNotificationService.ACTION_UPDATE);
        serviceIntent.putExtra(MediaNotificationService.EXTRA_TITLE, title);
        serviceIntent.putExtra(MediaNotificationService.EXTRA_ARTIST, artist);
        serviceIntent.putExtra(MediaNotificationService.EXTRA_IS_PLAYING, isPlaying);

        try {
            context.startService(serviceIntent);
        } catch (IllegalStateException e) {
            e.printStackTrace();
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context context = getContext();
        Intent serviceIntent = new Intent(context, MediaNotificationService.class);
        serviceIntent.setAction(MediaNotificationService.ACTION_STOP);
        try {
            context.startService(serviceIntent);
        } catch (IllegalStateException e) {
            e.printStackTrace();
        }
        call.resolve();
    }
}
