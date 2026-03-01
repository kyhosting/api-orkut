const axios = require('axios');
const cheerio = require('cheerio');

async function sfileSearch(query, page = 1) {
  const { data } = await axios.get(`https://sfile.mobi/search.php?q=${encodeURIComponent(query)}&page=${page}`, {
    timeout: 15000,
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const $ = cheerio.load(data);
  const arr = [];
  $('div.list').each((_, el) => {
    const title = $(el).find('a').text();
    const size = $(el).text().trim().split(' (')[1];
    const link = $(el).find('a').attr('href');
    if (link) arr.push({ title, size: size?.replace(')', '') || '', link });
  });
  return arr;
}

module.exports = {
  name: "Sfile Search",
  desc: "Search sfile links",
  category: "Search",
  path: "/search/sfile?apikey=&q=",
  async run(req, res) {
    const { apikey, q } = req.query;
    if (!global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    if (!q) return res.json({ status: false, error: "Query is required" });
    try {
      const results = await sfileSearch(q);
      res.status(200).json({ status: true, result: results });
    } catch (error) {
      res.status(500).json({ status: false, error: error.message });
    }
  }
};
