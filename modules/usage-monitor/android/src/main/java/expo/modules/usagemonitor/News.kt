package expo.modules.usagemonitor

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/**
 * Rekap berita pagi (M5b, PRD §5.13). Pukul 06.30 Kotlin mengambil rekap hari ini dari server pribadi,
 * menyimpannya ke antrean kejadian (diimpor aplikasi), lalu menampilkan notifikasi dengan berita teratas
 * dan tombol penilaian [Penting] [Biasa] [Tidak perlu]. Penilaian masuk antrean; aplikasi yang mengirimnya.
 * Bila server belum siap: coba lagi 3× tiap 20 menit, lalu notifikasi tanpa isi.
 * Alamat server dan token disimpan di HP (prefs "news"), tidak di repo.
 */
internal object News {
  private const val CH = Channels.NEWS
  const val ACTION_DUE = "expo.modules.usagemonitor.NEWS_DUE"
  const val ACTION_RATE = "expo.modules.usagemonitor.NEWS_RATE"
  private const val NOTIF_ID = 4500
  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  private const val HOUR = 6
  private const val MINUTE = 30
  private const val RETRIES = 3
  private const val RETRY_MS = 20 * 60_000L

  private fun prefs(context: Context) = context.getSharedPreferences("news", Context.MODE_PRIVATE)

  fun configure(context: Context, url: String, token: String, enabled: Boolean) {
    prefs(context).edit().putString("url", url.trimEnd('/')).putString("token", token).putBoolean("enabled", enabled).apply()
    if (enabled) scheduleNext(context) else cancelAlarm(context)
  }

  fun config(context: Context): Map<String, Any?> {
    val p = prefs(context)
    return mapOf("url" to (p.getString("url", "") ?: ""), "token" to (p.getString("token", "") ?: ""), "enabled" to p.getBoolean("enabled", false))
  }

  private fun duePi(context: Context, attempt: Int, code: Int = 160): PendingIntent =
    PendingIntent.getBroadcast(context, code, Intent(context, NewsReceiver::class.java).setAction(ACTION_DUE).putExtra("attempt", attempt), FLAGS)

  private fun setAlarm(context: Context, at: Long, pi: PendingIntent) {
    val am = context.getSystemService(AlarmManager::class.java)
    if (PrayerAlarm.canExact(context)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
  }

  private fun cancelAlarm(context: Context) {
    val am = context.getSystemService(AlarmManager::class.java)
    am.cancel(duePi(context, 0))
    am.cancel(duePi(context, 0, 161))
  }

  /** Alarm 06.30 berikutnya (waktu lokal HP). */
  fun scheduleNext(context: Context) {
    if (!prefs(context).getBoolean("enabled", false)) return
    val c = Calendar.getInstance()
    val now = c.timeInMillis
    c.set(Calendar.HOUR_OF_DAY, HOUR); c.set(Calendar.MINUTE, MINUTE); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0)
    if (c.timeInMillis <= now + 1000) c.add(Calendar.DAY_OF_MONTH, 1)
    setAlarm(context, c.timeInMillis, duePi(context, 0))
  }

  private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(System.currentTimeMillis())

  /** GET /digest/:day. null = belum ada / gagal. Dijalankan di thread latar. */
  fun fetch(context: Context, day: String): JSONObject? {
    val p = prefs(context)
    val base = p.getString("url", "") ?: ""
    val token = p.getString("token", "") ?: ""
    if (base.isEmpty() || token.isEmpty()) return null
    return try {
      val conn = URL("$base/digest/$day").openConnection() as HttpURLConnection
      conn.connectTimeout = 15_000
      conn.readTimeout = 20_000
      conn.setRequestProperty("Authorization", "Bearer $token")
      try {
        if (conn.responseCode != 200) {
          MonitorLog.append(context, "NEWS http ${conn.responseCode}")
          null
        } else JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
      } finally {
        conn.disconnect()
      }
    } catch (e: Exception) {
      MonitorLog.append(context, "NEWS gagal ${e.javaClass.simpleName}")
      null
    }
  }

  fun onDue(context: Context, attempt: Int) {
    val day = today()
    if (prefs(context).getString("shown", "") == day) return
    val digest = fetch(context, day)
    if (digest == null && attempt < RETRIES) {
      setAlarm(context, System.currentTimeMillis() + RETRY_MS, duePi(context, attempt + 1, 161))
      return
    }
    if (digest != null) EventQueue.append(context, JSONObject().put("type", "news").put("day", day).put("digest", digest))
    show(context, day, digest)
    prefs(context).edit().putString("shown", day).apply()
  }

  @Suppress("DEPRECATION")
  private fun show(context: Context, day: String, digest: JSONObject?) {
    Channels.ensureAll(context)
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("self://berita?day=$day&t=${System.currentTimeMillis()}"))
      .setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val openPi = PendingIntent.getActivity(context, 170, open, FLAGS)
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CH) else Notification.Builder(context)
    builder.setSmallIcon(android.R.drawable.ic_menu_info_details).setAutoCancel(true).setContentIntent(openPi)
    val items = digest?.optJSONArray("items")
    val top = if (items != null && items.length() > 0) items.getJSONObject(0) else null
    if (top == null) {
      builder.setContentTitle("Rekap berita pagi").setContentText("Belum bisa diambil. Ketuk untuk mencoba lagi.")
    } else {
      val n = items!!.length()
      builder.setContentTitle("Rekap berita · $n berita")
        .setContentText(top.optString("title"))
        .setStyle(Notification.BigTextStyle().bigText("${top.optString("title")}\n\n${top.optString("summary")}"))
      val id = top.optString("id")
      fun rate(choice: String, label: String, code: Int) = builder.addAction(
        Notification.Action.Builder(
          null, label,
          PendingIntent.getBroadcast(context, code, Intent(context, NewsReceiver::class.java).setAction(ACTION_RATE).putExtra("item", id).putExtra("choice", choice), FLAGS),
        ).build(),
      )
      rate("penting", "Penting", 171)
      rate("biasa", "Biasa", 172)
      rate("tidak", "Tidak perlu", 173)
    }
    context.getSystemService(NotificationManager::class.java).notify(NOTIF_ID, builder.build())
  }

  fun rate(context: Context, itemId: String, choice: String) {
    EventQueue.append(context, JSONObject().put("type", "news_fb").put("item", itemId).put("choice", choice).put("at", System.currentTimeMillis()))
    context.getSystemService(NotificationManager::class.java).cancel(NOTIF_ID)
  }

  fun cancelNotification(context: Context) {
    context.getSystemService(NotificationManager::class.java).cancel(NOTIF_ID)
  }
}

class NewsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      News.ACTION_DUE -> {
        val pending = goAsync()
        val attempt = intent.getIntExtra("attempt", 0)
        Thread {
          try {
            News.onDue(context, attempt)
            if (attempt == 0) News.scheduleNext(context)
          } finally {
            pending.finish()
          }
        }.start()
      }
      News.ACTION_RATE -> News.rate(context, intent.getStringExtra("item") ?: return, intent.getStringExtra("choice") ?: return)
    }
  }
}
