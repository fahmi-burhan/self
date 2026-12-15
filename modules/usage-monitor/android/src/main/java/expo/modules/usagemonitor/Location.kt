package expo.modules.usagemonitor

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.location.LocationRequest
import android.os.Build
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lokasi & tempat (PRD §5.12), menumpang foreground service pemantau (tipe `location` ditambahkan
 * saat fitur aktif dan izinnya lengkap), jadi tidak ada notifikasi tetap kedua.
 *
 * Sumber titik (keputusan pemilik 2026-12-15, opsi "pembaruan berkala"):
 * - pembaruan berkala: tiap 5 menit, hanya bila pindah ≥ 100 m, mode seimbang (Wi-Fi/sel; Android memilih)
 * - pasif: lokasi yang diminta aplikasi lain (tanpa biaya baterai tambahan)
 * - satu titik saat layar dinyalakan (maks 1× per 10 menit)
 *
 * Titik masuk ke antrean kejadian ("loc") lalu ke database di HP. Koordinat tidak pernah ditulis ke log,
 * tidak tampil di notifikasi, dan tidak dikirim ke mana pun.
 */
internal object LocationTracker {
  private const val INTERVAL_MS = 5 * 60_000L
  private const val MIN_DISTANCE_M = 100f
  private const val PASSIVE_MIN_MS = 60_000L
  private const val PASSIVE_MIN_M = 50f
  private const val SCREEN_FIX_EVERY_MS = 10 * 60_000L
  /** Titik lebih rapat dari ini (waktu dan jarak) dianggap sama. */
  private const val DEDUPE_MS = 60_000L
  private const val DEDUPE_M = 30f
  private const val MAX_ACCURACY_M = 200f

  private var active: LocationListener? = null
  private var passive: LocationListener? = null

  private fun prefs(context: Context) = context.getSharedPreferences("location", Context.MODE_PRIVATE)

  fun isEnabled(context: Context) = prefs(context).getBoolean("enabled", false)

  fun setEnabled(context: Context, on: Boolean) {
    prefs(context).edit().putBoolean("enabled", on).apply()
  }

  private fun granted(context: Context, perm: String) = context.checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED

  fun hasFine(context: Context) = granted(context, Manifest.permission.ACCESS_FINE_LOCATION)

  fun hasBackground(context: Context) = Build.VERSION.SDK_INT < 29 || granted(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION)

  /** Fitur nyala dan izin lengkap: service boleh memakai tipe `location`. */
  fun shouldRun(context: Context) = isEnabled(context) && hasFine(context) && hasBackground(context)

  val running get() = active != null

  private fun provider(lm: LocationManager): String? = when {
    Build.VERSION.SDK_INT >= 31 && lm.hasProvider(LocationManager.FUSED_PROVIDER) -> LocationManager.FUSED_PROVIDER
    lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
    lm.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
    else -> null
  }

  /** Dipanggil service setiap onStartCommand: mulai atau hentikan sesuai pengaturan. */
  @Suppress("MissingPermission")
  fun sync(context: Context) {
    val app = context.applicationContext
    if (!shouldRun(app)) {
      stop(app)
      return
    }
    if (active != null) return
    val lm = app.getSystemService(LocationManager::class.java)
    val p = provider(lm)
    if (p == null) {
      MonitorLog.append(app, "LOC tidak ada penyedia lokasi (layanan lokasi mati?)")
      return
    }
    try {
      val a = LocationListener { loc -> record(app, loc) }
      if (Build.VERSION.SDK_INT >= 31) {
        val req = LocationRequest.Builder(INTERVAL_MS)
          .setQuality(LocationRequest.QUALITY_BALANCED_POWER_ACCURACY)
          .setMinUpdateDistanceMeters(MIN_DISTANCE_M)
          .setMinUpdateIntervalMillis(PASSIVE_MIN_MS)
          .build()
        lm.requestLocationUpdates(p, req, app.mainExecutor, a)
      } else {
        lm.requestLocationUpdates(p, INTERVAL_MS, MIN_DISTANCE_M, a, Looper.getMainLooper())
      }
      active = a
      val pa = LocationListener { loc -> record(app, loc) }
      lm.requestLocationUpdates(LocationManager.PASSIVE_PROVIDER, PASSIVE_MIN_MS, PASSIVE_MIN_M, pa, Looper.getMainLooper())
      passive = pa
      MonitorLog.append(app, "LOC mulai ($p)")
      fixNow(app) {}
    } catch (e: Exception) {
      MonitorLog.append(app, "ERROR loc-start ${e.javaClass.simpleName}")
      stop(app)
    }
  }

