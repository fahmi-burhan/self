package expo.modules.usagemonitor

import android.app.Activity
import android.content.Intent
import android.media.AudioManager
import android.os.Bundle
import android.view.KeyEvent

/**
 * Activity tak terlihat untuk tombol "Berhenti" di teguran:
 * menjeda pemutaran media (seperti tombol pause di headset), membuka home screen, lalu selesai.
 * Android tidak mengizinkan aplikasi menutup jendela aplikasi lain, jadi jendela kecil (PiP)
 * tetap harus ditutup pengguna, tapi videonya berhenti.
 */
class StopActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val audio = getSystemService(AudioManager::class.java)
    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PAUSE))
    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PAUSE))
    MonitorLog.append(this, "ACTION berhenti (media dijeda, ke home screen)")
    Notifs.cancel(this, Notifs.ALERT_ID)
    startActivity(
      Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )
    finish()
  }
}
