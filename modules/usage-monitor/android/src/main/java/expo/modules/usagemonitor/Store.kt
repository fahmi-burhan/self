package expo.modules.usagemonitor

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Aturan satu aplikasi, dikirim dari aplikasi (tabel app_rule) lewat setConfig. */
internal data class Rule(val pkg: String, val label: String, val mode: String, val limitSec: Int)

internal fun hm(t: Long): String = SimpleDateFormat("HH.mm.ss", Locale.US).format(Date(t))

internal fun dayKey(t: Long): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(t))

/** Status pemantau yang harus bertahan saat service dimatikan lalu dihidupkan ulang. */
internal class Prefs(context: Context) {
  private val sp = context.getSharedPreferences("usage_monitor", Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = sp.getBoolean("enabled", false)
    set(v) = sp.edit().putBoolean("enabled", v).apply()

  /** JSON array aturan; default: YouTube & Facebook, tanya niat, 5 menit. */
  var rulesJson: String
    get() = sp.getString("rulesJson", null) ?: DEFAULT_RULES
    set(v) = sp.edit().putString("rulesJson", v).apply()

  /** Mode observasi: catat dan tanya niat, tanpa teguran. */
  var observation: Boolean
    get() = sp.getBoolean("observation", true)
    set(v) = sp.edit().putBoolean("observation", v).apply()

  val rules: Map<String, Rule>
    get() = try {
      val arr = JSONArray(rulesJson)
      (0 until arr.length()).map { arr.getJSONObject(it) }.associate {
        it.getString("package") to Rule(it.getString("package"), it.getString("label"), it.getString("mode"), it.getInt("limitSec"))
      }
    } catch (e: Exception) {
      emptyMap()
    }

  var lastQuery: Long
    get() = sp.getLong("lastQuery", 0L)
    set(v) = sp.edit().putLong("lastQuery", v).apply()

  var lastTick: Long
    get() = sp.getLong("lastTick", 0L)
    set(v) = sp.edit().putLong("lastTick", v).apply()

  var current: String?
    get() = sp.getString("current", null)
    set(v) = sp.edit().putString("current", v).apply()

  var since: Long
    get() = sp.getLong("since", 0L)
    set(v) = sp.edit().putLong("since", v).apply()

  /** Jumlah teguran yang sudah dikirim di sesi ini. */
  var alerted: Int
    get() = sp.getInt("alerted", 0)
    set(v) = sp.edit().putInt("alerted", v).apply()

  /** Niat sesi yang sedang berjalan: belajar / hiburan / lainnya / null. */
  var intent: String?
    get() = sp.getString("intent", null)
    set(v) = sp.edit().putString("intent", v).apply()

  /** Berapa kali pertanyaan niat sudah dikirim untuk sesi ini (diulang tiap kelipatan batas). */
  var askCount: Int
    get() = sp.getInt("askCount", 0)
    set(v) = sp.edit().putInt("askCount", v).apply()

  var visible: Set<String>
    get() = sp.getStringSet("visible", emptySet())?.toSet() ?: emptySet()
    set(v) = sp.edit().putStringSet("visible", v.toSet()).apply()

  var otherSince: Long
    get() = sp.getLong("otherSince", 0L)
    set(v) = sp.edit().putLong("otherSince", v).apply()

  var pip: Boolean
    get() = sp.getBoolean("pip", false)
    set(v) = sp.edit().putBoolean("pip", v).apply()

  /** Sesi sedang jeda (aplikasi tertutup sebentar) sejak waktu ini; 0 = tidak jeda. */
  var pausedAt: Long
    get() = sp.getLong("pausedAt", 0L)
    set(v) = sp.edit().putLong("pausedAt", v).apply()

  /** Total sesi hiburan yang sudah selesai hari ini (untuk notifikasi status). */
  var hiburanDay: String
    get() = sp.getString("hiburanDay", "") ?: ""
    set(v) = sp.edit().putString("hiburanDay", v).apply()

  var hiburanMs: Long
    get() = sp.getLong("hiburanMs", 0L)
    set(v) = sp.edit().putLong("hiburanMs", v).apply()

  fun addHiburan(start: Long, durMs: Long) {
    val day = dayKey(start)
    if (day != hiburanDay) {
      hiburanDay = day
      hiburanMs = 0L
    }
    hiburanMs += durMs
  }

  fun hiburanToday(now: Long): Long = if (hiburanDay == dayKey(now)) hiburanMs else 0L

  companion object {
    private const val DEFAULT_RULES =
      "[{\"package\":\"com.google.android.youtube\",\"label\":\"YouTube\",\"mode\":\"niat\",\"limitSec\":300}," +
        "{\"package\":\"com.facebook.katana\",\"label\":\"Facebook\",\"mode\":\"niat\",\"limitSec\":300}]"
  }
}

/**
 * Antrean kejadian untuk aplikasi (JSON per baris). Ditulis service dan receiver,
 * disedot aplikasi lewat drainEvents() lalu dimasukkan ke database.
 * Isinya hanya nama aplikasi target dan jam; tidak ada isi layar.
 */
internal object EventQueue {
  private const val FILE = "monitor-events.jsonl"