  fun stop(context: Context) {
    val lm = context.applicationContext.getSystemService(LocationManager::class.java)
    active?.let { lm.removeUpdates(it) }
    passive?.let { lm.removeUpdates(it) }
    if (active != null) MonitorLog.append(context, "LOC berhenti")
    active = null
    passive = null
  }

  /** Layar dinyalakan: satu titik, paling sering sekali per 10 menit. */
  fun onScreenOn(context: Context, at: Long) {
    if (active == null) return
    val p = prefs(context)
    if (at - p.getLong("screenFixAt", 0L) < SCREEN_FIX_EVERY_MS) return
    p.edit().putLong("screenFixAt", at).apply()
    fixNow(context) {}
  }

  /** Satu titik sekarang (Android 11+); callback menerima null bila gagal. */
  @Suppress("MissingPermission")
  fun fixNow(context: Context, cb: (Location?) -> Unit) {
    val app = context.applicationContext
    if (!hasFine(app) || Build.VERSION.SDK_INT < 30) return cb(null)
    val lm = app.getSystemService(LocationManager::class.java)
    val p = provider(lm) ?: return cb(null)
    try {
      lm.getCurrentLocation(p, null, app.mainExecutor) { loc ->
        if (loc != null) record(app, loc)
        cb(loc)
      }
    } catch (e: Exception) {
      MonitorLog.append(app, "ERROR loc-fix ${e.javaClass.simpleName}")
      cb(null)
    }
  }

  private fun record(context: Context, loc: Location) {
    if (!isEnabled(context)) return
    if (loc.hasAccuracy() && loc.accuracy > MAX_ACCURACY_M) return
    val p = prefs(context)
    val lastAt = p.getLong("lastAt", 0L)
    if (lastAt > 0L) {
      val d = FloatArray(1)
      Location.distanceBetween(p.dbl("lastLat"), p.dbl("lastLng"), loc.latitude, loc.longitude, d)
      if (loc.time - lastAt < DEDUPE_MS && d[0] < DEDUPE_M) return
    }
    if (loc.time < lastAt) return
    val acc = if (loc.hasAccuracy()) loc.accuracy else 100f
    p.edit()
      .putLong("lastAt", loc.time)
      .putLong("lastLat", java.lang.Double.doubleToRawLongBits(loc.latitude))
      .putLong("lastLng", java.lang.Double.doubleToRawLongBits(loc.longitude))
      .putFloat("lastAcc", acc)
      .apply()
    EventQueue.append(
      context,
      JSONObject()
        .put("type", "loc")
        .put("at", loc.time)
        .put("lat", Math.round(loc.latitude * 1e5) / 1e5)
        .put("lng", Math.round(loc.longitude * 1e5) / 1e5)
        .put("acc", Math.round(acc).toDouble()),
    )
    PrayerAlarm.onLocation(context, atMosque(context, loc.latitude, loc.longitude, acc))
  }

  /** Daftar masjid yang ditandai (koordinat + radius), dikirim aplikasi lewat setPlaces. Nama tidak disimpan di sini. */
  fun setPlaces(context: Context, json: String) {
    prefs(context).edit().putString("places", json).apply()
  }

  private fun atMosque(context: Context, lat: Double, lng: Double, acc: Float): Boolean {
    val arr = try { JSONArray(prefs(context).getString("places", "[]")) } catch (e: Exception) { JSONArray() }
    val d = FloatArray(1)
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      if (o.optString("kind") != "masjid") continue
      Location.distanceBetween(lat, lng, o.getDouble("lat"), o.getDouble("lng"), d)
      if (d[0] <= o.getDouble("radius") + minOf(acc, 50f)) return true
    }
    return false
  }

  /** Titik terakhir masih segar (≤ maxAgeMs) dan berada di masjid yang ditandai. */
  fun recentlyAtMosque(context: Context, maxAgeMs: Long): Boolean {
    val p = prefs(context)
    val at = p.getLong("lastAt", 0L)
    if (!isEnabled(context) || at == 0L || System.currentTimeMillis() - at > maxAgeMs) return false
    return atMosque(context, p.dbl("lastLat"), p.dbl("lastLng"), p.getFloat("lastAcc", 100f))
  }

  private fun android.content.SharedPreferences.dbl(key: String) = java.lang.Double.longBitsToDouble(getLong(key, 0L))
}
