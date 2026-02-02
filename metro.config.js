const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add polyfills for Node.js modules
config.resolver.alias = {
  ...config.resolver.alias,
  'buffer': require.resolve('buffer'),
  'stream': require.resolve('readable-stream'),
  'util': require.resolve('util'),
  'vm': require.resolve('vm-browserify'),
};

// Add polyfill modules to resolver
config.resolver.platforms = ['native', 'web', 'ios', 'android'];

module.exports = config;
