const express = require('express');
const chalk = require('chalk');
const axios = require('axios');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────
app.enable('trust proxy');
app.set('json spaces', 2);
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'assets')));
app.use(cors());

// ─── Global Helpers ───────────────────────────────────────────
global.getBuffer = async (url, options = {}) => {
  const res = await axios({
    method: 'get',
    url,
    headers: { 'DNT': 1, 'Upgrade-Insecure-Request': 1 },
    ...options,
    responseType: 'arraybuffer'
  });
  return res.data;
};

global.fetchJson = async (url, options = {}) => {
  const res = await axios({
    method: 'GET',
    url,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    ...options
  });
  return res.data;
};

// FIX: APIKEY selalu array, tidak pernah null — mencegah crash di semua API handler
global.apikey = (() => {
  const raw = process.env.APIKEY;
  if (!raw) {
    console.warn(chalk.yellow('⚠ APIKEY tidak ditemukan di .env!'));
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [raw];
  }
})();

global.totalreq = 0;

// ─── Settings ─────────────────────────────────────────────────
const settings = {
  creatorName: 'KIKI',
  apiTitle: 'KIKI OFFICIAL',
  channelLink: 'https://t.me/kifzlofficial',
  githubLink: 'https://github.com/kyhosting',
  contactLink: 'https://t.me/kifzlofficial'
};

// ─── Global JSON Response Wrapper ────────────────────────────
app.use((req, res, next) => {
  global.totalreq += 1;
  const originalJson = res.json;
  res.json = function (data) {
    if (typeof data === 'object' && req.path !== '/endpoints' && req.path !== '/set') {
      return originalJson.call(this, { creator: settings.creatorName, ...data });
    }
    return originalJson.call(this, data);
  };
  next();
});

app.get('/set', (req, res) => res.json(settings));

// ─── Static Route Loader (Vercel-compatible) ──────────────────
// fs.readdirSync tidak reliable di Vercel serverless, gunakan static import
const API_FILES = [
  'Spotify', 'brat', 'bratvid', 'bstation-search', 'capcut', 'cekewallet',
  'emojimix', 'emojitogif', 'facebook', 'family100', 'ffstalk', 'gdrive',
  'gemini', 'gimage', 'gitclone', 'github-stalk', 'instagram', 'npm-search',
  'npm-stalk', 'ocr', 'openai', 'orderkuota', 'pinterest', 'pinterestdl',
  'playstore-search', 'random-nsfw', 'random-waifu', 'remini', 'sfile-search',
  'snackvidio', 'ssweb', 'tiktok', 'tiktok-search', 'tiktok-stalk', 'tinyurl',
  'toghibli', 'tohitam', 'tts', 'twitter', 'upscale', 'videy', 'xnxx',
  'youtube', 'youtube2', 'yt-search'
];

let totalRoutes = 0;
let rawEndpoints = {};

API_FILES.forEach(file => {
  try {
    const routes = require(`./api/${file}`);
    const handlers = Array.isArray(routes) ? routes : [routes];
    handlers.forEach(route => {
      const { name, desc, category, path: routePath, run } = route;
      if (name && desc && category && routePath && typeof run === 'function') {
        const cleanPath = routePath.split('?')[0];
        app.get(cleanPath, run);
        if (!rawEndpoints[category]) rawEndpoints[category] = [];
        rawEndpoints[category].push({ name, desc, path: routePath });
        totalRoutes++;
        console.log(chalk.hex('#55efc4')('✔ ') + chalk.hex('#ffeaa7')(cleanPath));
      } else {
        console.warn(chalk.yellow(` ⚠ Skipped invalid route in ${file}.js`));
      }
    });
  } catch (err) {
    console.error(chalk.red(` ❌ Error loading ${file}.js: ${err.message}`));
  }
});

const endpoints = Object.keys(rawEndpoints)
  .sort((a, b) => a.localeCompare(b))
  .reduce((sorted, cat) => {
    sorted[cat] = rawEndpoints[cat].sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, {});

app.get('/endpoints', (req, res) => res.json(endpoints));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/docs', (req, res) => res.sendFile(path.join(__dirname, 'docs.html')));

// FIX: 404 handler
app.use((req, res) => res.status(404).json({ status: false, error: 'Endpoint not found' }));

// FIX: Global error handler — server tidak crash karena unhandled error
app.use((err, req, res, next) => {
  console.error(chalk.red('❌ Error:'), err.message);
  res.status(500).json({ status: false, error: 'Internal server error' });
});

// FIX: Vercel tidak perlu app.listen(), hanya local dev yang perlu
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(chalk.hex('#55efc4')(`\n✅ Server: http://0.0.0.0:${PORT}`));
    console.log(chalk.hex('#ffeaa7')(`📦 Routes: ${totalRoutes} | 🔑 Keys: ${global.apikey.length}\n`));
  });
} else {
  console.log(chalk.hex('#55efc4')(`\n✅ Vercel Serverless Ready`));
  console.log(chalk.hex('#ffeaa7')(`📦 Routes: ${totalRoutes} | 🔑 Keys: ${global.apikey.length}\n`));
}

module.exports = app;