  private fun file(context: Context) = File(context.filesDir, FILE)

  @Synchronized
  fun append(context: Context, event: JSONObject) {
    file(context).appendText(event.toString() + "\n")
  }

  @Synchronized
  fun drain(context: Context): List<String> {
    val f = file(context)
    if (!f.exists()) return emptyList()
    val lines = f.readLines().filter { it.isNotBlank() }
    f.delete()
    return lines
  }
}

/** Log teks untuk debug di HP (layar Debug pemantau). */
internal object MonitorLog {
  private const val FILE = "usage-monitor.log"
  private const val MAX_BYTES = 512 * 1024
  private const val KEEP_LINES = 2000

  private fun file(context: Context) = File(context.filesDir, FILE)

  @Synchronized
  fun append(context: Context, message: String) {
    val f = file(context)
    val stamp = SimpleDateFormat("yyyy-MM-dd HH.mm.ss", Locale.US).format(Date())
    f.appendText("$stamp  $message\n")
    if (f.length() > MAX_BYTES) {
      val lines = f.readLines()
      f.writeText(lines.takeLast(KEEP_LINES).joinToString("\n", postfix = "\n"))
    }
  }

  @Synchronized
  fun tail(context: Context, limit: Int): List<String> {
    val f = file(context)
    if (!f.exists()) return emptyList()
    return f.readLines().takeLast(limit).reversed()
  }

  @Synchronized
  fun clear(context: Context) {
    file(context).delete()
  }
}

/**
 * Yang sudah tercatat per hari: shalat dan tidur malam (dikonfirmasi/diisi). Dua sumber digabung:
 * kiriman aplikasi (setLoggedState, menggantikan semua) dan tombol notifikasi (ditambah di sini,
 * karena aplikasi mungkin belum dibuka). Disimpan 5 hari terakhir. Aturan sama dengan src/lib/gaps.ts.
 */
internal object Logged {
  private val PRAYERS = listOf("subuh", "dzuhur", "ashar", "maghrib", "isya")
  private val LABEL = mapOf("subuh" to "Subuh", "dzuhur" to "Dzuhur", "ashar" to "Ashar", "maghrib" to "Maghrib", "isya" to "Isya")

  private fun prefs(context: Context) = context.getSharedPreferences("logged", Context.MODE_PRIVATE)

  private fun read(context: Context, key: String): JSONObject =
    try { JSONObject(prefs(context).getString(key, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }

  @Synchronized
  fun setFromApp(context: Context, json: String) {
    prefs(context).edit().putString("app", json).apply()
  }

  @Synchronized
  private fun addLocal(context: Context, day: String, update: (JSONObject) -> Unit) {
    val all = read(context, "local")
    val d = all.optJSONObject(day) ?: JSONObject().put("prayers", JSONArray()).put("sleep", false)
    update(d)
    all.put(day, d)
    // buang hari yang lebih dari 5 hari
    val keep = all.keys().asSequence().toList().sortedDescending().take(5).toSet()
    for (k in all.keys().asSequence().toList()) if (k !in keep) all.remove(k)
    prefs(context).edit().putString("local", all.toString()).apply()
  }

  fun addPrayer(context: Context, day: String, prayer: String) = addLocal(context, day) { it.getJSONArray("prayers").put(prayer) }

  fun addSleep(context: Context, day: String) = addLocal(context, day) { it.put("sleep", true) }

  private fun loggedPrayers(context: Context, day: String): Set<String> {
    val out = mutableSetOf<String>()
    for (key in listOf("app", "local")) {
      val arr = read(context, key).optJSONObject(day)?.optJSONArray("prayers") ?: continue
      for (i in 0 until arr.length()) out.add(arr.optString(i))
    }
    return out
  }

  fun hasPrayer(context: Context, day: String, prayer: String) = prayer in loggedPrayers(context, day)

  /** null bila tidak ada yang kosong; selain itu teks singkat seperti di gapText (src/lib/gaps.ts). */
  fun gapText(context: Context, day: String): String? {
    val logged = loggedPrayers(context, day)
    val missing = PRAYERS.filter { it !in logged }
    val sleep = listOf("app", "local").any { read(context, it).optJSONObject(day)?.optBoolean("sleep") == true }
    val parts = mutableListOf<String>()
    if (missing.size == PRAYERS.size) parts.add("kelima shalat")
    else if (missing.isNotEmpty()) parts.add(missing.joinToString(", ") { LABEL[it] ?: it })
    if (!sleep) parts.add("tidur malam")
    return if (parts.isEmpty()) null else parts.joinToString(" · ")
  }
}
