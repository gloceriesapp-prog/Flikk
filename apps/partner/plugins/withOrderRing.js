// Android "ring until answered" for new orders (features/order-ring). A
// normal push plays one short ding and is easy to miss, so a new order arrives
// as a data-only push, the background task calls OrderRing.ring(), and this
// native code posts an insistent notification (FLAG_INSISTENT: the sound loops
// until the owner taps it, opens the shade, or it is cancelled) on an alarm
// channel, plus a full-screen intent that shows OrderRingActivity over the
// lock screen like an incoming call. android/ is prebuild output, so the code
// is written by this plugin (same pattern as apps/customer's withUpiAppsModule).
const { AndroidConfig, withAndroidManifest, withDangerousMod, withMainApplication } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');
const fs = require('fs');
const path = require('path');

const ringerKt = (pkg) => `package ${pkg}.orderring

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object OrderRinger {
  const val CHANNEL = "order_ring"
  const val TAG = "order_ring"
  const val EXTRA_TITLE = "orderRingTitle"
  const val EXTRA_BODY = "orderRingBody"

  private fun alarmSound() = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)

  // Alarm usage: a shop phone on silent still rings. Channel sound and
  // importance are fixed once created; only the owner can change them.
  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java)
    if (manager.getNotificationChannel(CHANNEL) != null) return
    val channel = NotificationChannel(CHANNEL, "New order ringing", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings until you open a new order."
      setSound(alarmSound(), AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build())
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 800, 400, 800, 400, 800)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    manager.createNotificationChannel(channel)
  }

  fun canUseFullScreen(context: Context): Boolean =
    Build.VERSION.SDK_INT < 34 || context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()

  fun launchIntent(context: Context): Intent? =
    context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

  private fun smallIcon(context: Context): Int {
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }

  fun ring(context: Context, orderId: String, title: String, body: String, timeoutMs: Long) {
    ensureChannel(context)
    val id = orderId.hashCode()
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val open = launchIntent(context)?.let { PendingIntent.getActivity(context, id, it, flags) }
    val builder = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(title)
      .setContentText(body)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setTimeoutAfter(timeoutMs)
      .setSound(alarmSound(), AudioManager.STREAM_ALARM)
      .setVibrate(longArrayOf(0, 800, 400, 800, 400, 800))
    if (open != null) builder.setContentIntent(open)
    if (canUseFullScreen(context)) {
      val screen = Intent(context, OrderRingActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
        .putExtra(EXTRA_TITLE, title).putExtra(EXTRA_BODY, body)
      builder.setFullScreenIntent(PendingIntent.getActivity(context, id + 1, screen, flags), true)
    }
    val notification = builder.build()
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    try {
      NotificationManagerCompat.from(context).notify(TAG, id, notification)
    } catch (_: SecurityException) {
      // Notification permission was turned off; NotificationsOffBanner says so.
    }
  }

  fun cancelAll(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.activeNotifications.filter { it.tag == TAG }.forEach { manager.cancel(TAG, it.id) }
  }
}
`;

const moduleKt = (pkg) => `package ${pkg}.orderring

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class OrderRingModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName() = "OrderRing"

  @ReactMethod
  fun ring(orderId: String, title: String, body: String, timeoutMs: Double, promise: Promise) {
    try {
      OrderRinger.ring(reactApplicationContext, orderId, title, body, timeoutMs.toLong())
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ORDER_RING_FAILED", error)
    }
  }

  @ReactMethod
  fun cancelAll(promise: Promise) {
    try {
      OrderRinger.cancelAll(reactApplicationContext)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ORDER_RING_FAILED", error)
    }
  }

  @ReactMethod
  fun canUseFullScreen(promise: Promise) {
    promise.resolve(OrderRinger.canUseFullScreen(reactApplicationContext))
  }

  // Android 14+ lets the owner allow "full screen notifications" per app.
  @ReactMethod
  fun openFullScreenSettings(promise: Promise) {
    try {
      val intent = if (Build.VERSION.SDK_INT >= 34) {
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + reactApplicationContext.packageName))
      } else {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, reactApplicationContext.packageName)
      }
      reactApplicationContext.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("ORDER_RING_SETTINGS_FAILED", error)
    }
  }
}
`;

