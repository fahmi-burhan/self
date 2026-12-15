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
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Alarm dan notifikasi shalat (PRD §5.4). Jadwal dihitung di aplikasi (adhan, parameter Kemenag)
 * lalu dikirim ke sini lewat setPrayerSchedule. Satu alarm tepat waktu untuk waktu shalat berikutnya;
 * setiap alarm berbunyi, alarm berikutnya dijadwalkan.
 *
 * Alur notifikasi: "Dzuhur · 11.49 — Sudah shalat?" → [Sudah shalat] [Ingatkan 15 mnt]
 *   → "Dzuhur dicatat 12.01 — Di mana dan bagaimana?" → [Masjid · jamaah] [Jamaah] [Sendiri]
 * Setiap langkah menulis kejadian "prayer" ke antrean, jadi catatan tetap ada walau langkah kedua dilewati.
 */
internal object PrayerAlarm {
  private const val CH = Channels.PRAYER
  const val ACTION_DUE = "expo.modules.usagemonitor.PRAYER_DUE"
  const val ACTION_DONE = "expo.modules.usagemonitor.PRAYER_DONE"
  const val ACTION_PLACE = "expo.modules.usagemonitor.PRAYER_PLACE"
  const val ACTION_SNOOZE = "expo.modules.usagemonitor.PRAYER_SNOOZE"
  const val ACTION_NOT_MOSQUE = "expo.modules.usagemonitor.PRAYER_NOT_MOSQUE"
  /** Satu ketukan saat lokasi menunjukkan kamu di masjid: sudah shalat + masjid + jamaah (PRD §5.12). */
  const val ACTION_MOSQUE_QUICK = "expo.modules.usagemonitor.PRAYER_MOSQUE_QUICK"
  /** Saran masjid hanya dalam jendela ini setelah waktu shalat masuk. */
  private const val MOSQUE_WINDOW_MS = 90 * 60_000L
  /** Titik lokasi terakhir dianggap masih berlaku selama ini (filter jarak: diam = tidak ada titik baru). */
  private const val MOSQUE_FRESH_MS = 60 * 60_000L
  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  private val ORDER = listOf("subuh", "dzuhur", "ashar", "maghrib", "isya")

  private fun prefs(context: Context) = context.getSharedPreferences("prayer", Context.MODE_PRIVATE)

  fun setSchedule(context: Context, json: String, enabled: Boolean) {
    prefs(context).edit().putString("schedule", json).putBoolean("enabled", enabled).apply()
    if (enabled) scheduleNext(context) else cancelNext(context)
  }

  private fun idx(prayer: String) = ORDER.indexOf(prayer).coerceAtLeast(0)

  fun notifId(prayer: String) = 5000 + idx(prayer)

  fun canExact(context: Context): Boolean {
    val am = context.getSystemService(AlarmManager::class.java)
    return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
  }

  private fun dueIntent(context: Context, item: JSONObject, code: Int): PendingIntent {
    val i = Intent(context, PrayerReceiver::class.java)
      .setAction(ACTION_DUE)
      .putExtra("day", item.getString("day"))
      .putExtra("prayer", item.getString("prayer"))
      .putExtra("label", item.getString("label"))
      .putExtra("at", item.getLong("at"))
    return PendingIntent.getBroadcast(context, code, i, FLAGS)
  }

  private fun setAlarm(context: Context, at: Long, pi: PendingIntent) {
    val am = context.getSystemService(AlarmManager::class.java)
    if (canExact(context)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
  }

  /** Jadwalkan alarm untuk waktu shalat berikutnya setelah sekarang. */
  fun scheduleNext(context: Context) {
    val p = prefs(context)
    if (!p.getBoolean("enabled", false)) return
    val arr = try { JSONArray(p.getString("schedule", "[]")) } catch (e: Exception) { JSONArray() }
    val now = System.currentTimeMillis()
    val next = (0 until arr.length()).map { arr.getJSONObject(it) }.firstOrNull { it.getLong("at") > now + 1000 } ?: return
    setAlarm(context, next.getLong("at"), dueIntent(context, next, 100))
    MonitorLog.append(context, "PRAYER jadwal ${next.getString("label")} ${hm(next.getLong("at"))}")
  }

  private fun cancelNext(context: Context) {
    val pi = PendingIntent.getBroadcast(context, 100, Intent(context, PrayerReceiver::class.java).setAction(ACTION_DUE), FLAGS)
    context.getSystemService(AlarmManager::class.java).cancel(pi)
  }

  fun snooze(context: Context, extras: Intent) {
    val item = JSONObject()
      .put("day", extras.getStringExtra("day"))
      .put("prayer", extras.getStringExtra("prayer"))
      .put("label", extras.getStringExtra("label"))
      .put("at", extras.getLongExtra("at", 0L))
    val at = System.currentTimeMillis() + 15 * 60_000L
    setAlarm(context, at, dueIntent(context, item, 300 + idx(item.getString("prayer"))))
  }

  private fun ensureChannel(context: Context) = Channels.ensureAll(context)

  @Suppress("DEPRECATION")
  private fun builder(context: Context): Notification.Builder =
    if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CH) else Notification.Builder(context)

