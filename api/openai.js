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

async function askGroq(prompt, question, model) {
  const messages = [];
  if (prompt) messages.push({ role: "system", content: prompt });
  messages.push({ role: "user", content: question });
  const { data } = await axios.post("https://api.groq.com/openai/v1/chat/completions", {
    model, messages
  }, {
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${getGroqKey()}`
    },
    timeout: 30000
  });
  return data.choices?.[0]?.message?.content || "No response from model.";
}

function checkAuth(apikey, res) {
  if (!apikey || !global.apikey?.includes(apikey)) {
    res.json({ status: false, error: "Apikey invalid" });
    return false;
  }
  return true;
}

module.exports = [
  {
    name: "Grok",
    desc: "AI Grok models",
    category: "Openai",
    path: "/ai/grok?apikey=&question=",
    async run(req, res) {
      const { apikey, question } = req.query;
      if (!checkAuth(apikey, res)) return;
      if (!question) return res.json({ status: false, error: "Parameter 'question' wajib diisi" });
      try {
        const result = await askGroq("", question, "compound-beta");
        res.json({ status: true, result });
      } catch (err) { res.status(500).json({ status: false, error: err.message }); }
    }
  },
  {
    name: "Chat GPT",
    desc: "AI ChatGPT models",
    category: "Openai",
    path: "/ai/chatgpt?apikey=&question=",
    async run(req, res) {
      const { apikey, question } = req.query;
      if (!checkAuth(apikey, res)) return;
      if (!question) return res.json({ status: false, error: "Parameter 'question' wajib diisi" });
      try {
        const result = await askGroq("", question, "openai/gpt-oss-120b");
        res.json({ status: true, result });
      } catch (err) { res.status(500).json({ status: false, error: err.message }); }
    }
  },
  {
    name: "Gemini",
    desc: "AI Gemini models",
    category: "Openai",
    path: "/ai/gemini-text?apikey=&question=",
    async run(req, res) {
      const { apikey, question } = req.query;
      if (!checkAuth(apikey, res)) return;
      if (!question) return res.json({ status: false, error: "Parameter 'question' wajib diisi" });
      try {
        const result = await askGroq("Kamu adalah AI Model Gemini", question, "openai/gpt-oss-120b");
        res.json({ status: true, result });
      } catch (err) { res.status(500).json({ status: false, error: err.message }); }
    }
  },
  {
    name: "GPT Prompt",
    desc: "AI GPT dengan custom system prompt",
    category: "Openai",
    path: "/ai/gpt?apikey=&prompt=&text=",
    async run(req, res) {
      const { text, prompt, apikey } = req.query;
      if (!checkAuth(apikey, res)) return;
      if (!text) return res.json({ status: false, error: "Parameter 'text' wajib diisi" });
      try {
        const result = await askGroq(prompt || "", text, "openai/gpt-oss-120b");
        res.json({ status: true, result });
      } catch (err) { res.status(500).json({ status: false, error: err.message }); }
    }
  }
];