const packageKt = (pkg) => `package ${pkg}.orderring

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class OrderRingPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(OrderRingModule(reactContext))
  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
`;

// Plain views, no XML or theme: shown over the lock screen while the
// notification keeps ringing. "Open order" stops the ring, asks to unlock and
// opens the app, where the new-order alert takes over.
const activityKt = (pkg) => `package ${pkg}.orderring

import android.app.Activity
import android.app.KeyguardManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

class OrderRingActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    val dp = resources.displayMetrics.density
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#1447E6"))
      setPadding((32 * dp).toInt(), 0, (32 * dp).toInt(), 0)
    }
    fun text(value: String?, size: Float, bold: Boolean, alpha: Float) = TextView(this).apply {
      text = value ?: ""
      textSize = size
      setTextColor(Color.WHITE)
      this.alpha = alpha
      gravity = Gravity.CENTER
      if (bold) typeface = Typeface.DEFAULT_BOLD
    }
    root.addView(text(intent.getStringExtra(OrderRinger.EXTRA_TITLE) ?: "New order received", 30f, true, 1f))
    root.addView(text(intent.getStringExtra(OrderRinger.EXTRA_BODY), 17f, false, 0.85f), LinearLayout.LayoutParams(-1, -2).apply { topMargin = (12 * dp).toInt() })
    val open = TextView(this).apply {
      text = "Open order"
      textSize = 20f
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.parseColor("#1447E6"))
      gravity = Gravity.CENTER
      background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = 40 * dp }
      setOnClickListener { openOrder() }
    }
    root.addView(open, LinearLayout.LayoutParams(-1, (64 * dp).toInt()).apply { topMargin = (48 * dp).toInt() })
    setContentView(root)
  }

  private fun openOrder() {
    OrderRinger.cancelAll(this)
    OrderRinger.launchIntent(this)?.let { startActivity(it) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      getSystemService(KeyguardManager::class.java).requestDismissKeyguard(this, null)
    }
    finish()
  }
}
`;

function withOrderRingSource(config) {
  return withDangerousMod(config, ['android', (config) => {
    const pkg = config.android.package;
    const dir = path.join(config.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'), 'orderring');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'OrderRinger.kt'), ringerKt(pkg));
    fs.writeFileSync(path.join(dir, 'OrderRingModule.kt'), moduleKt(pkg));
    fs.writeFileSync(path.join(dir, 'OrderRingPackage.kt'), packageKt(pkg));
    fs.writeFileSync(path.join(dir, 'OrderRingActivity.kt'), activityKt(pkg));
    return config;
  }]);
}

function withOrderRingRegistration(config) {
  return withMainApplication(config, (config) => {
    config.modResults.contents = mergeContents({
      tag: 'order-ring-package',
      src: config.modResults.contents,
      newSrc: `          add(${config.android.package}.orderring.OrderRingPackage())`,
      anchor: /PackageList\(this\)\.packages\.apply \{/,
      offset: 1,
      comment: '//',
    }).contents;
    return config;
  });
}

// USE_FULL_SCREEN_INTENT is deliberately not declared: Play restricts it to
// calling/alarm apps behind a reviewed declaration. Without it Android shows
// the ring as a heads-up (still looping, still on the lock screen). Add the
// permission here, plus the Play declaration, to get the full-screen page.
function withOrderRingManifest(config) {
  return withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    const name = '.orderring.OrderRingActivity';
    app.activity = (app.activity ?? []).filter((activity) => activity.$['android:name'] !== name);
    app.activity.push({ $: {
      'android:name': name,
      'android:exported': 'false',
      'android:showWhenLocked': 'true',
      'android:turnScreenOn': 'true',
      'android:excludeFromRecents': 'true',
      'android:launchMode': 'singleInstance',
      'android:taskAffinity': '',
      'android:theme': '@android:style/Theme.DeviceDefault.NoActionBar',
    } });
    return config;
  });
}

module.exports = function withOrderRing(config) {
  config = withOrderRingSource(config);
  config = withOrderRingRegistration(config);
  return withOrderRingManifest(config);
};
