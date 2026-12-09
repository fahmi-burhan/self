/**
 * Menandatangani build debug DAN rilis dengan kunci pribadi bila properti Gradle SELF_STORE_FILE ada
 * (di ~/.gradle/gradle.properties, di luar repo). Dengan kunci yang sama, build development bisa
 * dipasang menimpa build rilis tanpa menghapus aplikasi (dan datanya).
 * Tanpa properti itu (mis. mesin lain), build kembali memakai debug.keystore bawaan.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// with-personal-signing';

module.exports = function withPersonalSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;

    const block = `signingConfigs {
        ${MARK}
        if (project.hasProperty('SELF_STORE_FILE')) {
            personal {
                storeFile file(SELF_STORE_FILE)
                storePassword SELF_STORE_PASSWORD
                keyAlias SELF_KEY_ALIAS
                keyPassword SELF_KEY_PASSWORD
            }
        }`;
    if (!src.includes('signingConfigs {')) throw new Error('with-personal-signing: blok signingConfigs tidak ditemukan');
    src = src.replace('signingConfigs {', block);

    const uses = src.match(/signingConfig signingConfigs\.debug/g) ?? [];
    if (uses.length < 2) throw new Error('with-personal-signing: signingConfig debug/release tidak ditemukan');
    src = src.replace(
      /signingConfig signingConfigs\.debug/g,
      "signingConfig project.hasProperty('SELF_STORE_FILE') ? signingConfigs.personal : signingConfigs.debug",
    );

    cfg.modResults.contents = src;
    return cfg;
  });
};
