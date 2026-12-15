package expo.modules.usagemonitor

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
import java.util.Calendar

/**
 * Perkiraan tidur dari layar nyala/mati dan notifikasi konfirmasi (PRD §5.5).
 * ATURAN SAMA dengan src/lib/sleep.ts (diuji di sana); ubah keduanya bersamaan:
 * - nyala singkat < 2 menit tidak memutus rentang mati
 * - tidur malam = rentang mati terpanjang 20.00 kemarin–12.00 hari ini, ≥ 2 jam; mulai setelah Subuh = tidur pagi
 * - tidur pagi = rentang mati ≥ 30 menit, mulai setelah Subuh dan sebelum 11.00
 */
internal object SleepCheck {
  private const val CH = "sleep"
  private const val NIGHT_ID = 4201
  private const val NAP_ID = 4202
  private const val KEEP_MS = 40 * 60 * 60_000L
  private const val SHORT_WAKE_MS = 2 * 60_000L
  private const val NIGHT_MIN_MS = 2 * 60 * 60_000L
  private const val NAP_MIN_MS = 30 * 60_000L
  const val ACTION_CONFIRM = "expo.modules.usagemonitor.SLEEP_CONFIRM"

  private fun prefs(context: Context) = context.getSharedPreferences("sleep", Context.MODE_PRIVATE)

  /** Simpan kejadian layar (40 jam terakhir) untuk perkiraan. */
  fun record(context: Context, at: Long, on: Boolean) {
    val p = prefs(context)
    val arr = try { JSONArray(p.getString("screens", "[]")) } catch (e: Exception) { JSONArray() }
    val keep = JSONArray()
    for (i in 0 until arr.length()) {
      val e = arr.getJSONArray(i)
      if (e.getLong(0) > at - KEEP_MS) keep.put(e)
    }
    keep.put(JSONArray().put(at).put(on))
    p.edit().putString("screens", keep.toString()).apply()
  }

  private data class Iv(val start: Long, var end: Long)

  private fun intervals(context: Context, from: Long, to: Long): List<Iv> {
    val arr = try { JSONArray(prefs(context).getString("screens", "[]")) } catch (e: Exception) { JSONArray() }
    val events = (0 until arr.length()).map { arr.getJSONArray(it) }.map { it.getLong(0) to it.getBoolean(1) }.sortedBy { it.first }
    val raw = mutableListOf<Iv>()
    var offAt: Long? = null
    for ((at, on) in events) {
      if (!on && offAt == null) offAt = at
      else if (on && offAt != null) {
        raw.add(Iv(offAt, at))
        offAt = null
      }
    }
    val merged = mutableListOf<Iv>()
    for (r in raw) {
      val last = merged.lastOrNull()
      if (last != null && r.start - last.end < SHORT_WAKE_MS) last.end = r.end else merged.add(r.copy())
    }
    return merged.filter { it.end > from && it.start < to }.map { Iv(maxOf(it.start, from), minOf(it.end, to)) }
  }

  private fun at(dayOffset: Int, hour: Int, now: Long): Long = Calendar.getInstance().apply {
    timeInMillis = now
    add(Calendar.DAY_OF_YEAR, dayOffset)
    set(Calendar.HOUR_OF_DAY, hour)
    set(Calendar.MINUTE, 0)
    set(Calendar.SECOND, 0)
    set(Calendar.MILLISECOND, 0)
  }.timeInMillis

  /** Waktu Subuh hari ini dari jadwal shalat; bila belum ada, anggap 04.30. */
  private fun subuhToday(context: Context, now: Long): Long {
    val today = dayKey(now)
    val arr = try { JSONArray(context.getSharedPreferences("prayer", Context.MODE_PRIVATE).getString("schedule", "[]")) } catch (e: Exception) { JSONArray() }
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      if (o.getString("day") == today && o.getString("prayer") == "subuh") return o.getLong("at")
    }
    return at(0, 4, now) + 30 * 60_000L
  }

  /** Dipanggil tiap tick pemantau saat layar menyala: tawarkan konfirmasi tidur malam dan tidur pagi. */
  fun maybeAsk(context: Context, now: Long) {
    val p = prefs(context)
    val subuh = subuhToday(context, now)
    val noon = at(0, 12, now)
    if (now < subuh || now >= noon) return
    val today = dayKey(now)

    if (p.getString("nightAsked", "") != today) {
      val longest = intervals(context, at(-1, 20, now), noon).maxByOrNull { it.end - it.start }
      if (longest != null && longest.end - longest.start >= NIGHT_MIN_MS) {
        val kind = if (longest.start >= subuh) "pagi" else "malam"
        notify(context, NIGHT_ID, longest.start, longest.end, kind, if (kind == "malam") "Tidur" else "Tidur pagi")
        p.edit().putString("naps", "").apply()
      }
      p.edit().putString("nightAsked", today).apply()
      return
    }

    val asked = (p.getString("naps", "") ?: "").split(",").filter { it.isNotBlank() }.toMutableSet()
    val naps = intervals(context, subuh, noon).filter { it.start >= subuh && it.start < at(0, 11, now) && it.end - it.start >= NAP_MIN_MS }
    for (n in naps) {
      if (n.start.toString() in asked) continue
      notify(context, NAP_ID, n.start, n.end, "pagi", "Tidur pagi")
      asked.add(n.start.toString())
    }
    p.edit().putString("naps", asked.joinToString(",")).apply()
  }

  @Suppress("DEPRECATION")
  private fun notify(context: Context, id: Int, start: Long, end: Long, kind: String, title: String) {
    if (Build.VERSION.SDK_INT >= 26) {
      context.getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CH, "Konfirmasi tidur", NotificationManager.IMPORTANCE_DEFAULT))
    }
    val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    val confirm = Intent(context, SleepReceiver::class.java)
      .setAction(ACTION_CONFIRM)
      .putExtra("start", start)
      .putExtra("end", end)
      .putExtra("kind", kind)
      .putExtra("id", id)
    val confirmPi = PendingIntent.getBroadcast(context, id, confirm, flags)
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val editPi = launch?.let { PendingIntent.getActivity(context, id + 1, it, flags) }
    val mins = (end - start) / 60_000
    val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, CH) else Notification.Builder(context)
    val n = builder
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("$title ${clock(start)} – ${clock(end)}?")
      .setContentText("Perkiraan dari layar mati · ${mins / 60} j ${mins % 60} mnt")
      .setAutoCancel(true)
      .setContentIntent(editPi)
      .addAction(Notification.Action.Builder(null, "Benar", confirmPi).build())
      .apply { if (editPi != null) addAction(Notification.Action.Builder(null, "Ubah", editPi).build()) }
      .build()
    context.getSystemService(NotificationManager::class.java).notify(id, n)
  }

  private fun clock(t: Long) = java.text.SimpleDateFormat("HH.mm", java.util.Locale.US).format(java.util.Date(t))
}

class SleepReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != SleepCheck.ACTION_CONFIRM) return
    val start = intent.getLongExtra("start", 0L)
    val end = intent.getLongExtra("end", 0L)
    val kind = intent.getStringExtra("kind") ?: "malam"
    EventQueue.append(context, JSONObject().put("type", "sleep").put("start", start).put("end", end).put("kind", kind).put("source", "terkonfirmasi"))
    MonitorLog.append(context, "SLEEP terkonfirmasi $kind ${hm(start)}–${hm(end)}")
    if (kind == "malam") Logged.addSleep(context, dayKey(end))
    context.getSystemService(NotificationManager::class.java).cancel(intent.getIntExtra("id", 0))
  }
}
