const path = require('path');

module.exports = {
    entry: './libp2p-chat.js',
    output: {
        filename: 'libp2p-bundle.js',
        path: path.resolve(__dirname, 'dist')
    },
    mode: 'development',
    resolve: {
        fallback: {
            "fs": false,
            "path": false,
            "crypto": false,
            "stream": false,
            "util": false,
            "dgram": false,
            "os": false,
            "buffer": require.resolve("buffer"),
            "process": require.resolve("process/browser")
        }
    },
    plugins: [
        new (require('webpack')).ProvidePlugin({
            Buffer: ['buffer', 'Buffer'],
            process: 'process/browser'
        })
    ]
};
