'use strict';

function cleanSetting(value) {
  return (value || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function brevoFailure(error) {
  const status = error.response?.status;
  const message = String(error.response?.data?.message || '');
  if (status === 401 && /unrecogni[sz]ed IP|unauthori[sz]ed IP|IP address.*blocked/i.test(message)) {
    const ip = message.match(/IP address ([\da-f.:]+[\da-f])/i)?.[1] || 'unknown';
    return new Error(`Brevo 401: IP ${ip} blocked. Check Render > Connect > Outbound and Brevo > Security > Authorized IPs.`);
  }
  if (status === 401) {
    return new Error('Brevo 401: check BREVO_API_KEY and Authorized IPs.');
  }
  return new Error(status ? `Brevo HTTP ${status}` : 'Brevo connection failed');
}

module.exports = function createEmail({ env, axios, logger, require }) {
  async function sendCode(to, subject, html, text, code) {
    const key = cleanSetting(env.BREVO_API_KEY);
    const sender = cleanSetting(env.BREVO_FROM);
    if (key) {
      if (!sender) throw new Error('BREVO_FROM is missing');
      try {
        await axios.post('https://api.brevo.com/v3/smtp/email', {
          sender: { name: 'Aura Messenger', email: sender },
          to: [{ email: to }],
          subject,
          htmlContent: html,
          textContent: text
        }, {
          headers: { 'api-key': key, 'Content-Type': 'application/json' },
          timeout: 10000,
          maxRedirects: 0
        });
      } catch (err) {
        throw brevoFailure(err);
      }
      return;
    }
    if (env.GMAIL_USER && env.GMAIL_PASS) {
      const transport = require('nodemailer').createTransport({
        service: 'gmail',
        auth: { user: env.GMAIL_USER, pass: env.GMAIL_PASS },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000
      });
      await transport.sendMail({ from: `"Aura Messenger" <${env.GMAIL_USER}>`, to, subject, html, text });
      return;
    }
    if (env.RENDER || env.NODE_ENV === 'production' || sender || env.GMAIL_USER || env.GMAIL_PASS) {
      throw new Error('Configure BREVO_API_KEY and BREVO_FROM or Gmail credentials');
    }
    logger.log(`[Dev] ${subject} for ${to}: [ ${code} ]`);
  }

  async function sendRecoveryEmail(to, code) {
    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:40px 0">
<tr><td align="center">
<table width="420" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10)">
<tr><td style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:36px 40px 28px;text-align:center">
  <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700">Aura Messenger</h1>
  <p style="margin:6px 0 0;color:rgba(255,255,255,.75);font-size:14px">Восстановление пароля</p>
</td></tr>
<tr><td style="padding:36px 40px">
  <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#1a1a2e">Твой код подтверждения</p>
  <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.6">Используй этот код для сброса пароля. Действует <strong style="color:#374151">15 минут</strong>.</p>
  <div style="background:#f8f7ff;border:2px solid #e0e0ff;border-radius:14px;padding:28px 20px;text-align:center;margin-bottom:28px">
    <div style="font-size:42px;font-weight:800;letter-spacing:14px;color:#6366f1;font-family:monospace;padding-left:14px">${code}</div>
  </div>
  <p style="margin:0;font-size:13px;color:#9ca3af">Если ты не запрашивал(а) сброс — просто проигнорируй это письмо.</p>
</td></tr>
<tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center">
  <p style="margin:0;font-size:12px;color:#9ca3af">© 2026 Aura Messenger</p>
</td></tr>
</table></td></tr></table>
</body></html>`;
    return sendCode(to, 'Код восстановления — Aura Messenger', html,
      `Код восстановления Aura Messenger: ${code}\nДействует 15 минут.`, code);
  }

  async function sendVerifyEmail(to, code) {
    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:40px 0">
<tr><td align="center">
<table width="420" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10)">
<tr><td style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:36px 40px 28px;text-align:center">
  <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700">Aura Messenger</h1>
  <p style="margin:6px 0 0;color:rgba(255,255,255,.75);font-size:14px">Подтверждение email</p>
</td></tr>
<tr><td style="padding:36px 40px">
  <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#1a1a2e">Подтверди свой email</p>
  <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.6">Введи этот код в приложении. Действует <strong style="color:#374151">15 минут</strong>.</p>
  <div style="background:#f8f7ff;border:2px solid #e0e0ff;border-radius:14px;padding:28px 20px;text-align:center;margin-bottom:28px">
    <div style="font-size:42px;font-weight:800;letter-spacing:14px;color:#6366f1;font-family:monospace;padding-left:14px">${code}</div>
  </div>
  <p style="margin:0;font-size:13px;color:#9ca3af">Если ты не добавлял(а) этот email — просто проигнорируй письмо.</p>
</td></tr>
<tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center">
  <p style="margin:0;font-size:12px;color:#9ca3af">© 2026 Aura Messenger</p>
</td></tr>
</table></td></tr></table>
</body></html>`;
    return sendCode(to, 'Подтверждение email — Aura Messenger', html,
      `Код подтверждения email Aura: ${code}\nДействует 15 минут.`, code);
  }

  return { sendRecoveryEmail, sendVerifyEmail };
};
