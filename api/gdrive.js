const axios = require('axios');
const cheerio = require('cheerio');

async function gdriveDownload(url) {
  // Ekstrak file ID dari berbagai format URL Google Drive
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /id=([a-zA-Z0-9_-]+)/,
    /\/d\/([a-zA-Z0-9_-]+)/,
    /^([a-zA-Z0-9_-]{25,})$/
  ];
  let fileId = null;
  for (const pat of patterns) {
    const m = url.match(pat);
    if (m) { fileId = m[1]; break; }
  }
  if (!fileId) throw new Error('URL Google Drive tidak valid');

  const directUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;

  // Cek apakah file bisa langsung didownload atau perlu konfirmasi virus scan
  const res = await axios.get(directUrl, {
    maxRedirects: 5,
    timeout: 20000,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    validateStatus: () => true
  });

  const contentType = res.headers['content-type'] || '';

  // File besar → Google minta confirm "virus scan warning"
  if (contentType.includes('text/html')) {
    const $ = cheerio.load(res.data);
    // Cari confirm token
    const confirmToken = $('input[name="confirm"]').val() ||
      res.data.match(/confirm=([0-9A-Za-z]+)/)?.[1] ||
      res.data.match(/confirm=t&amp;id=/)?.[0]?.replace('confirm=t&amp;id=', '');

    const confirmUrl = confirmToken
      ? `https://drive.google.com/uc?export=download&confirm=${confirmToken}&id=${fileId}`
      : `https://drive.google.com/uc?export=download&confirm=t&id=${fileId}`;

    const filename = $('span.uc-name-size a').text().trim() ||
      $('title').text().replace(' - Google Drive', '').trim() ||
      `gdrive_${fileId}`;

    return {
      fileId,
      filename,
      download: confirmUrl,
      directUrl: `https://drive.google.com/file/d/${fileId}/view`,
      note: 'File besar - gunakan link download di atas'
    };
  }

  // File kecil langsung bisa didownload
  const disposition = res.headers['content-disposition'] || '';
  const filename = disposition.match(/filename\*?=["']?(?:UTF-\d+''.+?|([^"';\n]+))/i)?.[1]
    || `gdrive_${fileId}`;

  return {
    fileId,
    filename: decodeURIComponent(filename),
    download: directUrl,
    directUrl: `https://drive.google.com/file/d/${fileId}/view`,
    size: res.headers['content-length'] || null,
    mimeType: contentType.split(';')[0]
  };
}

module.exports = {
  name: "Gdrive",
  desc: "Google drive downloader",
  category: "Downloader",
  path: "/download/gdrive?apikey=&url=",
  async run(req, res) {
    const { apikey, url } = req.query;
    if (!apikey || !global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    if (!url)
      return res.json({ status: false, error: "Url is required" });
    try {
      const result = await gdriveDownload(url);
      res.status(200).json({ status: true, result });
    } catch (error) {
      res.status(500).json({ status: false, error: error.message });
    }
  }
};
