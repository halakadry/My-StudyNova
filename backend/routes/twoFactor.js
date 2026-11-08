const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const LoginCode = require('../models/LoginCode');
const { sendLoginCodeEmail } = require('../services/codeEmailService');
const { hashCode, createDeviceToken, verifyDeviceToken, needsTwoFactor } = require('../utils/twoFactor');

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;

// "studynova.help@gmail.com" -> "st**********@gmail.com"
function maskEmail(email) {
  const [name, domain] = String(email || '').split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}${'*'.repeat(Math.max(1, name.length - 2))}@${domain}`;
}

// Does this login need a code, and is this device already verified?
router.get('/status', (req, res) => {
  const required = needsTwoFactor(req);
  const verified = !required || verifyDeviceToken(req.headers['x-2fa-token'], req.firebaseUser.uid);
  res.json({ required, verified });
});

// Email a new 6-digit code
router.post('/send', async (req, res) => {
  try {
    if (!needsTwoFactor(req)) return res.json({ required: false });

    const uid = req.firebaseUser.uid;
    const email = req.firebaseUser.email;
    if (!email) return res.status(400).json({ error: 'No email on this account', code: 'SEND_FAILED' });

    // Don't allow a new code more than once a minute
    const existing = await LoginCode.findOne({ firebaseUid: uid });
    if (existing && Date.now() - existing.createdAt.getTime() < RESEND_SECONDS * 1000) {
      return res.status(429).json({ error: 'Please wait before asking for a new code', code: 'WAIT', email: maskEmail(email) });
    }

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await LoginCode.findOneAndUpdate(
      { firebaseUid: uid },
      {
        firebaseUid: uid,
        codeHash: hashCode(code, uid),
        attempts: 0,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + CODE_MINUTES * 60 * 1000),
      },
      { upsert: true }
    );

    await sendLoginCodeEmail(email, code, req.body.language);
    res.json({ sent: true, email: maskEmail(email) });
  } catch (err) {
    console.error('Verification code email failed:', err.message);
    res.status(500).json({ error: 'Could not send the code', code: 'SEND_FAILED' });
  }
});

// Check the code -> returns a device token
router.post('/verify', async (req, res) => {
  try {
    if (!needsTwoFactor(req)) return res.json({ token: null, required: false });

    const uid = req.firebaseUser.uid;
    const record = await LoginCode.findOne({ firebaseUid: uid });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ error: 'Code expired', code: 'EXPIRED' });
    }

    const given = String(req.body.code || '').replace(/\D/g, '');
    const a = Buffer.from(hashCode(given, uid));
    const b = Buffer.from(record.codeHash);
    const correct = given.length === 6 && a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!correct) {
      record.attempts += 1;
      const left = MAX_ATTEMPTS - record.attempts;
      if (left <= 0) {
        await record.deleteOne();
        return res.status(429).json({ error: 'Too many attempts', code: 'TOO_MANY' });
      }
      await record.save();
      return res.status(400).json({ error: 'Wrong code', code: 'WRONG', attemptsLeft: left });
    }

    await record.deleteOne(); // a code works only once
    const days = req.body.remember ? 7 : 0.5; // 7 days, or 12 hours
    res.json({ token: createDeviceToken(uid, days) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;