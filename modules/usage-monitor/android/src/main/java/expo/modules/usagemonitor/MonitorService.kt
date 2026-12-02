package expo.modules.usagemonitor

import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * Foreground service yang setiap TICK_MS membaca UsageEvents untuk mengetahui aplikasi
 * di layar depan, mencatat sesi aplikasi target, dan mengirim teguran bila sesi melewati batas.
 */
class MonitorService : Service() {
  companion object {
    private const val TICK_MS = 15_000L
    private const val MAX_BACKFILL_MS = 24 * 60 * 60_000L // riwayat disusul paling jauh 24 jam
    private const val GAP_MS = 2 * 60_000L // jeda antar-cek > 2 menit dicatat
    private const val MIN_SESSION_MS = 5_000L
    private const val PIP_CONFIRM_MS = 3_000L // target masih tampil 3 detik setelah app lain di depan = jendela kecil
    private const val HEARTBEAT_EVERY = 20 // 20 × 15 detik = 5 menit
    const val EXTRA_REASON = "reason"

    @Volatile
    var running = false
      private set

    fun start(context: Context, reason: String) {
      val i = Intent(context, MonitorService::class.java).putExtra(EXTRA_REASON, reason)
      if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(i) else context.startService(i)
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var ticks = 0

  private val loop = object : Runnable {
    override fun run() {
      try {
        tick()
      } catch (e: Exception) {
        MonitorLog.append(this@MonitorService, "ERROR tick ${e.javaClass.simpleName}")
      }
      handler.postDelayed(this, TICK_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    Notifs.ensureChannels(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val n = Notifs.status(this, "Memulai…")
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(Notifs.STATUS_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(Notifs.STATUS_ID, n)
    }
    if (!running) {
      running = true
      val reason = intent?.getStringExtra(EXTRA_REASON) ?: "restart-sistem"
      MonitorLog.append(this, "SERVICE_START $reason")
      handler.removeCallbacks(loop)
      handler.post(loop)
    }
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(loop)
    running = false
    MonitorLog.append(this, "SERVICE_STOP")
    super.onDestroy()
  }

  private fun tick() {
    val prefs = Prefs(this)
    val now = System.currentTimeMillis()

    if (prefs.lastTick > 0 && now - prefs.lastTick > GAP_MS) {
      if (ticks > 0) {
        // Proses tetap hidup; jadwal cek tertunda karena CPU tidur. Kejadian disusul dari riwayat Android.
        MonitorLog.append(this, "TUNDA ${hm(prefs.lastTick)} → ${hm(now)} (HP tidur, riwayat disusul)")
      } else {
        MonitorLog.append(this, "GAP ${hm(prefs.lastTick)} → ${hm(now)} (pemantau sempat mati)")
      }
    }

    var from = prefs.lastQuery
    if (from <= 0L || now - from > MAX_BACKFILL_MS) from = now - TICK_MS

    // Sesi aplikasi target dihitung selama activity-nya masih tampil:
    // dari ACTIVITY_RESUMED sampai semua activity-nya ACTIVITY_STOPPED.
    // Jendela kecil (PiP) membuat activity hanya PAUSED, tidak STOPPED, jadi tetap terhitung.
    var current = prefs.current
    var since = prefs.since
    var alerted = prefs.alerted
    val visible = prefs.visible.toMutableSet()
    var otherSince = prefs.otherSince
    var pip = prefs.pip

    fun endSession(t: Long) {
      val c = current
      if (c != null && c in TARGETS && t - since >= MIN_SESSION_MS) {
        val note = if (pip) " (termasuk jendela kecil)" else ""
        MonitorLog.append(this, "SESSION ${label(c)} ${hm(since)}–${hm(t)} ${(t - since) / 1000}s$note")
      }
      current = null
      visible.clear()
      otherSince = 0L
      pip = false
    }

    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = usm.queryEvents(from, now)
    val e = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      val pkg = e.packageName
      val cls = e.className ?: ""
      when (e.eventType) {
        UsageEvents.Event.ACTIVITY_RESUMED -> {
          if (pkg in TARGETS) {
            if (pkg != current) {
              endSession(e.timeStamp)
              current = pkg
              since = e.timeStamp
              alerted = 0
            }
            visible.add(cls)
            otherSince = 0L
          } else if (current != null && visible.isNotEmpty() && otherSince == 0L) {
            otherSince = e.timeStamp
          }
        }
        UsageEvents.Event.ACTIVITY_STOPPED -> if (pkg == current) {
          visible.remove(cls)
          if (visible.isEmpty()) endSession(e.timeStamp)
        }
        UsageEvents.Event.SCREEN_NON_INTERACTIVE -> {
          endSession(e.timeStamp)
          MonitorLog.append(this, "SCREEN mati ${hm(e.timeStamp)}")
        }
        UsageEvents.Event.SCREEN_INTERACTIVE -> MonitorLog.append(this, "SCREEN nyala ${hm(e.timeStamp)}")
        UsageEvents.Event.KEYGUARD_SHOWN -> endSession(e.timeStamp)
      }
    }

    // Aplikasi lain di depan, tapi target masih tampil > 3 detik: jendela kecil.
    val curPkg = current
    if (curPkg != null && !pip && otherSince > 0L && visible.isNotEmpty() && now - otherSince > PIP_CONFIRM_MS) {
      pip = true
      MonitorLog.append(this, "PIP ${label(curPkg)} sejak ${hm(otherSince)}")
    }

    // Teguran: setiap kelipatan batas selama aplikasi target masih tampil.
    val cur = current
    var statusText = "Memantau YouTube & Facebook · cek ${hm(now)}"
    if (cur != null && cur in TARGETS) {
      val dur = now - since
      val minutes = dur / 60_000
      val where = if (otherSince > 0L) " (jendela kecil)" else ""
      statusText = "${label(cur)}$where ${minutes} mnt · cek ${hm(now)}"
      val next = prefs.thresholdSec * 1000L * (alerted + 1)
      if (dur >= next) {
        alerted += 1
        val shown = maxOf(1L, dur / 60_000)
        Notifs.alert(this, label(cur), shown)
        MonitorLog.append(this, "ALERT ${label(cur)} ke-$alerted setelah ${dur / 1000}s")
      }
    }

    prefs.current = current
    prefs.since = since
    prefs.alerted = alerted
    prefs.visible = visible
    prefs.otherSince = otherSince
    prefs.pip = pip
    prefs.lastQuery = now
    prefs.lastTick = now

    ticks += 1
    if (ticks % HEARTBEAT_EVERY == 0) MonitorLog.append(this, "HB")
    Notifs.updateStatus(this, statusText)
  }
}
