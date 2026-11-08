import axios from 'axios';
import { auth } from './firebase';
import { getTwoFactorToken } from './twoFactor';

// Online (Vercel): uses VITE_API_URL. Locally: falls back to localhost.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Send the Firebase login token (+ the device verification token) with every request.
// getIdToken() refreshes the login token automatically when it expires.
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
    const deviceToken = getTwoFactorToken(user.uid);
    if (deviceToken) config.headers['X-2FA-Token'] = deviceToken;
  }
  return config;
});

// If the server says a code is needed (e.g. the device token expired), show the code screen
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.response?.data?.code === '2FA_REQUIRED') {
      window.dispatchEvent(new Event('studynova-2fa-required'));
    }
    return Promise.reject(error);
  }
);

export default api;