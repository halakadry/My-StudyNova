const crypto = require('crypto');

function secret() {
  const s = process.env.TWO_FA_SECRET;
  if (!s) throw new Error('TWO_FA_SECRET is not set');
  return s;
}

function sign(data) {
  return crypto.createHmac('sha256', secret()).update(data).digest('base64url');
}

// Codes are stored hashed, so even the database never sees the real code
function hashCode(code, uid) {
  return crypto.createHmac('sha256', secret()).update(`${uid}:${code}`).digest('hex');
}

// A signed "this device is verified" token, valid for a number of days
function createDeviceToken(uid, days) {
  const payload = Buffer.from(JSON.stringify({ uid, exp: Date.now() + days * 24 * 60 * 60 * 1000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function verifyDeviceToken(token, uid) {
  if (!token || typeof token !== 'string') return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;

  const given = Buffer.from(sig);
  const expected = Buffer.from(sign(payload));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.uid === uid && data.exp > Date.now();
  } catch (err) {
    return false;
  }
}

function exemptEmails() {
  return (process.env.TWO_FA_EXEMPT_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

// Only email/password logins need a code (Google sign-in is already protected by Google)
function needsTwoFactor(req) {
  const fb = req.firebaseUser;
  if (!fb || fb.firebase?.sign_in_provider !== 'password') return false;
  return !exemptEmails().includes(String(fb.email || '').toLowerCase());
}

module.exports = { hashCode, createDeviceToken, verifyDeviceToken, needsTwoFactor };