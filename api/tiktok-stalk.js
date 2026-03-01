const axios = require('axios');
const cheerio = require('cheerio');

// TikTok block direct scraping dari cloud IP.
// Solusi: pakai API pihak ketiga (tikwm.com) yang sudah handle ini
async function tiktokStalk(username) {
  // Bersihkan @ jika ada
  const user = username.replace(/^@/, '');

  // Coba via tikwm API
  try {
    const { data } = await axios.get(`https://tikwm.com/api/user/info?unique_id=${encodeURIComponent(user)}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://tikwm.com/'
      },
      timeout: 15000
    });

    if (data?.code === 0 && data?.data?.user) {
      const u = data.data.user;
      const s = data.data.stats;
      return {
        id: u.id,
        uniqueId: u.uniqueId,
        nickname: u.nickname,
        avatar: u.avatarLarger || u.avatarMedium,
        verified: u.verified,
        signature: u.signature,
        region: u.region || null,
        following: s?.followingCount ?? 0,
        followers: s?.followerCount ?? 0,
        likes: s?.heartCount ?? s?.heart ?? 0,
        videos: s?.videoCount ?? 0,
        privateAccount: u.privateAccount
      };
    }
    throw new Error(data?.msg || 'User tidak ditemukan');
  } catch (err) {
    throw new Error(err.message || 'Gagal mengambil data TikTok');
  }
}

module.exports = {
  name: "Tiktok Stalk",
  desc: "Stalking tiktok username",
  category: "Stalker",
  path: "/stalk/tiktok?apikey=&username=",
  async run(req, res) {
    const { apikey, username } = req.query;
    if (!apikey || !global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    if (!username)
      return res.json({ status: false, error: "Username is required" });
    try {
      const result = await tiktokStalk(username);
      res.status(200).json({ status: true, result });
    } catch (err) {
      res.status(500).json({ status: false, error: err.message });
    }
  }
};
