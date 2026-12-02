/**
 * Config plugin: tulis android/local.properties setiap prebuild (hanya di Windows).
 *
 * Alasan (lihat CLAUDE.md "Lingkungan build Windows"):
 * - sdk.dir harus path tanpa spasi (junction C:\Android\Sdk), karena NDK gagal di path ber-spasi.
 * - cmake.dir harus CMake 3.31.x, karena ninja di CMake 3.22.1 tidak mendukung path > 260 karakter.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

function pickCmake(sdkDir) {
  const dir = path.join(sdkDir, 'cmake');
  if (!fs.existsSync(dir)) return null;
  const versions = fs
    .readdirSync(dir)
    .filter((v) => /^3\.(\d+)\.\d+$/.test(v) && Number(v.split('.')[1]) >= 31)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return versions.length ? path.join(dir, versions[versions.length - 1]) : null;
}

const escape = (p) => p.replace(/\\/g, '\\\\').replace(/:/g, '\\:');

module.exports = function withWindowsLocalProperties(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      if (process.platform !== 'win32') return cfg;
      const sdkDir = process.env.ANDROID_HOME;
      if (!sdkDir || /\s/.test(sdkDir)) {
        console.warn('[with-windows-local-properties] ANDROID_HOME kosong atau ber-spasi; local.properties tidak ditulis.');
        return cfg;
      }
      const lines = [`sdk.dir=${escape(sdkDir)}`];
      const cmake = pickCmake(sdkDir);
      if (cmake) lines.push(`cmake.dir=${escape(cmake)}`);
      else console.warn('[with-windows-local-properties] CMake 3.31+ tidak ditemukan di SDK.');
      fs.writeFileSync(path.join(cfg.modRequest.platformProjectRoot, 'local.properties'), lines.join('\n') + '\n');
      return cfg;
    },
  ]);
};
