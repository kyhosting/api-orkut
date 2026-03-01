const axios = require('axios');

async function gitClone(urls) {
  const regex = /(?:https|git)(?:\/\/|@)github\.com[\/:]([^\/:]+)\/(.+)/i;
  let [, user, repo] = urls.match(regex) || [];
  if (!user || !repo) throw new Error("Invalid GitHub URL format");
  repo = repo.replace(/\.git$/, '');
  const url = `https://api.github.com/repos/${user}/${repo}/zipball`;
  const { headers } = await axios.head(url, { timeout: 15000, maxRedirects: 5 });
  const filename = headers['content-disposition']?.match(/filename=(.+)/)?.[1] || `${repo}.zip`;
  return {
    download: url,
    filename,
    mimetype: headers['content-type'] || 'application/zip'
  };
}

module.exports = [{
  name: "Gitclone",
  desc: "Clone github repositori",
  category: "Downloader",
  path: "/download/github?apikey=&url=",
  async run(req, res) {
    const { apikey, url } = req.query;
    if (!apikey || !global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    if (!url)
      return res.json({ status: false, error: "Url is required" });
    try {
      const results = await gitClone(url);
      res.status(200).json({ status: true, result: results });
    } catch (error) {
      res.status(500).json({ status: false, error: error.message });
    }
  }
}];
