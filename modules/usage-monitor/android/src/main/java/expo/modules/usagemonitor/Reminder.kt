package expo.modules.usagemonitor

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * Pengingat puasa sunnah di malam sebelumnya (PRD §5.3).
 * Daftar dikirim dari aplikasi (Senin, Kamis, Ayyamul Bidh menurut kalender Hijriah + koreksi).
 * "Besok Senin · puasa sunnah?" → [Niat puasa] [Tidak]
 */
internal object Reminder {
  private const val CH = "fasting"
  private const val NOTIF_ID = 4301
  const val ACTION_DUE = "expo.modules.usagemonitor.FAST_DUE"
  const val ACTION_ANSWER = "expo.modules.usagemonitor.FAST_ANSWER"
  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  private fun prefs(context: Context) = context.getSharedPreferences("reminder", Context.MODE_PRIVATE)

  fun setList(context: Context, json: String, enabled: Boolean) {
    prefs(context).edit().putString("list", json).putBoolean("enabled", enabled).apply()
    if (enabled) scheduleNext(context)
    else context.getSystemService(AlarmManager::class.java).cancel(duePi(context, JSONObject()))
  }

  private fun duePi(context: Context, item: JSONObject): PendingIntent {
    val i = Intent(context, ReminderReceiver::class.java)
      .setAction(ACTION_DUE)
      .putExtra("day", item.optString("day"))
      .putExtra("reason", item.optString("reason"))
    return PendingIntent.getBroadcast(context, 102, i, FLAGS)
  }

  fun scheduleNext(context: Context) {
    val p = prefs(context)
    if (!p.getBoolean("enabled", false)) return
    val arr = try { JSONArray(p.getString("list", "[]")) } catch (e: Exception) { JSONArray() }
    val now = System.currentTimeMillis()
    val next = (0 until arr.length()).map { arr.getJSONObject(it) }.firstOrNull { it.getLong("at") > now + 1000 } ?: return
    val am = context.getSystemService(AlarmManager::class.java)
    val pi = duePi(context, next)
    if (PrayerAlarm.canExact(context)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getLong("at"), pi)
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getLong("at"), pi)
  }

  @Suppress("DEPRECATION")
  fun show(context: Context, day: String, reason: String) {
    if (Build.VERSION.SDK_INT >= 26) {
      context.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CH, "Pengingat puasa sunnah", NotificationManager.IMPORTANCE_DEFAULT))
    }
    fun answer(code: Int, choice: String): PendingIntent {
      val i = Intent(context, ReminderReceiver::class.java).setAction(ACTION_ANSWER).putExtra("day", day).putExtra("choice", choice)
      return PendingIntent.getBroadcast(context, code, i, FLAGS)
    }
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CH) else Notification.Builder(context)
    val n = builder
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("Besok $reason")
      .setContentText("Berniat puasa sunnah?")
      .setAutoCancel(true)
      .addAction(Notification.Action.Builder(null, "Niat puasa", answer(103, "niat")).build())
      .addAction(Notification.Action.Builder(null, "Tidak", answer(104, "tidak")).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(NOTIF_ID, n)
  }

  fun cancel(context: Context) {
    context.getSystemService(NotificationManager::class.java).cancel(NOTIF_ID)
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val day = intent.getStringExtra("day") ?: return
    when (intent.action) {
      Reminder.ACTION_DUE -> {
        Reminder.show(context, day, intent.getStringExtra("reason") ?: "")
        Reminder.scheduleNext(context)
      }
      Reminder.ACTION_ANSWER -> {
        val choice = intent.getStringExtra("choice") ?: "tidak"
        EventQueue.append(context, JSONObject().put("type", "fast").put("day", day).put("choice", choice))
        MonitorLog.append(context, "FAST $choice $day")
        Reminder.cancel(context)
      }
    }
  }
}
