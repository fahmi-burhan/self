package expo.modules.usagemonitor

import android.app.Notification
import android.content.ComponentName
import android.content.Context
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

/**
 * Perekam sampel notifikasi aplikasi keuangan (PRD §5.8), bahan parser Fase 2.
 *
 * PRIVASI (wajib, lihat CLAUDE.md):
 * - hanya paket di WHITELIST yang diproses; notifikasi aplikasi lain langsung diabaikan,
 *   tidak disimpan, dan tidak di-log
 * - isi notifikasi hanya masuk antrean lokal → tabel notif_sample di HP (kedaluwarsa 90 hari)
 * - MonitorLog hanya mencatat nama paket dan jam, tidak pernah isinya
 */
class NotifReader : NotificationListenerService() {
  companion object {
    val WHITELIST = mapOf(
      "co.id.bankbsi.superapp" to "BSI",
      "id.bni.wondr" to "wondr by BNI",
      "id.dana" to "DANA",
    )

    fun hasAccess(context: Context): Boolean {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: return false
      val me = ComponentName(context, NotifReader::class.java).flattenToString()
      return enabled.split(":").any { it == me }
    }
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val pkg = sbn.packageName ?: return
    if (pkg !in WHITELIST) return
    if (!getSharedPreferences("notif_reader", MODE_PRIVATE).getBoolean("enabled", true)) return
    val extras = sbn.notification?.extras ?: return
    // Notifikasi ringkasan grup tidak berisi transaksi.
    if ((sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
    val body = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString()
    if (title.isNullOrBlank() && body.isNullOrBlank()) return
    EventQueue.append(
      this,
      JSONObject().put("type", "notif").put("pkg", pkg).put("at", sbn.postTime).put("title", title ?: "").put("body", body ?: ""),
    )
    MonitorLog.append(this, "NOTIF sampel ${WHITELIST[pkg]}")
  }
}
