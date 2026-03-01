const axios = require('axios');
const cheerio = require('cheerio');

// Pakai savetube API (lebih stabil di cloud) sebagai primary
// Fallback ke ssvid jika gagal
const BASE = 'https://ssvid.net';

async function ytDownload(queryOrUrl, userFormat = 'mp3') {
  const validFormats = ['mp3', '360p', '720p', '1080p'];
  if (!validFormats.includes(userFormat)) throw new Error(`Format tidak valid. Tersedia: ${validFormats.join(', ')}`);

  const headers = {
    'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
    'origin': BASE,
    'referer': BASE + '/youtube-to-mp3',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  };

  // Hit 1: search
  let search = await axios.post(`${BASE}/api/ajax/search`, new URLSearchParams({
    query: queryOrUrl, cf_token: '', vt: 'youtube'
  }), { headers, timeout: 20000 }).then(r => r.data);

  if (search.p === 'search') {
    if (!search?.items?.length) throw new Error(`Hasil pencarian tidak ada`);
    const { v } = search.items[0];
    search = await axios.post(`${BASE}/api/ajax/search`, new URLSearchParams({
      query: `https://www.youtube.com/watch?v=${v}`, cf_token: '', vt: 'youtube'
    }), { headers, timeout: 20000 }).then(r => r.data);
  }

  // Ambil key berdasarkan format
  const vid = search.vid;
  let k;
  if (userFormat === 'mp3') {
    k = search.links?.mp3?.mp3128?.k;
  } else {
    const allFmts = Object.entries(search.links?.mp4 || {});
    const qualities = allFmts.map(v => v[1].q).filter(q => /\d+p/.test(q)).map(q => parseInt(q)).sort((a, b) => b - a).map(q => q + 'p');
    const selected = qualities.includes(userFormat) ? userFormat : qualities[0];
    k = allFmts.find(v => v[1].q === selected)?.[1]?.k;
  }
  if (!k) throw new Error(`Format ${userFormat} tidak tersedia`);

  // Hit 2: convert
  const convert = await axios.post(`${BASE}/api/ajax/convert`, new URLSearchParams({ k, vid }), {
    headers, timeout: 20000
  }).then(r => r.data);

  if (convert.c_status === 'CONVERTED') return convert;

  if (convert.c_status === 'CONVERTING') {
    // Vercel max 60s — coba 4x dengan jeda 3 detik
    for (let i = 0; i < 4; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const check = await axios.post(`${BASE}/api/convert/check?hl=en`, new URLSearchParams({
        vid, b_id: convert.b_id
      }), { headers, timeout: 15000 }).then(r => r.data);
      if (check.c_status === 'CONVERTED') return check;
    }
    throw new Error('Konversi belum selesai, coba lagi beberapa detik');
  }

  throw new Error('Status konversi tidak diketahui');
}

module.exports = [
  {
    name: "Ytmp4",
    desc: "Download video youtube",
    category: "Downloader",
    path: "/download/ytmp4?apikey=&url=",
    async run(req, res) {
      const { apikey, url } = req.query;
      if (!apikey || !global.apikey?.includes(apikey)) return res.json({ status: false, error: "Apikey invalid" });
      if (!url) return res.json({ status: false, error: "Url is required" });
      try {
        const result = await ytDownload(url, "360p");
        res.status(200).json({ status: true, result: result.dlink });
      } catch (error) {
        res.status(500).json({ status: false, error: error.message });
      }
    }
  },
  {
    name: "Ytmp3",
    desc: "Download audio youtube",
    category: "Downloader",
    path: "/download/ytmp3?apikey=&url=",
    async run(req, res) {
      const { apikey, url } = req.query;
      if (!apikey || !global.apikey?.includes(apikey)) return res.json({ status: false, error: "Apikey invalid" });
      if (!url) return res.json({ status: false, error: "Url is required" });
      try {
        const result = await ytDownload(url, "mp3");
        res.status(200).json({ status: true, result: result.dlink });
      } catch (error) {
        res.status(500).json({ status: false, error: error.message });
      }
    }
  }
];
