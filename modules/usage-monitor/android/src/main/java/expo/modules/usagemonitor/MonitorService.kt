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
import org.json.JSONObject

/**
 * Foreground service yang setiap TICK_MS membaca UsageEvents untuk mengetahui aplikasi di layar,
 * mencatat sesi aplikasi yang punya aturan ke antrean, dan mengirim pertanyaan niat / teguran.
 *
 * Alur (PRD §5.2):
 * - mode "niat": setelah batas → tanya niat. Bila dijawab hiburan → teguran tiap kelipatan batas berikutnya.
 * - mode "hiburan": niat otomatis hiburan → teguran tiap kelipatan batas.
 * - mode "catat": hanya dicatat.
 * - mode observasi: pertanyaan niat tetap, teguran tidak dikirim.
 */
class MonitorService : Service() {
  companion object {
    private const val TICK_MS = 15_000L
    private const val MAX_BACKFILL_MS = 24 * 60 * 60_000L
    private const val GAP_MS = 2 * 60_000L
    private const val MIN_SESSION_MS = 5_000L
    /**
     * Aplikasi yang dibuka lagi dalam jeda ini dianggap sesi yang sama (niat dan teguran berlanjut).
     * Sama dengan MERGE_GAP_MS di src/lib/timeline.ts.
     */
    private const val RESUME_GRACE_MS = 3 * 60_000L
    private const val PIP_CONFIRM_MS = 3_000L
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
    // Tipe `location` ditambahkan hanya bila fitur Lokasi & tempat nyala dan izinnya lengkap (PRD §5.12).
    val withLocation = LocationTracker.shouldRun(this)
    try {
      if (Build.VERSION.SDK_INT >= 34) {
        val type = ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE or
          (if (withLocation) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0)
        startForeground(Notifs.STATUS_ID, n, type)
      } else {
        startForeground(Notifs.STATUS_ID, n)
      }
      LocationTracker.sync(this)
    } catch (e: SecurityException) {
      // Izin lokasi dicabut di tengah jalan: tetap jalan sebagai pemantau saja.
      MonitorLog.append(this, "ERROR fgs-lokasi ${e.javaClass.simpleName}")
      LocationTracker.stop(this)
      if (Build.VERSION.SDK_INT >= 34) startForeground(Notifs.STATUS_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      else startForeground(Notifs.STATUS_ID, n)
    }
    if (!running) {
      running = true
      MonitorLog.append(this, "SERVICE_START ${intent?.getStringExtra(EXTRA_REASON) ?: "restart-sistem"}")
      handler.removeCallbacks(loop)
      handler.post(loop)
    }
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(loop)
    LocationTracker.stop(this)
    running = false
    MonitorLog.append(this, "SERVICE_STOP")
    super.onDestroy()
  }

  /** Layar nyala/mati: untuk perkiraan tidur (Kotlin) dan dikirim ke aplikasi. */
  private fun screen(at: Long, on: Boolean) {
    SleepCheck.record(this, at, on)
    EventQueue.append(this, JSONObject().put("type", "screen").put("at", at).put("on", on))
  }

  private fun tick() {
    val prefs = Prefs(this)
    val rules = prefs.rules
    val observation = prefs.observation
    val now = System.currentTimeMillis()

    if (prefs.lastTick > 0 && now - prefs.lastTick > GAP_MS) {
      if (ticks > 0) {
        MonitorLog.append(this, "TUNDA ${hm(prefs.lastTick)} → ${hm(now)} (HP tidur, riwayat disusul)")
      } else {
        MonitorLog.append(this, "GAP ${hm(prefs.lastTick)} → ${hm(now)} (pemantau sempat mati)")
        EventQueue.append(this, JSONObject().put("type", "gap").put("from", prefs.lastTick).put("to", now))
      }
    }

    var from = prefs.lastQuery
    if (from <= 0L || now - from > MAX_BACKFILL_MS) from = now - TICK_MS

    var current = prefs.current
    var since = prefs.since
    var alerted = prefs.alerted
    var intent = prefs.intent
    var askCount = prefs.askCount
    val visible = prefs.visible.toMutableSet()
    var otherSince = prefs.otherSince
    var pip = prefs.pip
    var pausedAt = prefs.pausedAt

    /** Akhiri sesi; bila sedang jeda, sesi berakhir saat jeda dimulai. */
    fun endSession(t: Long) {
      if (pausedAt > 0L) {
        val p = pausedAt
        pausedAt = 0L
        return endSession(minOf(p, t))
      }
      val c = current
      val rule = c?.let { rules[it] }
      if (c != null && rule != null && t - since >= MIN_SESSION_MS) {
        val ev = JSONObject()
          .put("type", "session")
          .put("pkg", c)
          .put("label", rule.label)
          .put("start", since)
          .put("end", t)
          .put("pip", pip)
        if (intent != null) ev.put("intent", intent)
        EventQueue.append(this, ev)
        if (intent == "hiburan") prefs.addHiburan(since, t - since)
        val note = if (pip) " (termasuk jendela kecil)" else ""
        MonitorLog.append(this, "SESSION ${rule.label} ${hm(since)}–${hm(t)} ${(t - since) / 1000}s ${intent ?: "tanpa-niat"}$note")
      }
      if (c != null) {
        Notifs.cancel(this, Notifs.ASK_ID)
        Notifs.cancel(this, Notifs.ALERT_ID)
      }
      current = null
      visible.clear()
      otherSince = 0L
      pip = false
      intent = null
      askCount = 0
      alerted = 0
    }

    /** Aplikasi tertutup atau layar mati: tunggu RESUME_GRACE_MS sebelum sesi benar-benar diakhiri. */
    fun pauseSession(t: Long) {
      if (current != null && pausedAt == 0L) pausedAt = t
      visible.clear()
      otherSince = 0L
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
          if (pkg in rules) {
            if (pkg == current && pausedAt > 0L && e.timeStamp - pausedAt <= RESUME_GRACE_MS) {
              pausedAt = 0L // kembali dalam jeda: sesi yang sama berlanjut
            } else if (pkg != current || pausedAt > 0L) {
              endSession(e.timeStamp)
              current = pkg
              since = e.timeStamp
              intent = if (rules[pkg]?.mode == "hiburan") "hiburan" else null
            }
            visible.add(cls)
            otherSince = 0L
          } else if (current != null && visible.isNotEmpty() && otherSince == 0L) {
            otherSince = e.timeStamp
          }
        }
        UsageEvents.Event.ACTIVITY_STOPPED -> if (pkg == current) {
          visible.remove(cls)
          if (visible.isEmpty()) pauseSession(e.timeStamp)
        }
        UsageEvents.Event.SCREEN_NON_INTERACTIVE -> {
          pauseSession(e.timeStamp)
          screen(e.timeStamp, false)
          MonitorLog.append(this, "SCREEN mati ${hm(e.timeStamp)}")
        }
        UsageEvents.Event.SCREEN_INTERACTIVE -> {
          screen(e.timeStamp, true)
          LocationTracker.onScreenOn(this, e.timeStamp)
          MonitorLog.append(this, "SCREEN nyala ${hm(e.timeStamp)}")
        }
        UsageEvents.Event.KEYGUARD_SHOWN -> pauseSession(e.timeStamp)
      }
    }

