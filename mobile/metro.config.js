const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Kalendarz, motywy i lista aplikacji (../lib) są wspólne ze stroną
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../lib')];
module.exports = config;
