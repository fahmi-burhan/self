package expo.modules.usagemonitor

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Pengingat jurnal (setelah Isya) dan muhasabah pekanan (Ahad setelah Isya), PRD §5.6–5.7.
 * Isi notifikasi umum saja; isi jurnal tidak pernah ditampilkan.
 * Tombol: [Buka] ke layar terkait · [Tunda 1 jam] · [Lewati]
 */
internal object DailyReminder {
  private const val CH = "daily"
  const val ACTION_DUE = "expo.modules.usagemonitor.DAILY_DUE"
  const val ACTION_SNOOZE = "expo.modules.usagemonitor.DAILY_SNOOZE"
  const val ACTION_SKIP = "expo.modules.usagemonitor.DAILY_SKIP"
  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  private fun prefs(context: Context) = context.getSharedPreferences("daily_reminder", Context.MODE_PRIVATE)

  private fun notifId(kind: String) = when (kind) {
    "muhasabah" -> 4402
    "backup" -> 4403
    else -> 4401
  }

  fun setList(context: Context, json: String) {
    prefs(context).edit().putString("list", json).apply()
    scheduleNext(context)
  }

  private fun duePi(context: Context, item: JSONObject, code: Int): PendingIntent {
    val i = Intent(context, DailyReminderReceiver::class.java)
      .setAction(ACTION_DUE)
      .putExtra("kind", item.optString("kind"))
      .putExtra("title", item.optString("title"))
      .putExtra("text", item.optString("text"))
      .putExtra("route", item.optString("route"))
    return PendingIntent.getBroadcast(context, code, i, FLAGS)
  }

  private fun setAlarm(context: Context, at: Long, pi: PendingIntent) {
    val am = context.getSystemService(AlarmManager::class.java)
    if (PrayerAlarm.canExact(context)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
  }

  fun scheduleNext(context: Context) {
    val arr = try { JSONArray(prefs(context).getString("list", "[]")) } catch (e: Exception) { JSONArray() }
    val now = System.currentTimeMillis()
    val next = (0 until arr.length()).map { arr.getJSONObject(it) }.firstOrNull { it.getLong("at") > now + 1000 }
    val am = context.getSystemService(AlarmManager::class.java)
    if (next == null) {
      am.cancel(duePi(context, JSONObject(), 105))
      return
    }
    setAlarm(context, next.getLong("at"), duePi(context, next, 105))
  }

  fun snooze(context: Context, src: Intent) {
    val item = JSONObject()
      .put("kind", src.getStringExtra("kind"))
      .put("title", src.getStringExtra("title"))
      .put("text", src.getStringExtra("text"))
      .put("route", src.getStringExtra("route"))
    val code = when (src.getStringExtra("kind")) {
      "muhasabah" -> 107
      "backup" -> 108
      else -> 106
    }
    setAlarm(context, System.currentTimeMillis() + 60 * 60_000L, duePi(context, item, code))
  }

  @Suppress("DEPRECATION")
  fun show(context: Context, src: Intent) {
    val kind = src.getStringExtra("kind") ?: "jurnal"
    if (Build.VERSION.SDK_INT >= 26) {
      context.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CH, "Jurnal dan muhasabah", NotificationManager.IMPORTANCE_DEFAULT))
    }
    val base = when (kind) {
      "muhasabah" -> 130
      "backup" -> 140
      else -> 120
    }
    // Buka langsung ke layar terkait lewat deep link (scheme "self"), cadangan: buka aplikasi.
    val route = src.getStringExtra("route") ?: ""
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("self://$route")).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val openPi = PendingIntent.getActivity(context, base, open, FLAGS)
    fun action(act: String, code: Int): PendingIntent {
      val i = Intent(context, DailyReminderReceiver::class.java)
        .setAction(act)
        .putExtra("kind", kind)
        .putExtra("title", src.getStringExtra("title"))
        .putExtra("text", src.getStringExtra("text"))
        .putExtra("route", route)
      return PendingIntent.getBroadcast(context, code, i, FLAGS)
    }
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CH) else Notification.Builder(context)
    val n = builder
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle(src.getStringExtra("title"))
      .setContentText(src.getStringExtra("text"))
      .setAutoCancel(true)
      .setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(openPi)
      .addAction(Notification.Action.Builder(null, if (kind == "jurnal") "Tulis jurnal" else "Buka", openPi).build())
      .addAction(Notification.Action.Builder(null, "Tunda 1 jam", action(ACTION_SNOOZE, base + 1)).build())
      .addAction(Notification.Action.Builder(null, "Lewati", action(ACTION_SKIP, base + 2)).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(notifId(kind), n)
  }

  fun cancel(context: Context, kind: String) {
    context.getSystemService(NotificationManager::class.java).cancel(notifId(kind))
  }
}

class DailyReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val kind = intent.getStringExtra("kind") ?: "jurnal"
    when (intent.action) {
      DailyReminder.ACTION_DUE -> {
        DailyReminder.show(context, intent)
        DailyReminder.scheduleNext(context)
      }
      DailyReminder.ACTION_SNOOZE -> {
        DailyReminder.snooze(context, intent)
        DailyReminder.cancel(context, kind)
      }
      DailyReminder.ACTION_SKIP -> DailyReminder.cancel(context, kind)
    }
  }
}
