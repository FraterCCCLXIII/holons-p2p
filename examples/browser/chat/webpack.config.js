const path = require('path');

module.exports = {
  entry: './chat.js',
  output: {
    filename: 'bundle.js',
    path: path.resolve(__dirname, 'dist'),
  },
  mode: 'development',
  resolve: {
    fallback: {
      "crypto": false,
      "fs": false,
      "path": false,
      "os": false,
      "stream": false,
      "util": false,
      "buffer": false,
      "process": false
    }
  },
  experiments: {
    topLevelAwait: true
  }
};
