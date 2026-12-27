const nodemailer = require('nodemailer');

const sender = process.env.SMTP_USER || 'priyans.exe@gmail.com';
const password = process.env.SMTP_PASS?.replace(/\s/g, '');

const transport = password ? nodemailer.createTransport({
  service: 'gmail',
  auth: { user: sender, pass: password },
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 20_000,
}) : null;

function isPasswordResetMailConfigured() {
  return Boolean(transport);
}

function sendPasswordResetLink(to, url) {
  return transport.sendMail({
    from: { name: 'EduSphere', address: sender },
    to,
    subject: 'Reset your EduSphere password',
    text: [
      'Someone requested a password reset for your EduSphere account.',
      '',
      'Use this link within 30 minutes to set a new password:',
      url,
      '',
      'If you did not request this, you can ignore this email.',
    ].join('\n'),
  });
}

function sendPasswordChangedNotice(to) {
  return transport.sendMail({
    from: { name: 'EduSphere', address: sender },
    to,
    subject: 'Your EduSphere password was changed',
    text: 'Your EduSphere password was reset. If you did not make this change, reset your password again and contact EduSphere support.',
  });
}

module.exports = { isPasswordResetMailConfigured, sendPasswordResetLink, sendPasswordChangedNotice };

module.exports.sendVerification = (address, link) => transport.sendMail({
  from: { name: 'EduSphere', address: sender }, to: {address},
  subject: 'Verify your EduSphere email',
  text: 'Complete signup on the password reset page by setting your own password within 30 minutes. Never share this link. If you did not request this, ignore this message.\n\n'+link,
});
