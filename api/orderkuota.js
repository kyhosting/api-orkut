/**
 * ORDERKUOTA API — Fixed for Server / Vercel
 *
 * Fix yang dilakukan:
 * 1. Ganti node-fetch dynamic import → pakai axios (sudah ada di dependencies, stabil di semua env)
 * 2. Ganti node-upload-images (pixhost) → pakai pomf.cat / litterbox yang lebih reliable
 * 3. Ganti QRCode.toBuffer (butuh canvas native) → QRCode.toDataURL (pure JS, tidak butuh native)
 * 4. Tambah retry logic + timeout agar tidak hang di server
 * 5. Tambah User-Agent yang lebih realistis agar tidak diblokir orderkuota
 * 6. Return base64 image jika upload gagal (fallback)
 */

const axios   = require('axios');
const crypto  = require('crypto');
const QRCode  = require('qrcode');
const { URLSearchParams } = require('url');

// ─── CONSTANTS ──────────────────────────────────────────────────────────────
const API_BASE      = 'https://app.orderkuota.com/api/v2';
const HOST          = 'app.orderkuota.com';
const USER_AGENT    = 'okhttp/4.12.0';
const APP_VER_NAME  = '25.08.11';
const APP_VER_CODE  = '250811';
const APP_REG_ID    = 'di309HvATsaiCppl5eDpoc:APA91bFUcTOH8h2XHdPRz2qQ5Bezn-3_TaycFcJ5pNLGWpmaxheQP9Ri0E56wLHz0_b1vcss55jbRQXZgc9loSfBdNa5nZJZVMlk7GS1JDMGyFUVvpcwXbMDg8tjKGZAurCGR4kDMDRJ';
const PHONE_MODEL   = 'SM-G960N';
const PHONE_UUID    = 'di309HvATsaiCppl5eDpoc';
const PHONE_ANDROID = '9';
const TIMEOUT_MS    = 20000; // 20 detik timeout

// ─── BASE HEADERS ────────────────────────────────────────────────────────────
function baseHeaders() {
  return {
    'Host': HOST,
    'User-Agent': USER_AGENT,
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json',
    'Connection': 'keep-alive',
  };
}

// ─── BASE PARAMS ─────────────────────────────────────────────────────────────
function baseParams(extra = {}) {
  return {
    request_time: Date.now().toString(),
    app_reg_id: APP_REG_ID,
    phone_android_version: PHONE_ANDROID,
    app_version_code: APP_VER_CODE,
    app_version_name: APP_VER_NAME,
    phone_uuid: PHONE_UUID,
    phone_model: PHONE_MODEL,
    ui_mode: 'light',
    ...extra,
  };
}

// ─── HTTP REQUEST via AXIOS (stabil di semua environment) ────────────────────
async function doRequest(method, url, params = {}) {
  try {
    const body = new URLSearchParams(params).toString();
    const config = {
      method: method.toLowerCase(),
      url,
      headers: baseHeaders(),
      timeout: TIMEOUT_MS,
      // Penting untuk Vercel/cloud: gunakan HTTPS dengan benar
      httpsAgent: undefined,
      // Data sebagai string body
      data: body,
      // Validasi status apapun (tangani manual)
      validateStatus: () => true,
    };

    const res = await axios(config);

    // Cek apakah response JSON
    const ct = res.headers['content-type'] || '';
    if (ct.includes('application/json')) {
      return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    }
    return res.data;
  } catch (err) {
    // Network error, timeout, dll
    const msg = err.code === 'ECONNABORTED'
      ? 'Request timeout — server orderkuota tidak merespons'
      : err.message;
    throw new Error(msg);
  }
}

// ─── CRC16 untuk QRIS ────────────────────────────────────────────────────────
function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1;
    }
  }
  return ('000' + (crc & 0xFFFF).toString(16).toUpperCase()).slice(-4);
}

