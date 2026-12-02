package expo.modules.usagemonitor

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Menyalakan ulang pemantau setelah HP restart atau aplikasi diperbarui. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val prefs = Prefs(context)
    if (!prefs.enabled) return
    MonitorLog.append(context, "BOOT ${intent.action?.substringAfterLast('.')}")
    try {
      MonitorService.start(context, "boot")
    } catch (e: Exception) {
      MonitorLog.append(context, "ERROR boot-start ${e.javaClass.simpleName}")
    }
  }
}

/**
 * Menangani tombol "Ini belajar" di notifikasi teguran, langsung di Kotlin.
 * Ini menguji apakah tombol notifikasi tetap tercatat saat aplikasi (UI React Native) tertutup.
 */
class ActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Notifs.ACTION_BELAJAR) return
    val app = intent.getStringExtra("app") ?: "?"
    MonitorLog.append(context, "ACTION belajar ($app) dari tombol notifikasi")
    Notifs.cancelAlert(context)
  }
}
