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
    private const val MAX_BACKFILL_MS = 60 * 60_000L // paling jauh membaca 1 jam ke belakang
    private const val GAP_MS = 2 * 60_000L // jeda tick > 2 menit = service sempat mati
    private const val MIN_SESSION_MS = 5_000L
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
      MonitorLog.append(this, "GAP ${hm(prefs.lastTick)} → ${hm(now)} (service tidak berjalan)")
    }

    var from = prefs.lastQuery
    if (from <= 0L || now - from > MAX_BACKFILL_MS) from = now - TICK_MS

    var current = prefs.current
    var since = prefs.since
    var alerted = prefs.alerted

    fun endSession(t: Long) {
      val c = current ?: return
      if (c in TARGETS && t - since >= MIN_SESSION_MS) {
        MonitorLog.append(this, "SESSION ${label(c)} ${hm(since)}–${hm(t)} ${(t - since) / 1000}s")
      }
    }

    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = usm.queryEvents(from, now)
    val e = UsageEvents.Event()
    while (events.hasNextEvent()) {
      events.getNextEvent(e)
      when (e.eventType) {
        UsageEvents.Event.ACTIVITY_RESUMED -> if (e.packageName != current) {
          endSession(e.timeStamp)
          current = e.packageName
          since = e.timeStamp
          alerted = 0
        }
        UsageEvents.Event.SCREEN_NON_INTERACTIVE -> {
          endSession(e.timeStamp)
          current = null
          MonitorLog.append(this, "SCREEN mati ${hm(e.timeStamp)}")
        }
        UsageEvents.Event.SCREEN_INTERACTIVE -> MonitorLog.append(this, "SCREEN nyala ${hm(e.timeStamp)}")
        UsageEvents.Event.KEYGUARD_SHOWN -> {
          endSession(e.timeStamp)
          current = null
        }
      }
    }

    // Teguran: setiap kelipatan batas selama aplikasi target masih di depan.
    val cur = current
    var statusText = "Memantau YouTube & Facebook · cek ${hm(now)}"
    if (cur != null && cur in TARGETS) {
      val dur = now - since
      val minutes = dur / 60_000
      statusText = "${label(cur)} ${minutes} mnt · cek ${hm(now)}"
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
    prefs.lastQuery = now
    prefs.lastTick = now

    ticks += 1
    if (ticks % HEARTBEAT_EVERY == 0) MonitorLog.append(this, "HB")
    Notifs.updateStatus(this, statusText)
  }
}
