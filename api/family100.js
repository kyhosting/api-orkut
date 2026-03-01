module.exports = {
  name: "Family100",
  desc: "Game Family 100 (tebak jawaban)",
  category: "Game",
  path: "/game/family100?apikey=",
  async run(req, res) {
    try {
      const { apikey } = req.query;

      // validasi apikey
      if (!apikey) {
        return res.json({ status: false, error: "Missing apikey" });
      }
      if (!global.apikey || !global.apikey?.includes(apikey)) {
        return res.json({ status: false, error: "Apikey invalid" });
      }

      // load database via require() - lebih reliable di Vercel serverless
      const data = require('../database/family100.json');

      if (!Array.isArray(data) || data.length === 0) {
        return res.json({ status: false, error: "Database kosong" });
      }

      // random soal
      const random = data[Math.floor(Math.random() * data.length)];

      res.json({
        status: true,
        game: "Family100",
        soal: random.soal,
        jumlahJawaban: random.jawaban.length
      });

    } catch (err) {
      res.json({
        status: false,
        error: err.message
      });
    }
  }
};