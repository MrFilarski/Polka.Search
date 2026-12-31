const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// lib/calendar.ts jest wspólny ze stroną
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../lib')];
module.exports = config;
