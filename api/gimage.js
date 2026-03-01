const axios = require('axios');

async function googleSearchImage(query) {
  if (!query) throw new Error('kata pencarian tidak boleh kosong');
  const params = new URLSearchParams({
    as_st: 'y', as_q: query, as_epq: '', as_oq: '', as_eq: '',
    imgsz: 'l', imgar: '', imgcolor: '', imgtype: 'jpg',
    cr: '', as_sitesearch: '', as_filetype: '', tbs: '', udm: '2'
  });
  const { data: html } = await axios.get('https://www.google.com/search?' + params.toString(), {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36' },
    timeout: 15000
  });
  const match = html.match(/var m=(.*?);var a=m/)?.[1] || null;
  if (!match) throw new Error('no match found!');
  const json = JSON.parse(match);
  const images = Object.entries(json)
    .filter(v => v[1]?.[1]?.[3]?.[0])
    .map(v => ({
      title: v[1]?.[1]?.[25]?.[2003]?.[3] || null,
      imageUrl: v[1][1][3][0] || null,
      height: v[1][1][3][1] || null,
      width: v[1][1][3][2] || null,
      imageSize: v[1]?.[1]?.[25]?.[2000]?.[2] || null,
      referer: v[1]?.[1]?.[25]?.[2003]?.[2] || null,
    }));
  if (!images.length) throw new Error(`hasil pencarian ${query} kosong.`);
  images.pop();
  return { total: images.length, images };
}

module.exports = {
  name: "Gimage",
  desc: "Search google image",
  category: "Search",
  path: "/search/gimage?apikey=&q=",
  async run(req, res) {
    const { apikey, q } = req.query;
    if (!global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    if (!q)
      return res.json({ status: false, error: "Query is required" });
    try {
      const results = await googleSearchImage(q);
      res.status(200).json({ status: true, result: results });
    } catch (error) {
      res.status(500).json({ status: false, error: error.message });
    }
  }
};