  private fun action(context: Context, act: String, code: Int, src: Intent, extra: (Intent) -> Unit = {}): PendingIntent {
    val i = Intent(context, PrayerReceiver::class.java)
      .setAction(act)
      .putExtra("day", src.getStringExtra("day"))
      .putExtra("prayer", src.getStringExtra("prayer"))
      .putExtra("label", src.getStringExtra("label"))
      .putExtra("at", src.getLongExtra("at", 0L))
    extra(i)
    return PendingIntent.getBroadcast(context, code, i, FLAGS)
  }

  /** Ketuk notifikasi = buka sheet shalat itu di Catatan (deep link, scheme "self") untuk diubah. */
  private fun openPi(context: Context, src: Intent): PendingIntent {
    val day = src.getStringExtra("day") ?: ""
    val prayer = src.getStringExtra("prayer") ?: ""
    val uri = Uri.parse("self://catatan?day=$day&prayer=$prayer&t=${System.currentTimeMillis()}")
    val open = Intent(Intent.ACTION_VIEW, uri).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(context, 400 + idx(prayer), open, FLAGS)
  }

  /**
   * Langkah 1: waktu shalat masuk. Dilewati bila shalat itu sudah dicatat (mis. dijamak taqdim).
   * Bila lokasi menunjukkan kamu di masjid yang ditandai, ada tombol satu ketukan "Masjid · jamaah".
   * Teks notifikasi hanya menyebut "di masjid", tanpa nama tempat (privasi, PRD §5.12).
   */
  @Suppress("DEPRECATION")
  fun showDue(context: Context, src: Intent, atMosque: Boolean = LocationTracker.recentlyAtMosque(context, MOSQUE_FRESH_MS)) {
    ensureChannel(context)
    val prayer = src.getStringExtra("prayer") ?: return
    val day = src.getStringExtra("day") ?: ""
    if (Logged.hasPrayer(context, day, prayer)) {
      MonitorLog.append(context, "PRAYER $prayer sudah dicatat, notifikasi dilewati")
      clearPending(context)
      return
    }
    savePending(context, src, atMosque)
    val label = src.getStringExtra("label") ?: prayer
    val base = 200 + idx(prayer) * 10
    val b = builder(context)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("$label · ${clock(src.getLongExtra("at", 0L))}")
      .setContentText(if (atMosque) "Sudah shalat? Kamu terdeteksi di masjid." else "Sudah shalat?")
      .setContentIntent(openPi(context, src))
      .setAutoCancel(true)
    if (atMosque) {
      b.addAction(Notification.Action.Builder(null, "Masjid · jamaah", action(context, ACTION_MOSQUE_QUICK, base + 7, src)).build())
    }
    val n = b
      .addAction(Notification.Action.Builder(null, "Sudah shalat", action(context, ACTION_DONE, base, src)).build())
      .addAction(Notification.Action.Builder(null, "Ingatkan 15 mnt", action(context, ACTION_SNOOZE, base + 1, src)).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(notifId(prayer), n)
  }

  private fun savePending(context: Context, src: Intent, atMosque: Boolean) {
    val o = JSONObject()
      .put("day", src.getStringExtra("day"))
      .put("prayer", src.getStringExtra("prayer"))
      .put("label", src.getStringExtra("label"))
      .put("at", src.getLongExtra("at", 0L))
      .put("mosque", atMosque)
    prefs(context).edit().putString("pending", o.toString()).apply()
  }

  private fun clearPending(context: Context) {
    prefs(context).edit().remove("pending").apply()
  }

  /**
   * Titik lokasi baru: bila notifikasi waktu shalat masih menunggu jawaban dan kamu kini di masjid,
   * perbarui notifikasinya dengan tombol satu ketukan (sekali per waktu shalat).
   */
  fun onLocation(context: Context, atMosque: Boolean) {
    if (!atMosque) return
    val raw = prefs(context).getString("pending", null) ?: return
    val o = try { JSONObject(raw) } catch (e: Exception) { return }
    if (o.optBoolean("mosque")) return
    val at = o.optLong("at")
    if (System.currentTimeMillis() - at > MOSQUE_WINDOW_MS) return clearPending(context)
    val src = Intent()
      .putExtra("day", o.optString("day"))
      .putExtra("prayer", o.optString("prayer"))
      .putExtra("label", o.optString("label"))
      .putExtra("at", at)
    MonitorLog.append(context, "PRAYER saran masjid ${o.optString("prayer")}")
    showDue(context, src, true)
  }

  /**
   * Langkah 2: sudah shalat, tanya tempat. Masjid langsung dengan cara (jamaah/sendiri);
   * "Bukan masjid" lanjut ke langkah 3 (maksimal 3 tombol per notifikasi).
   */
  @Suppress("DEPRECATION")
  fun showPlace(context: Context, src: Intent, doneAt: Long) {
    ensureChannel(context)
    val prayer = src.getStringExtra("prayer") ?: return
    val label = src.getStringExtra("label") ?: prayer
    val base = 200 + idx(prayer) * 10
    fun opt(code: Int, place: String, cong: Boolean) = action(context, ACTION_PLACE, code, src) {
      it.putExtra("doneAt", doneAt).putExtra("place", place).putExtra("congregation", cong)
    }
    val n = builder(context)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("$label dicatat ${clock(doneAt)}")
      .setContentText(if (LocationTracker.recentlyAtMosque(context, MOSQUE_FRESH_MS)) "Di mana dan bagaimana? Kamu terdeteksi di masjid." else "Di mana dan bagaimana?")
      .setContentIntent(openPi(context, src))
      .setAutoCancel(true)
      .addAction(Notification.Action.Builder(null, "Masjid · jamaah", opt(base + 2, "masjid", true)).build())
      .addAction(Notification.Action.Builder(null, "Masjid · sendiri", opt(base + 3, "masjid", false)).build())
      .addAction(
        Notification.Action.Builder(null, "Bukan masjid", action(context, ACTION_NOT_MOSQUE, base + 4, src) { it.putExtra("doneAt", doneAt) }).build(),
      )
      .build()
    context.getSystemService(NotificationManager::class.java).notify(notifId(prayer), n)
  }

  /** Langkah 3: bukan di masjid, tanya jamaah atau sendiri. */
  @Suppress("DEPRECATION")
  fun showCongregation(context: Context, src: Intent, doneAt: Long) {
    ensureChannel(context)
    val prayer = src.getStringExtra("prayer") ?: return
    val label = src.getStringExtra("label") ?: prayer
    val base = 200 + idx(prayer) * 10
    fun opt(code: Int, cong: Boolean) = action(context, ACTION_PLACE, code, src) {
      it.putExtra("doneAt", doneAt).putExtra("place", "lain").putExtra("congregation", cong)
    }
    val n = builder(context)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("$label dicatat ${clock(doneAt)} · bukan di masjid")
      .setContentText("Berjamaah atau sendiri?")
      .setContentIntent(openPi(context, src))
      .setAutoCancel(true)
      .addAction(Notification.Action.Builder(null, "Berjamaah", opt(base + 5, true)).build())
      .addAction(Notification.Action.Builder(null, "Sendiri", opt(base + 6, false)).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(notifId(prayer), n)
  }

  fun cancel(context: Context, prayer: String) {
    val pending = prefs(context).getString("pending", null)
    if (pending != null && pending.contains("\"prayer\":\"$prayer\"")) clearPending(context)
    context.getSystemService(NotificationManager::class.java).cancel(notifId(prayer))
  }

  private fun clock(t: Long) = SimpleDateFormat("HH.mm", Locale.US).format(Date(t))
}

class PrayerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val prayer = intent.getStringExtra("prayer") ?: return
    val day = intent.getStringExtra("day") ?: return
    when (intent.action) {
      PrayerAlarm.ACTION_DUE -> {
        PrayerAlarm.showDue(context, intent)
        PrayerAlarm.scheduleNext(context)
        // Satu titik lokasi saat waktu masuk; bila sudah di masjid, notifikasi diperbarui lewat onLocation.
        LocationTracker.fixNow(context) {}
      }
      PrayerAlarm.ACTION_MOSQUE_QUICK -> {
        val now = System.currentTimeMillis()
        EventQueue.append(
          context,
          JSONObject().put("type", "prayer").put("day", day).put("prayer", prayer).put("at", now).put("place", "masjid").put("congregation", true),
        )
        Logged.addPrayer(context, day, prayer)
        MonitorLog.append(context, "PRAYER $prayer masjid jamaah (satu ketukan) ${hm(now)}")
        PrayerAlarm.cancel(context, prayer)
      }
      PrayerAlarm.ACTION_DONE -> {
        val now = System.currentTimeMillis()
        EventQueue.append(context, JSONObject().put("type", "prayer").put("day", day).put("prayer", prayer).put("at", now))
        Logged.addPrayer(context, day, prayer)
        MonitorLog.append(context, "PRAYER sudah $prayer ${hm(now)}")
        PrayerAlarm.showPlace(context, intent, now)
      }
      PrayerAlarm.ACTION_PLACE -> {
        val doneAt = intent.getLongExtra("doneAt", System.currentTimeMillis())
        val place = intent.getStringExtra("place") ?: "lain"
        val cong = intent.getBooleanExtra("congregation", false)
        EventQueue.append(
          context,
          JSONObject().put("type", "prayer").put("day", day).put("prayer", prayer).put("at", doneAt).put("place", place).put("congregation", cong),
        )
        MonitorLog.append(context, "PRAYER tempat $prayer $place ${if (cong) "jamaah" else "sendiri"}")
        PrayerAlarm.cancel(context, prayer)
      }
      PrayerAlarm.ACTION_NOT_MOSQUE -> {
        PrayerAlarm.showCongregation(context, intent, intent.getLongExtra("doneAt", System.currentTimeMillis()))
      }
      PrayerAlarm.ACTION_SNOOZE -> {
        PrayerAlarm.snooze(context, intent)
        MonitorLog.append(context, "PRAYER ingatkan lagi $prayer")
        PrayerAlarm.cancel(context, prayer)
      }
    }
  }
}
