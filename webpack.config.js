const path = require('path');
const Dotenv = require('dotenv-webpack');

module.exports = {
  entry: {
    app: './js/app.js',
    'env-config': './js/env-config.js',
    'marketing-site': './js/marketing-site.js',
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
    port: 8081,
    open: true,
    hot: true,
    proxy: [
      {
        context: ['/api'],
        target: 'http://localhost:8080',
      },
    ],
    historyApiFallback: {
      rewrites: [
        { from: /^\/$/, to: '/index.html' },
        { from: /^\/index$/, to: '/index.html' },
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
    new Dotenv({ systemvars: true, silent: true }),
  ],
  resolve: {
    extensions: ['.js']
  }
};