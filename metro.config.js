const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
// Migration Drizzle (.sql) ikut dibundel.
config.resolver.sourceExts.push('sql');
// Folder server/ (Express, rekap berita) punya node_modules sendiri dan tidak boleh ikut dibundel ke APK.
const serverDir = path.resolve(__dirname, 'server').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\\|\//g, '[\\\\/]');
config.resolver.blockList = [...[].concat(config.resolver.blockList ?? []), new RegExp(`^${serverDir}[\\\\/].*`)];

module.exports = withNativeWind(config, { input: './global.css' });
