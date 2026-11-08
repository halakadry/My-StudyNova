const mongoose = require('mongoose');

// One pending verification code per user. MongoDB deletes it automatically when it expires.
const loginCodeSchema = new mongoose.Schema({
  firebaseUid: { type: String, required: true, unique: true },
  codeHash: { type: String, required: true },   // the code is never stored in plain text
  attempts: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, expires: 0 }
});

module.exports = mongoose.model('LoginCode', loginCodeSchema);