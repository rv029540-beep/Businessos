const path = require('path');
const webpack = require('webpack');
require('dotenv').config({ quiet: true });

const { getPublicSupabaseKey } = require('./lib/public-supabase-key');

const publicSupabaseConfig = {
  SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://your-project-ref.supabase.co',
  SUPABASE_ANON_KEY: getPublicSupabaseKey(process.env) || 'your-publishable-key'
};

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
    new webpack.DefinePlugin({
      __PUBLIC_SUPABASE_CONFIG__: JSON.stringify(publicSupabaseConfig)
    })
  ],
  resolve: {
    extensions: ['.js']
  }
};