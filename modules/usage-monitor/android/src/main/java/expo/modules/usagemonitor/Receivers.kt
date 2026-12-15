package expo.modules.usagemonitor

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Menyalakan ulang pemantau setelah HP restart atau aplikasi diperbarui. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    // Alarm hilang saat HP mati; jadwalkan ulang shalat berikutnya.
    PrayerAlarm.scheduleNext(context)
    Reminder.scheduleNext(context)
    DailyReminder.scheduleNext(context)
    News.scheduleNext(context)
    if (!Prefs(context).enabled) return
    MonitorLog.append(context, "BOOT ${intent.action?.substringAfterLast('.')}")
    try {
      MonitorService.start(context, "boot")
    } catch (e: Exception) {
      MonitorLog.append(context, "ERROR boot-start ${e.javaClass.simpleName}")
    }
  }
}

/**
 * Menangani tombol notifikasi niat/teguran langsung di Kotlin, juga saat aplikasi tertutup.
 * - Sesi masih berjalan → niat disimpan di Prefs dan ikut tercatat saat sesi selesai.
 * - Sesi sudah selesai → kejadian "intent" masuk antrean dan diterapkan aplikasi ke sesi itu.
 */
class ActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Notifs.ACTION_INTENT -> {
        val value = intent.getStringExtra(Notifs.EXTRA_INTENT) ?: return
        val pkg = intent.getStringExtra(Notifs.EXTRA_PKG) ?: return
        val start = intent.getLongExtra(Notifs.EXTRA_START, 0L)
        val label = intent.getStringExtra(Notifs.EXTRA_LABEL) ?: pkg
        val prefs = Prefs(context)
        if (prefs.current == pkg && prefs.since == start) {
          prefs.intent = value
          // Dijawab terlambat (setelah pertanyaan diulang): teguran pertama di kelipatan batas berikutnya.
          val rule = prefs.rules[pkg]
          val limitMs = (rule?.limitSec ?: 0) * 1000L
          val offset = if (rule?.mode == "niat") 1 else 0
          val passed = if (limitMs > 0) ((System.currentTimeMillis() - start) / limitMs).toInt() else 0
          prefs.alerted = maxOf(0, passed - offset)
          MonitorLog.append(context, "ACTION niat $value ($label, sesi berjalan)")
        } else {
          EventQueue.append(context, JSONObject().put("type", "intent").put("pkg", pkg).put("start", start).put("intent", value))
          MonitorLog.append(context, "ACTION niat $value ($label, sesi selesai)")
        }
        Notifs.cancel(context, Notifs.ASK_ID)
        Notifs.cancel(context, Notifs.ALERT_ID)
      }
      Notifs.ACTION_SNOOZE -> {
        MonitorLog.append(context, "ACTION 5 menit lagi")
        Notifs.cancel(context, Notifs.ALERT_ID)
      }
    }
  }
}
