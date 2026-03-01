const axios = require('axios');
const cheerio = require('cheerio');

async function twitterDownload(url) {
  // Gunakan vxtwitter/fixvx API (public, reliable, no auth needed)
  const tweetId = url.match(/status\/(\d+)/)?.[1];
  if (!tweetId) throw new Error('URL Twitter/X tidak valid. Pastikan URL mengandung /status/ID');

  // Coba via vxtwitter
  try {
    const { data } = await axios.get(`https://api.vxtwitter.com/Twitter/status/${tweetId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      timeout: 15000
    });

    if (data?.media_extended?.length) {
      const medias = data.media_extended.map(m => ({
        type: m.type,
        url: m.url || m.thumbnail_url,
        thumbnail: m.thumbnail_url || null,
        width: m.size?.width || null,
        height: m.size?.height || null
      }));
      return {
        text: data.text,
        author: data.user_name,
        username: `@${data.user_screen_name}`,
        likes: data.likes,
        retweets: data.retweets,
        created_at: data.date,
        media: medias,
        url: medias[0]?.url || null
      };
    }
    throw new Error('Tidak ada media di tweet ini');
  } catch (err) {
    throw new Error(err.message || 'Gagal download dari Twitter/X');
  }
}

module.exports = {
  name: "Twitter",
  desc: "Twitter/X downloader",
  category: "Downloader",
  path: "/download/twitter?apikey=&url=",
  async run(req, res) {
    const { apikey, url } = req.query;
    if (!apikey || !global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    if (!url)
      return res.json({ status: false, error: "Url is required" });
    try {
      const result = await twitterDownload(url);
      res.status(200).json({ status: true, result });
    } catch (error) {
      res.status(500).json({ status: false, error: error.message });
    }
  }
};