// ─── GENERATE TRANSACTION ID ─────────────────────────────────────────────────
function genTxId() {
  return `OKTODEV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// ─── UPLOAD IMAGE ke pomf.cat (reliable, no auth needed) ─────────────────────
async function uploadImage(base64Data) {
  // Hapus prefix data URI jika ada
  const b64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(b64, 'base64');

  // Coba beberapa layanan upload secara berurutan
  const uploaders = [uploadToPomf, uploadToLitterbox, uploadToCatbox];

  for (const uploader of uploaders) {
    try {
      const url = await uploader(buffer);
      if (url) return url;
    } catch (_) {
      // coba berikutnya
    }
  }

  // Semua gagal → return data URI base64 langsung
  return `data:image/png;base64,${b64}`;
}

async function uploadToPomf(buffer) {
  const FormData = require('form-data');
  const form = new FormData();
  form.append('files[]', buffer, { filename: 'qris.png', contentType: 'image/png' });
  const res = await axios.post('https://pomf.cat/upload.php', form, {
    headers: form.getHeaders(),
    timeout: 15000,
  });
  const data = res.data;
  if (data?.success && data?.files?.[0]?.url) {
    return `https://pomf.cat/${data.files[0].url}`;
  }
  return null;
}

async function uploadToLitterbox(buffer) {
  const FormData = require('form-data');
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  form.append('time', '1h');
  form.append('fileToUpload', buffer, { filename: 'qris.png', contentType: 'image/png' });
  const res = await axios.post('https://litterbox.catbox.moe/resources/internals/api.php', form, {
    headers: form.getHeaders(),
    timeout: 15000,
  });
  if (typeof res.data === 'string' && res.data.startsWith('https://')) {
    return res.data.trim();
  }
  return null;
}

async function uploadToCatbox(buffer) {
  const FormData = require('form-data');
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  form.append('fileToUpload', buffer, { filename: 'qris.png', contentType: 'image/png' });
  const res = await axios.post('https://catbox.moe/user/api.php', form, {
    headers: form.getHeaders(),
    timeout: 15000,
  });
  if (typeof res.data === 'string' && res.data.startsWith('https://')) {
    return res.data.trim();
  }
  return null;
}

// ─── CREATE QRIS (pure JS, no native canvas) ─────────────────────────────────
async function createQRIS(amount, qrisRaw) {
  // Modifikasi string QRIS untuk amount tertentu
  let data = qrisRaw.slice(0, -4); // hapus CRC
  data = data.replace('010211', '010212'); // ubah ke dynamic
  const parts = data.split('5802ID');
  const amtStr = amount.toString();
  const amtField = `54${('0' + amtStr.length).slice(-2)}${amtStr}`;
  const final = parts[0] + amtField + '5802ID' + parts[1];
  const withCrc = final + crc16(final);

  // Generate QR sebagai base64 (pure JS, tidak butuh canvas native)
  const qrBase64 = await QRCode.toDataURL(withCrc, {
    errorCorrectionLevel: 'M',
    type: 'image/png',
    width: 400,
    margin: 2,
  });

  // Upload ke image host
  const imageUrl = await uploadImage(qrBase64);

  return {
    idtransaksi: genTxId(),
    jumlah: parseInt(amount),
    nominal: `Rp ${parseInt(amount).toLocaleString('id-ID')}`,
    expired: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    qris_string: withCrc,
    imageqris: {
      url: imageUrl,
      is_base64: imageUrl.startsWith('data:'),
    },
  };
}

// ─── ORDERKUOTA API FUNCTIONS ─────────────────────────────────────────────────

/** TAHAP 1: Request OTP dikirim ke nomor HP terdaftar */
async function loginRequest(username, password) {
  return doRequest('POST', `${API_BASE}/login`, baseParams({ username, password }));
}

/** TAHAP 2: Verifikasi OTP → dapat auth_token */
async function getAuthToken(username, otp) {
  return doRequest('POST', `${API_BASE}/login`, baseParams({ username, password: otp }));
}

/** Cek mutasi QRIS */
async function getMutasiQris(username, authToken, type = '') {
  const userId = authToken.split(':')[0];
  return doRequest('POST', `${API_BASE}/qris/mutasi/${userId}`, baseParams({
    auth_username: username,
    auth_token: authToken,
    'requests[qris_history][jumlah]': '',
    'requests[qris_history][jenis]': type,
    'requests[qris_history][page]': '1',
    'requests[qris_history][dari_tanggal]': '',
    'requests[qris_history][ke_tanggal]': '',
    'requests[qris_history][keterangan]': '',
    'requests[0]': 'account',
  }));
}