    // Jeda terlalu lama: sesi berakhir saat jeda dimulai.
    if (pausedAt > 0L && now - pausedAt > RESUME_GRACE_MS) endSession(pausedAt)

    // Konfirmasi tidur ditawarkan saat layar menyala (pagi, setelah Subuh).
    if (getSystemService(android.os.PowerManager::class.java).isInteractive) {
      try { SleepCheck.maybeAsk(this, now) } catch (e: Exception) { MonitorLog.append(this, "ERROR sleep ${e.javaClass.simpleName}") }
    }

    val curPkg = current
    if (curPkg != null && !pip && otherSince > 0L && visible.isNotEmpty() && now - otherSince > PIP_CONFIRM_MS) {
      pip = true
      MonitorLog.append(this, "PIP ${rules[curPkg]?.label ?: curPkg} sejak ${hm(otherSince)}")
    }

    // Pertanyaan niat dan teguran untuk sesi yang sedang berjalan.
    val rule = current?.let { rules[it] }
    if (rule != null && rule.mode != "catat" && pausedAt == 0L) {
      val dur = now - since
      val limitMs = rule.limitSec * 1000L
      val minutes = maxOf(1L, dur / 60_000)
      // Selama belum dijawab, pertanyaan diulang tiap kelipatan batas (notifikasi yang sama diperbarui).
      // Setelah jeda atau HP tertunda, hitungan langsung menyusul agar tidak bertanya beruntun.
      if (rule.mode == "niat" && intent == null && limitMs > 0 && dur >= limitMs * (askCount + 1)) {
        askCount = maxOf(askCount + 1, (dur / limitMs).toInt())
        Notifs.askIntent(this, rule.label, rule.pkg, since, minutes)
        MonitorLog.append(this, "ASK ${rule.label} ke-$askCount setelah ${dur / 1000}s")
      }
      if (intent == "hiburan" && !observation && limitMs > 0) {
        // mode niat: teguran pertama di 2× batas (1× batas sudah dipakai untuk bertanya)
        val offset = if (rule.mode == "niat") 1 else 0
        if (dur >= limitMs * (alerted + 1 + offset)) {
          // jawaban "Hiburan" yang terlambat: satu teguran saja, lalu lanjut di kelipatan berikutnya
          alerted = maxOf(alerted + 1, (dur / limitMs).toInt() - offset)
          Notifs.alert(this, rule.label, rule.pkg, since, minutes)
          MonitorLog.append(this, "ALERT ${rule.label} ke-$alerted setelah ${dur / 1000}s")
        }
      }
    }

    prefs.current = current
    prefs.since = since
    prefs.alerted = alerted
    prefs.intent = intent
    prefs.askCount = askCount
    prefs.visible = visible
    prefs.otherSince = otherSince
    prefs.pip = pip
    prefs.pausedAt = pausedAt
    prefs.lastQuery = now
    prefs.lastTick = now

    ticks += 1
    if (ticks % HEARTBEAT_EVERY == 0) MonitorLog.append(this, "HB")

    val ongoing = if (rule != null && intent == "hiburan") (if (pausedAt > 0L) pausedAt else now) - since else 0L
    val hiburan = (prefs.hiburanToday(now) + ongoing) / 60_000
    val tag = if (observation) " · mode observasi" else ""
    Notifs.updateStatus(this, "Hiburan hari ini $hiburan mnt$tag")
  }
}
