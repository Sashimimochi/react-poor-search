const path = require('path');
const CopyPlugin = require('copy-webpack-plugin');
// デモ用HTMLをdistへコピーする設定
const copyPlugin = new CopyPlugin({
    patterns: [
        { from: path.join(__dirname, 'examples/src/index.html'), to: './index.html' }
    ]
});
module.exports = {
    // 依存関係解決の起点となる資産を指定します。
    entry: path.join(__dirname, 'examples/src/index.js'),
    // Babelのトランスパイル対象資産を指定します。
    module: {
        rules: [
            {
                test: /\.(js|jsx)/,
                use: 'babel-loader',
                exclude: /node_modules/
            },
            {
                test: /\.css$/,
                use: ["style-loader", "css-loader"]
            }
        ]
    },
    output: {
        path: path.join(__dirname, "examples/dist"),
        filename: "bundle.js"
    },
    plugins: [copyPlugin],
    resolve: {
        extensions: ['.js', '.jsx']
    },
    // 開発用Webサーバのポートを指定します。
    devServer: {
        port: 3001
    }
}
