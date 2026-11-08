import { useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './services/firebase';
import api from './services/api';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import VerifyCode from './pages/VerifyCode';

function App() {
  const [showRegister, setShowRegister] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);
  const [needsCode, setNeedsCode] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const res = await api.post('/users', {
            firebaseUid: user.uid,
            name: user.displayName || '',
            email: user.email,
          });
          setDbUser(res.data);

          // Email/password logins need a verification code (unless this device is already verified)
          const tokenInfo = await user.getIdTokenResult();
          if (tokenInfo.signInProvider === 'password') {
            const status = await api.get('/2fa/status');
            setNeedsCode(!status.data.verified);
          } else {
            setNeedsCode(false);
          }
        } catch (err) {
          console.error('Could not sync user with backend', err);
        }
      } else {
        setDbUser(null);
        setNeedsCode(false);
      }
      setLoading(false);
    });

    // The server can ask for a code again later (e.g. after 7 days)
    const onCodeRequired = () => setNeedsCode(true);
    window.addEventListener('studynova-2fa-required', onCodeRequired);

    return () => {
      unsubscribe();
      window.removeEventListener('studynova-2fa-required', onCodeRequired);
    };
  }, []);

  if (loading) return <p style={{ textAlign: 'center', marginTop: '4rem' }}>Loading...</p>;

  if (firebaseUser && dbUser && needsCode) {
    return <VerifyCode user={firebaseUser} onVerified={() => setNeedsCode(false)} />;
  }

  if (firebaseUser && dbUser) {
    return <Dashboard dbUser={dbUser} />;
  }

  return showRegister ? (
    <Register onSwitchToLogin={() => setShowRegister(false)} />
  ) : (
    <Login onSwitchToRegister={() => setShowRegister(true)} />
  );
}

export default App;