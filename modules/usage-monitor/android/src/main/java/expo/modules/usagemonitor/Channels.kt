package expo.modules.usagemonitor

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.os.Build
import android.provider.Settings

/**
 * Semua kanal notifikasi di satu tempat. Bunyi = bunyi notifikasi bawaan HP, getar menyala.
 * Bunyi dan getar per kanal dipilih pemilik sendiri di pengaturan Android (dibuka dari Aturan),
 * dari bunyi bawaan yang ada di HP.
 *
 * Android mengunci bunyi/getar kanal sejak dibuat, jadi kanal versi lama (tanpa getar) dihapus
 * dan diganti kanal "_v2".
 */
internal object Channels {
  const val STATUS = "monitor_status"
  const val ALERT = "alert_v2"
  const val PRAYER = "prayer_v2"
  const val DAILY = "daily_v2"
  const val SLEEP = "sleep_v2"
  const val FASTING = "fasting_v2"
  const val NEWS = "news"

  private val OLD = listOf("monitor_alert", "prayer", "daily", "sleep", "fasting")

  /** Kanal yang berbunyi, urut seperti di Aturan: id, nama, penting (muncul di atas layar). */
  private val SOUNDED = listOf(
    Triple(PRAYER, "Waktu shalat", true),
    Triple(ALERT, "Niat dan teguran", true),
    Triple(DAILY, "Jurnal, muhasabah, dan pengingat", false),
    Triple(SLEEP, "Konfirmasi tidur", false),
    Triple(FASTING, "Pengingat puasa sunnah", false),
    Triple(NEWS, "Rekap berita pagi", false),
  )

  fun ensureAll(context: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = context.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(NotificationChannel(STATUS, "Status pemantauan", NotificationManager.IMPORTANCE_LOW))
    for ((id, name, high) in SOUNDED) {
      val ch = NotificationChannel(id, name, if (high) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_DEFAULT)
      ch.enableVibration(true)
      nm.createNotificationChannel(ch)
    }
    for (old in OLD) if (nm.getNotificationChannel(old) != null) nm.deleteNotificationChannel(old)
  }

  /** Untuk Aturan: nama kanal, judul bunyi yang dipakai, dan getar. */
  fun list(context: Context): List<Map<String, Any?>> {
    ensureAll(context)
    if (Build.VERSION.SDK_INT < 26) return emptyList()
    val nm = context.getSystemService(NotificationManager::class.java)
    return SOUNDED.map { (id, name, _) ->
      val ch = nm.getNotificationChannel(id)
      val sound = ch?.sound
      val title = when {
        ch == null || ch.importance < NotificationManager.IMPORTANCE_DEFAULT -> "senyap"
        sound == null -> "tanpa bunyi"
        sound == Settings.System.DEFAULT_NOTIFICATION_URI -> "bunyi bawaan"
        else -> try { RingtoneManager.getRingtone(context, sound)?.getTitle(context) ?: "bunyi lain" } catch (e: Exception) { "bunyi lain" }
      }
      mapOf("id" to id, "name" to name, "sound" to title, "vibrate" to (ch?.shouldVibrate() == true), "enabled" to (ch != null && ch.importance != NotificationManager.IMPORTANCE_NONE))
    }
  }

  /** Buka pengaturan Android untuk satu kanal (pilih bunyi, getar). */
  fun openSettings(context: Context, id: String) {
    ensureAll(context)
    val i = if (Build.VERSION.SDK_INT >= 26) {
      Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
        .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        .putExtra(Settings.EXTRA_CHANNEL_ID, id)
    } else {
      Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:${context.packageName}"))
    }
    context.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
