package expo.modules.usagemonitor

import android.Manifest
import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class UsageMonitorModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw IllegalStateException("React context tidak tersedia")

  private fun openSettings(intent: Intent) {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  @Suppress("DEPRECATION")
  private fun hasUsageAccess(): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= 29) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  override fun definition() = ModuleDefinition {
    Name("UsageMonitor")

    Function("hasUsageAccess") { hasUsageAccess() }

    Function("openUsageAccessSettings") {
      openSettings(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    Function("isIgnoringBatteryOptimizations") {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.isIgnoringBatteryOptimizations(context.packageName)
    }

    Function("openAppSettings") {
      openSettings(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}")))
    }

    /** Aturan per aplikasi (JSON array dari tabel app_rule) dan status mode observasi. */
    Function("setConfig") { rulesJson: String, observation: Boolean ->
      val prefs = Prefs(context)
      prefs.rulesJson = rulesJson
      prefs.observation = observation
    }

    /** Jadwal shalat (JSON array {day, prayer, label, at}) dan nyala/mati notifikasinya. */
    Function("setPrayerSchedule") { json: String, enabled: Boolean ->
      PrayerAlarm.setSchedule(context, json, enabled)
    }

    Function("canScheduleExactAlarms") { PrayerAlarm.canExact(context) }

    Function("cancelPrayerNotification") { prayer: String -> PrayerAlarm.cancel(context, prayer) }

    Function("setLoggedState") { json: String -> Logged.setFromApp(context, json) }

    /** Kanal notifikasi yang berbunyi, untuk Aturan → Suara & getar. */
    Function("getSoundChannels") { Channels.list(context) }

    /** Buka pengaturan Android satu kanal: pilih bunyi bawaan dan getar. */
    Function("openChannelSettings") { id: String -> Channels.openSettings(context, id) }

    /** Pengingat puasa sunnah (JSON array {day, at, reason}). */
    Function("setReminders") { json: String, enabled: Boolean -> Reminder.setList(context, json, enabled) }

    /** Pengingat jurnal dan muhasabah (JSON array {at, kind, title, text, route}). Daftar kosong = mati. */
    Function("setDailyReminders") { json: String -> DailyReminder.setList(context, json) }

    /**
     * Lokasi kasar (jaringan/fused, akurasi ~1 km) untuk jadwal shalat.
     * Hasil null bila izin belum ada atau lokasi tidak tersedia. Tidak memakai layanan pihak ketiga.
     */
    AsyncFunction("getCoarseLocation") { promise: Promise ->
      val ctx = context
      if (ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
        promise.resolve(null)
        return@AsyncFunction
      }
      val lm = ctx.getSystemService(LocationManager::class.java)
      val provider = when {
        Build.VERSION.SDK_INT >= 31 && lm.hasProvider(LocationManager.FUSED_PROVIDER) -> LocationManager.FUSED_PROVIDER
        lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
        else -> null
      }
      fun toMap(loc: Location?) = loc?.let { mapOf("lat" to it.latitude, "lng" to it.longitude, "time" to it.time.toDouble()) }
      @Suppress("MissingPermission")
      fun lastKnown(): Location? = listOfNotNull(provider, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER)
        .distinct()
        .mapNotNull { p -> try { lm.getLastKnownLocation(p) } catch (e: Exception) { null } }
        .maxByOrNull { it.time }
      if (provider == null) {
        promise.resolve(toMap(lastKnown()))
        return@AsyncFunction
      }
      if (Build.VERSION.SDK_INT >= 30) {
        @Suppress("MissingPermission")
        lm.getCurrentLocation(provider, null, ctx.mainExecutor) { loc -> promise.resolve(toMap(loc ?: lastKnown())) }
      } else {
        promise.resolve(toMap(lastKnown()))
      }
    }

    /**
     * Lokasi & tempat (PRD §5.12). Nyala/mati; service pemantau dimulai ulang agar tipe `location`
     * ditambahkan atau dilepas. Izin diminta dari JS (PermissionsAndroid).
     */
    Function("setLocationEnabled") { on: Boolean ->
      LocationTracker.setEnabled(context, on)
      if (Prefs(context).enabled) MonitorService.start(context, if (on) "lokasi-nyala" else "lokasi-mati")
    }

    Function("getLocationStatus") {
      mapOf(
        "enabled" to LocationTracker.isEnabled(context),
        "fine" to LocationTracker.hasFine(context),
        "background" to LocationTracker.hasBackground(context),
        "tracking" to LocationTracker.running,
      )
    }

    /** Tempat yang ditandai (JSON array {kind, lat, lng, radius}) untuk saran masjid di notifikasi shalat. */
    Function("setPlaces") { json: String -> LocationTracker.setPlaces(context, json) }

    // Rekap berita (M5b): alamat server + token disimpan di HP; alarm 06.30.
    Function("setNewsConfig") { url: String, token: String, enabled: Boolean -> News.configure(context, url, token, enabled) }
    Function("getNewsConfig") { News.config(context) }
    Function("cancelNewsNotification") { News.cancelNotification(context) }

    /** Lokasi akurat sekarang untuk "Tandai tempat ini"; null bila izin belum ada atau gagal. */
    AsyncFunction("getPreciseLocation") { promise: Promise ->
      LocationTracker.fixNow(context) { loc ->
        promise.resolve(loc?.let { mapOf("lat" to it.latitude, "lng" to it.longitude, "acc" to (if (it.hasAccuracy()) it.accuracy.toDouble() else 100.0), "time" to it.time.toDouble()) })
      }
    }

    /**
     * Sembunyikan pratinjau aplikasi di daftar recent apps (Android 13+) saat kunci aktif (PRD §5.10).
     * Tidak memblokir tangkapan layar, beda dengan FLAG_SECURE.
     */
    Function("setRecentsPreviewHidden") { hidden: Boolean ->
      val activity = appContext.currentActivity ?: return@Function false
      if (Build.VERSION.SDK_INT < 33) return@Function false
      activity.runOnUiThread { activity.setRecentsScreenshotEnabled(!hidden) }
      true
    }

    /** Akses notifikasi (untuk sampel bank). */
    Function("hasNotificationAccess") { NotifReader.hasAccess(context) }

    Function("openNotificationAccessSettings") {
      openSettings(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    Function("setNotifReaderEnabled") { enabled: Boolean ->
      context.getSharedPreferences("notif_reader", Context.MODE_PRIVATE).edit().putBoolean("enabled", enabled).apply()
    }

    Function("start") {
      Prefs(context).enabled = true
      MonitorService.start(context, "manual")
    }

    Function("stop") {
      Prefs(context).enabled = false
      context.stopService(Intent(context, MonitorService::class.java))
    }

    Function("getStatus") {
      val prefs = Prefs(context)
      val cur = prefs.current
      val rule = cur?.let { prefs.rules[it] }
      mapOf(
        "running" to MonitorService.running,
        "enabled" to prefs.enabled,
        "observation" to prefs.observation,
        "lastTick" to prefs.lastTick.toDouble(),
        "currentApp" to rule?.label,
        "currentPkg" to (if (rule != null) cur else null),
        "currentIntent" to (if (rule != null) prefs.intent else null),
        "currentPip" to (rule != null && prefs.pip),
        "since" to prefs.since.toDouble(),
        // Sesi sedang jeda (aplikasi ditutup < 3 menit); belum dikirim ke antrean.
        "pausedAt" to (if (rule != null) prefs.pausedAt else 0L).toDouble(),
      )
    }

    /** Ambil dan kosongkan antrean kejadian (JSON per baris). */
    Function("drainEvents") { EventQueue.drain(context) }

    Function("getLog") { limit: Int -> MonitorLog.tail(context, limit) }

    Function("clearLog") { MonitorLog.clear(context) }
  }
}
