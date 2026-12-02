package expo.modules.usagemonitor

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

internal object Notifs {
  const val STATUS_ID = 4101
  const val ALERT_ID = 4102
  private const val CH_STATUS = "monitor_status"
  private const val CH_ALERT = "monitor_alert"
  const val ACTION_BELAJAR = "expo.modules.usagemonitor.ACTION_BELAJAR"

  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = context.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(
      NotificationChannel(CH_STATUS, "Status pemantauan", NotificationManager.IMPORTANCE_LOW)
    )
    nm.createNotificationChannel(
      NotificationChannel(CH_ALERT, "Teguran waktu layar", NotificationManager.IMPORTANCE_HIGH)
    )
  }

  @Suppress("DEPRECATION")
  private fun builder(context: Context, channel: String): Notification.Builder =
    if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, channel) else Notification.Builder(context)

  private fun openApp(context: Context): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(context, 0, launch, FLAGS)
  }

  fun status(context: Context, text: String): Notification =
    builder(context, CH_STATUS)
      .setSmallIcon(android.R.drawable.ic_menu_view)
      .setContentTitle("self · pemantauan aktif")
      .setContentText(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(openApp(context))
      .build()

  fun updateStatus(context: Context, text: String) {
    context.getSystemService(NotificationManager::class.java).notify(STATUS_ID, status(context, text))
  }

  @Suppress("DEPRECATION")
  fun alert(context: Context, appName: String, minutes: Long) {
    // "Berhenti": StopActivity menjeda media lalu membuka home screen (PendingIntent activity, bukan trampolin).
    val stop = Intent(context, StopActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val stopPi = PendingIntent.getActivity(context, 1, stop, FLAGS)
    // "Ini belajar": ditangani ActionReceiver di Kotlin, juga saat aplikasi tertutup.
    val belajar = Intent(context, ActionReceiver::class.java).setAction(ACTION_BELAJAR).putExtra("app", appName)
    val belajarPi = PendingIntent.getBroadcast(context, 2, belajar, FLAGS)

    val n = builder(context, CH_ALERT)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("Sudah $minutes menit di $appName")
      .setContentText("Lanjut atau berhenti?")
      .setAutoCancel(true)
      .setContentIntent(openApp(context))
      .addAction(Notification.Action.Builder(null, "Berhenti", stopPi).build())
      .addAction(Notification.Action.Builder(null, "Ini belajar", belajarPi).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(ALERT_ID, n)
  }

  fun cancelAlert(context: Context) {
    context.getSystemService(NotificationManager::class.java).cancel(ALERT_ID)
  }
}
