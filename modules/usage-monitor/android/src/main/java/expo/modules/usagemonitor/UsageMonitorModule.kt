package expo.modules.usagemonitor

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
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
        "currentIntent" to (if (rule != null) prefs.intent else null),
        "since" to prefs.since.toDouble(),
      )
    }

    /** Ambil dan kosongkan antrean kejadian (JSON per baris). */
    Function("drainEvents") { EventQueue.drain(context) }

    Function("getLog") { limit: Int -> MonitorLog.tail(context, limit) }

    Function("clearLog") { MonitorLog.clear(context) }
  }
}
