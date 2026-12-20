const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
  const emailUser = process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : '';
  // Gmail App Passwords are often copied with spaces ("xxxx xxxx xxxx xxxx"); strip whitespace
  const emailPass = process.env.EMAIL_PASS ? process.env.EMAIL_PASS.replace(/\s+/g, '').trim() : '';

  if (!emailUser || !emailPass) {
    const msg = 'Email service credentials (EMAIL_USER / EMAIL_PASS) are missing.';
    if (process.env.NODE_ENV === 'production') {
      throw new Error(msg);
    }
    console.warn(`[DEV EMAIL SKIPPED] ${msg} To: ${options.email}`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: emailUser,
      pass: emailPass,
    },
  });

  const mailOptions = {
    from: `Redsee <${emailUser}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[Email] Sent successfully to ${options.email} (messageId: ${info.messageId})`);
  } catch (error) {
    console.error('[Email] Send failed:', {
      to: options.email,
      code: error.code || 'unknown',
      responseCode: error.responseCode || 'unknown',
      response: error.response || error.message,
    });
    throw new Error('Failed to send verification email. Please try again later.');
  }
};

module.exports = sendEmail;
