// Stores the "this device is verified" token per user, in this browser only
const key = (uid) => `studynova-2fa-${uid}`;

export function getTwoFactorToken(uid) {
  try {
    return localStorage.getItem(key(uid));
  } catch (err) {
    return null;
  }
}

export function setTwoFactorToken(uid, token) {
  try {
    localStorage.setItem(key(uid), token);
  } catch (err) {
    // storage unavailable: the user will just be asked for a code again next time
  }
}