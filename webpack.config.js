const path = require('path');
const Dotenv = require('dotenv-webpack');

module.exports = {
  entry: {
    app: './js/app.js',
    'env-config': './js/env-config.js',
    'supabase-runtime': './js/supabase-runtime.js'
  },
  mode: 'development',
  devtool: 'source-map',
  output: {
    filename: '[name].bundle.js',
    path: path.resolve(__dirname, 'dist'),
    publicPath: '/dist/',
    clean: true,
  },
  devServer: {
    static: [
      { directory: path.join(__dirname, 'html'), publicPath: '/' },
      { directory: path.join(__dirname, 'css'), publicPath: '/css' },
      { directory: path.join(__dirname, 'js'), publicPath: '/js' },
      { directory: path.join(__dirname, 'images'), publicPath: '/images' },
    ],
    port: 8080,
    open: true,
    hot: true,
    historyApiFallback: {
      rewrites: [
        { from: /^\/$/, to: '/dashboard.html' },
        { from: /^\/index$/, to: '/dashboard.html' },
      ],
    },
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        }
      }
    ]
  },
  plugins: [
    new Dotenv(),
  ],
  resolve: {
    extensions: ['.js']
  }
};