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
  const val ASK_ID = 4103
  private const val CH_STATUS = "monitor_status"
  private const val CH_ALERT = "monitor_alert"

  const val ACTION_INTENT = "expo.modules.usagemonitor.ACTION_INTENT"
  const val ACTION_SNOOZE = "expo.modules.usagemonitor.ACTION_SNOOZE"
  const val EXTRA_INTENT = "intent"
  const val EXTRA_PKG = "pkg"
  const val EXTRA_START = "start"
  const val EXTRA_LABEL = "label"

  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = context.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(NotificationChannel(CH_STATUS, "Status pemantauan", NotificationManager.IMPORTANCE_LOW))
    nm.createNotificationChannel(NotificationChannel(CH_ALERT, "Niat dan teguran", NotificationManager.IMPORTANCE_HIGH))
  }

  @Suppress("DEPRECATION")
  private fun builder(context: Context, channel: String): Notification.Builder =
    if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, channel) else Notification.Builder(context)

  private fun openApp(context: Context): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(context, 0, launch, FLAGS)
  }

  /** PendingIntent tombol niat. requestCode harus beda per tombol, kalau tidak extra saling menimpa. */
  private fun intentAction(context: Context, code: Int, intent: String, pkg: String, start: Long, label: String): PendingIntent {
    val i = Intent(context, ActionReceiver::class.java)
      .setAction(ACTION_INTENT)
      .putExtra(EXTRA_INTENT, intent)
      .putExtra(EXTRA_PKG, pkg)
      .putExtra(EXTRA_START, start)
      .putExtra(EXTRA_LABEL, label)
    return PendingIntent.getBroadcast(context, code, i, FLAGS)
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

  /** Pertanyaan niat: "YouTube untuk apa?" → Belajar · Hiburan · Lainnya. */
  @Suppress("DEPRECATION")
  fun askIntent(context: Context, label: String, pkg: String, start: Long, minutes: Long) {
    val n = builder(context, CH_ALERT)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("$label sudah $minutes menit")
      .setContentText("Sesi ini untuk apa?")
      .setAutoCancel(true)
      .setContentIntent(openApp(context))
      .addAction(Notification.Action.Builder(null, "Belajar", intentAction(context, 10, "belajar", pkg, start, label)).build())
      .addAction(Notification.Action.Builder(null, "Hiburan", intentAction(context, 11, "hiburan", pkg, start, label)).build())
      .addAction(Notification.Action.Builder(null, "Lainnya", intentAction(context, 12, "lainnya", pkg, start, label)).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(ASK_ID, n)
  }

  /** Teguran hiburan: Berhenti · 5 menit lagi · Ternyata belajar. */
  @Suppress("DEPRECATION")
  fun alert(context: Context, label: String, pkg: String, start: Long, minutes: Long) {
    val stop = Intent(context, StopActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val stopPi = PendingIntent.getActivity(context, 1, stop, FLAGS)
    val snooze = PendingIntent.getBroadcast(context, 20, Intent(context, ActionReceiver::class.java).setAction(ACTION_SNOOZE), FLAGS)

    val n = builder(context, CH_ALERT)
      .setSmallIcon(android.R.drawable.ic_popup_reminder)
      .setContentTitle("Sudah $minutes menit hiburan di $label")
      .setContentText("Lanjut atau berhenti?")
      .setAutoCancel(true)
      .setContentIntent(openApp(context))
      .addAction(Notification.Action.Builder(null, "Berhenti", stopPi).build())
      .addAction(Notification.Action.Builder(null, "5 menit lagi", snooze).build())
      .addAction(Notification.Action.Builder(null, "Ternyata belajar", intentAction(context, 21, "belajar", pkg, start, label)).build())
      .build()
    context.getSystemService(NotificationManager::class.java).notify(ALERT_ID, n)
  }

  fun cancel(context: Context, id: Int) {
    context.getSystemService(NotificationManager::class.java).cancel(id)
  }
}
