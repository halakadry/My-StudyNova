// Sends the login verification code through Brevo (free plan, works on Render)

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

const TEXT = {
  en: {
    subject: 'Your StudyNova verification code',
    intro: 'Your verification code is:',
    valid: 'It is valid for 10 minutes.',
    ignore: "If you didn't try to log in, we recommend changing your password.",
    dir: 'ltr',
  },
  he: {
    subject: 'קוד האימות שלך ל־StudyNova',
    intro: 'קוד האימות שלך הוא:',
    valid: 'הקוד בתוקף ל־10 דקות.',
    ignore: 'אם לא ניסית להתחבר, מומלץ לשנות את הסיסמה.',
    dir: 'rtl',
  },
  ar: {
    subject: 'رمز التحقق الخاص بك في StudyNova',
    intro: 'رمز التحقق الخاص بك هو:',
    valid: 'الرمز صالح لمدة 10 دقائق.',
    ignore: 'إذا لم تحاول تسجيل الدخول، يُنصح بتغيير كلمة المرور.',
    dir: 'rtl',
  },
};

async function sendLoginCodeEmail(to, code, language = 'en') {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) throw new Error('BREVO_API_KEY / BREVO_SENDER_EMAIL missing');

  const tx = TEXT[language] || TEXT.en;

  const html = `
    <div dir="${tx.dir}" style="font-family: Arial, sans-serif; color: #1b2a3a; max-width: 480px;">
      <p style="color: #5c6b4a; font-weight: bold; margin: 0 0 12px;">StudyNova</p>
      <p style="margin: 0;">${tx.intro}</p>
      <p dir="ltr" style="font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 16px 0;">${code}</p>
      <p style="margin: 0 0 12px;">${tx.valid}</p>
      <p style="color: #777; font-size: 13px; margin: 0;">${tx.ignore}</p>
    </div>`;

  const response = await fetch(BREVO_URL, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'StudyNova', email: senderEmail },
      to: [{ email: to }],
      subject: tx.subject,
      htmlContent: html,
      textContent: `${tx.intro} ${code}\n${tx.valid}\n${tx.ignore}`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Brevo error ${response.status}: ${await response.text()}`);
  }
}

module.exports = { sendLoginCodeEmail };