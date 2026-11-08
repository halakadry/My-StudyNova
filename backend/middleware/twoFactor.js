const { needsTwoFactor, verifyDeviceToken } = require('../utils/twoFactor');

// Blocks every API request until the device has a valid verification token
function requireTwoFactor(req, res, next) {
  if (!needsTwoFactor(req)) return next();
  if (verifyDeviceToken(req.headers['x-2fa-token'], req.firebaseUser.uid)) return next();
  return res.status(401).json({ error: 'Verification code required', code: '2FA_REQUIRED' });
}

module.exports = { requireTwoFactor };