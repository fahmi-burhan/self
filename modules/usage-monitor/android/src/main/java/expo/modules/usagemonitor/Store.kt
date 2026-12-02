package expo.modules.usagemonitor

import android.content.Context
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Paket yang dipantau di spike M1 beserta nama tampilannya. */
internal val TARGETS: Map<String, String> = mapOf(
  "com.google.android.youtube" to "YouTube",
  "com.facebook.katana" to "Facebook",
)

internal fun label(pkg: String): String = TARGETS[pkg] ?: pkg

internal fun hm(t: Long): String = SimpleDateFormat("HH.mm.ss", Locale.US).format(Date(t))

/** Status pemantau yang harus bertahan saat service dimatikan lalu dihidupkan ulang. */
internal class Prefs(context: Context) {
  private val sp = context.getSharedPreferences("usage_monitor", Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = sp.getBoolean("enabled", false)
    set(v) = sp.edit().putBoolean("enabled", v).apply()

  var thresholdSec: Int
    get() = sp.getInt("thresholdSec", 60)
    set(v) = sp.edit().putInt("thresholdSec", v).apply()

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

  var alerted: Int
    get() = sp.getInt("alerted", 0)
    set(v) = sp.edit().putInt("alerted", v).apply()

  /** Nama kelas activity aplikasi target yang masih tampil (resumed, atau paused tapi belum stopped). */
  var visible: Set<String>
    get() = sp.getStringSet("visible", emptySet())?.toSet() ?: emptySet()
    set(v) = sp.edit().putStringSet("visible", v.toSet()).apply()

  /** Waktu aplikasi lain mulai di depan selagi aplikasi target masih tampil (kandidat jendela kecil). */
  var otherSince: Long
    get() = sp.getLong("otherSince", 0L)
    set(v) = sp.edit().putLong("otherSince", v).apply()

  var pip: Boolean
    get() = sp.getBoolean("pip", false)
    set(v) = sp.edit().putBoolean("pip", v).apply()
}

/**
 * Log teks sederhana di penyimpanan internal aplikasi (tidak bisa dibaca aplikasi lain).
 * Hanya berisi sesi aplikasi target, layar nyala/mati, dan kejadian service.
 */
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
