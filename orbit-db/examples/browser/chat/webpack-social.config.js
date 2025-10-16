const path = require('path');

module.exports = {
    entry: './social-network.js',
    output: {
        filename: 'social-bundle.js',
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
