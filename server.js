// server.js — Backend Holly (Railway-ready)
require('dotenv').config();

const express = require('express');
const { Resend } = require('resend');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(express.json());
app.use(cors());

const resend = new Resend(process.env.RESEND_API_KEY);

// ===== HASH PASSWORD =====
function hashPassword(password) {
  return crypto.createHash('sha256').update(password + 'holly-salt-2025').digest('hex');
}

// ===== DATABASE IN-MEMORY =====
const users = [];
const otpStore = {};
const pendingUsers = {};

// ===== CEK SERVER HIDUP =====
app.get('/', (req, res) => {
  res.json({ status: 'Holly Backend berjalan!', time: new Date().toISOString() });
});

// ===== ENDPOINT: KIRIM OTP =====
app.post('/send-otp', async (req, res) => {
  const { nama, email, password } = req.body;

  if (!nama || !email || !password) {
    return res.status(400).json({ success: false, message: 'Semua field wajib diisi' });
  }

  if (users.find(u => u.email === email)) {
    return res.status(400).json({ success: false, message: 'Email sudah terdaftar. Silakan login.' });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStore[email] = { otp, expires: Date.now() + 10 * 60 * 1000 };
  pendingUsers[email] = { nama, email, password: hashPassword(password) };

  try {
    const { error } = await resend.emails.send({
      from: 'Holly <onboarding@resend.dev>',
      to: [email],
      subject: 'Kode OTP Registrasi Akun Holly',
      html: `
        <div style="font-family:'Segoe UI',sans-serif;max-width:500px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <div style="background:#4c1d95;padding:32px;text-align:center;">
            <h1 style="color:#fff;margin:0;font-size:28px;">Holly</h1>
            <p style="color:#c4b5fd;margin:8px 0 0;font-size:13px;">Produk & Jasa Digital</p>
          </div>
          <div style="padding:32px;">
            <h2 style="color:#1e1b4b;font-size:20px;margin:0 0 8px;">Halo, ${nama}! 👋</h2>
            <p style="color:#6b7280;font-size:14px;line-height:1.6;margin:0 0 24px;">Gunakan kode OTP berikut untuk menyelesaikan pendaftaran akun Holly Anda.</p>
            <div style="background:#f5f3ff;border:2px dashed #7c3aed;border-radius:10px;padding:24px;text-align:center;margin-bottom:24px;">
              <div style="font-size:42px;font-weight:bold;letter-spacing:12px;color:#4c1d95;">${otp}</div>
            </div>
            <p style="color:#9ca3af;font-size:12px;text-align:center;">⏱ Kode berlaku selama <b>10 menit</b>. Jangan bagikan ke siapapun.</p>
          </div>
          <div style="background:#f9fafb;padding:20px;text-align:center;border-top:1px solid #e5e7eb;">
            <p style="color:#9ca3af;font-size:11px;margin:0;">© 2025 Holly. All rights reserved.</p>
          </div>
        </div>
      `,
    });

    if (error) {
      console.error('❌ Resend error:', error);
      return res.status(400).json({ success: false, message: 'Gagal mengirim email: ' + error.message });
    }

    console.log(`📧 OTP terkirim ke ${email}: ${otp}`);
    res.json({ success: true, message: 'OTP berhasil dikirim ke ' + email });
  } catch (err) {
    console.error('❌ Gagal kirim email:', err.message);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
});

// ===== ENDPOINT: VERIFIKASI OTP =====
app.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  const record = otpStore[email];

  if (!record) return res.status(400).json({ success: false, message: 'OTP tidak ditemukan. Minta kode baru.' });
  if (Date.now() > record.expires) {
    delete otpStore[email];
    return res.status(400).json({ success: false, message: 'OTP sudah kadaluarsa. Minta kode baru.' });
  }
  if (record.otp !== otp) return res.status(400).json({ success: false, message: 'Kode OTP salah.' });

  const userData = pendingUsers[email];
  users.push({ ...userData, createdAt: new Date().toISOString() });
  delete otpStore[email];
  delete pendingUsers[email];

  console.log(`✅ User baru: ${userData.nama} (${email})`);
  res.json({ success: true, message: 'Registrasi berhasil!', nama: userData.nama });
});

// ===== ENDPOINT: LOGIN =====
app.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email dan password wajib diisi' });
  }

  const user = users.find(u => u.email === email);
  if (!user) return res.status(400).json({ success: false, message: 'Email tidak terdaftar.' });

  if (user.password !== hashPassword(password)) {
    return res.status(400).json({ success: false, message: 'Password salah.' });
  }

  console.log(`✅ Login: ${user.nama} (${email})`);
  res.json({ success: true, message: 'Login berhasil!', nama: user.nama, email: user.email });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Holly Backend berjalan di port ${PORT}`);
});