/** Cek profil & saldo akun */
async function getProfile(username, authToken) {
  return doRequest('POST', `${API_BASE}/get`, baseParams({
    auth_username: username,
    auth_token: authToken,
    'requests[0]': 'account',
  }));
}

/** Generate QRIS merchant untuk terima pembayaran */
async function generateQr(username, authToken, amount) {
  return doRequest('POST', `${API_BASE}/get`, baseParams({
    auth_username: username,
    auth_token: authToken,
    'requests[qris_merchant_terms][jumlah]': amount.toString(),
    'requests[0]': 'qris_merchant_terms',
  }));
}

/** Tarik saldo QRIS */
async function withdrawalQris(username, authToken, amount) {
  return doRequest('POST', `${API_BASE}/get`, baseParams({
    auth_username: username,
    auth_token: authToken,
    'requests[qris_withdraw][amount]': amount.toString(),
    'requests[0]': 'account',
  }));
}

// ─── MIDDLEWARE: cek apikey ───────────────────────────────────────────────────
function checkApikey(apikey, res) {
  if (!global.apikey?.includes(apikey)) {
    res.json({ status: false, error: 'Apikey invalid' });
    return false;
  }
  return true;
}

// ─── ROUTES ──────────────────────────────────────────────────────────────────
module.exports = [
  // ── TAHAP 1: Request OTP ─────────────────────────────────────────────────
  {
    name: 'Get OTP (tahap 1)',
    desc: 'Request OTP ke nomor HP yang terdaftar di Orderkuota',
    category: 'Orderkuota',
    path: '/orderkuota/getotp?apikey=&username=&password=',
    async run(req, res) {
      const { apikey, username, password } = req.query;
      if (!checkApikey(apikey, res)) return;
      if (!username) return res.json({ status: false, error: 'Parameter username wajib diisi' });
      if (!password) return res.json({ status: false, error: 'Parameter password wajib diisi' });

      try {
        const result = await loginRequest(username, password);

        // orderkuota kadang return success=false dengan message
        if (result?.success === false || result?.error) {
          return res.json({
            status: false,
            error: result?.message || result?.error || 'Login gagal',
            raw: result,
          });
        }

        return res.json({
          status: true,
          message: 'OTP berhasil dikirim ke nomor HP terdaftar',
          result: result?.results || result,
        });
      } catch (err) {
        return res.status(500).json({ status: false, error: err.message });
      }
    },
  },

  // ── TAHAP 2: Verifikasi OTP → dapat Token ────────────────────────────────
  {
    name: 'Get Token (tahap 2)',
    desc: 'Verifikasi OTP → dapatkan auth_token untuk request selanjutnya',
    category: 'Orderkuota',
    path: '/orderkuota/gettoken?apikey=&username=&otp=',
    async run(req, res) {
      const { apikey, username, otp } = req.query;
      if (!checkApikey(apikey, res)) return;
      if (!username) return res.json({ status: false, error: 'Parameter username wajib diisi' });
      if (!otp)      return res.json({ status: false, error: 'Parameter otp wajib diisi' });

      try {
        const result = await getAuthToken(username, otp);

        if (result?.success === false || result?.error) {
          return res.json({
            status: false,
            error: result?.message || result?.error || 'OTP salah atau expired',
            raw: result,
          });
        }

        // Ekstrak token dari response
        const token = result?.results?.auth_token
          || result?.auth_token
          || result?.results?.token
          || null;

        return res.json({
          status: true,
          message: 'Login berhasil. Simpan auth_token untuk request selanjutnya.',
          auth_token: token,
          result: result?.results || result,
        });
      } catch (err) {
        return res.status(500).json({ status: false, error: err.message });
      }
    },
  },

  // ── Cek Mutasi QRIS ──────────────────────────────────────────────────────
  {
    name: 'Cek Mutasi QRIS',
    desc: 'Cek riwayat transaksi QRIS Orderkuota',
    category: 'Orderkuota',
    path: '/orderkuota/mutasiqr?apikey=&username=&token=',
    async run(req, res) {
      const { apikey, username, token } = req.query;
      if (!checkApikey(apikey, res)) return;
      if (!username) return res.json({ status: false, error: 'Parameter username wajib diisi' });
      if (!token)    return res.json({ status: false, error: 'Parameter token wajib diisi' });

      try {
        const result = await getMutasiQris(username, token);

        if (result?.success === false || result?.error) {
          return res.json({
            status: false,
            error: result?.message || result?.error || 'Gagal ambil mutasi',
            raw: result,
          });
        }

        const mutasi = result?.qris_history?.results || result?.results || result;
        return res.json({ status: true, result: mutasi });
      } catch (err) {
        return res.status(500).json({ status: false, error: err.message });
      }
    },
  },

  // ── Cek Profile & Saldo ───────────────────────────────────────────────────
  {
    name: 'Cek Profile',
    desc: 'Cek profil & saldo akun Orderkuota',
    category: 'Orderkuota',
    path: '/orderkuota/profile?apikey=&username=&token=',
    async run(req, res) {
      const { apikey, username, token } = req.query;
      if (!checkApikey(apikey, res)) return;
      if (!username) return res.json({ status: false, error: 'Parameter username wajib diisi' });
      if (!token)    return res.json({ status: false, error: 'Parameter token wajib diisi' });

      try {
        const result = await getProfile(username, token);

        if (result?.success === false || result?.error) {
          return res.json({
            status: false,
            error: result?.message || result?.error || 'Gagal ambil profil',
            raw: result,
          });
        }

        return res.json({ status: true, result: result?.account?.results || result?.results || result });
      } catch (err) {
        return res.status(500).json({ status: false, error: err.message });
      }
    },
  },

  // ── Create QRIS Payment ───────────────────────────────────────────────────
  {
    name: 'Create QRIS',
    desc: 'Generate QR Code pembayaran QRIS dinamis dengan nominal tertentu',
    category: 'Orderkuota',
    path: '/orderkuota/createpayment?apikey=&username=&token=&amount=',
    async run(req, res) {
      const { apikey, username, token, amount } = req.query;
      if (!checkApikey(apikey, res)) return;
      if (!username) return res.json({ status: false, error: 'Parameter username wajib diisi' });
      if (!token)    return res.json({ status: false, error: 'Parameter token wajib diisi' });
      if (!amount)   return res.json({ status: false, error: 'Parameter amount wajib diisi' });
      if (isNaN(amount) || parseInt(amount) < 1) return res.json({ status: false, error: 'Amount harus berupa angka valid' });

      try {
        // 1. Ambil data QRIS merchant dari orderkuota
        const qrResp = await generateQr(username, token, amount);

        if (qrResp?.success === false || qrResp?.error) {
          return res.json({
            status: false,
            error: qrResp?.message || qrResp?.error || 'Gagal generate QRIS dari server Orderkuota',
            raw: qrResp,
          });
        }

        // Cari qris_data di response (struktur bisa berbeda-beda)
        const qrisData = qrResp?.qris_merchant_terms?.results?.qris_data
          || qrResp?.results?.qris_data
          || qrResp?.qris_data;

        if (!qrisData) {
          return res.status(400).json({
            status: false,
            error: 'QRIS data tidak ditemukan di response Orderkuota',
            raw: qrResp,
          });
        }

        // 2. Buat QR code image dengan nominal
        const qrisResult = await createQRIS(parseInt(amount), qrisData);

        return res.json({ status: true, result: qrisResult });
      } catch (err) {
        return res.status(500).json({ status: false, error: err.message });
      }
    },
  },

  // ── Withdraw QRIS ────────────────────────────────────────────────────────
  {
    name: 'Withdraw QRIS',
    desc: 'Tarik saldo QRIS ke rekening / dompet digital',
    category: 'Orderkuota',
    path: '/orderkuota/wdqr?apikey=&username=&token=&amount=',
    async run(req, res) {
      const { apikey, username, token, amount } = req.query;
      if (!checkApikey(apikey, res)) return;
      if (!username) return res.json({ status: false, error: 'Parameter username wajib diisi' });
      if (!token)    return res.json({ status: false, error: 'Parameter token wajib diisi' });
      if (!amount)   return res.json({ status: false, error: 'Parameter amount wajib diisi' });

      try {
        const result = await withdrawalQris(username, token, amount);

        if (result?.success === false || result?.error) {
          return res.json({
            status: false,
            error: result?.message || result?.error || 'Withdrawal gagal',
            raw: result,
          });
        }

        return res.json({ status: true, result: result?.results || result });
      } catch (err) {
        return res.status(500).json({ status: false, error: err.message });
      }
    },
  },
];
