const axios = require('axios');

const GROQ_KEYS = (() => {
  const raw = process.env.GROQ_API_KEYS;
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return [raw]; }
})();

function getGroqKey() {
  if (!GROQ_KEYS.length) throw new Error("GROQ_API_KEYS tidak dikonfigurasi di .env");
  return GROQ_KEYS[Math.floor(Math.random() * GROQ_KEYS.length)];
}

async function askGroqWithImage(prompt, imageUrl, model = "meta-llama/llama-4-scout-17b-16e-instruct") {
  const { data } = await axios.post("https://api.groq.com/openai/v1/chat/completions", {
    model,
    messages: [{
      role: "user",
      content: [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: imageUrl } }
      ]
    }],
    temperature: 1,
    max_completion_tokens: 1024
  }, {
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${getGroqKey()}`
    },
    timeout: 30000
  });
  return data.choices?.[0]?.message?.content || "No response from model.";
}

module.exports = {
  name: "Ai With Image",
  desc: "AI dengan input gambar",
  category: "Openai",
  path: "/ai/gemini?apikey=&prompt=&imageUrl=",
  async run(req, res) {
    const { prompt, imageUrl, apikey } = req.query;
    if (!prompt) return res.json({ status: false, error: "Prompt wajib diisi" });
    if (!imageUrl) return res.json({ status: false, error: "imageUrl wajib diisi" });
    if (!apikey || !global.apikey?.includes(apikey))
      return res.json({ status: false, error: "Apikey invalid" });
    try {
      const result = await askGroqWithImage(prompt, imageUrl);
      res.json({ status: true, result });
    } catch (err) {
      res.status(500).json({ status: false, error: err.message });
    }
  }
};
