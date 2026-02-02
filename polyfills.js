// Import polyfills for Node.js modules used by AWS SDK
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';

// Global polyfills
global.Buffer = require('buffer').Buffer;

// Set up process polyfill
if (typeof global.process === 'undefined') {
  global.process = require('process/browser');
}

// Set up crypto polyfill

