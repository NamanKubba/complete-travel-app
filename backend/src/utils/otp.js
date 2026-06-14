import { sendContactNotification } from './emailService.js';
import logger from './logger.js';

// In-memory OTP store: email → { otp, expires, name, phone, passwordHash }
const otpStore = new Map();

export const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

export const storeOTP = (email, data) => {
  otpStore.set(email.toLowerCase(), {
    ...data,
    expires: Date.now() + 10 * 60 * 1000, // 10 minutes
  });
};

export const verifyOTP = (email, otp) => {
  const entry = otpStore.get(email.toLowerCase());
  if (!entry) return { valid: false, message: 'OTP not found. Please register again.' };
  if (Date.now() > entry.expires) {
    otpStore.delete(email.toLowerCase());
    return { valid: false, message: 'OTP expired. Please register again.' };
  }
  if (entry.otp !== otp.toString()) return { valid: false, message: 'Invalid OTP. Please try again.' };
  otpStore.delete(email.toLowerCase());
  return { valid: true, data: entry };
};

export const sendOTPEmail = async (email, name, otp) => {
  try {
    // Reuse emailService send function directly
    const { default: nodemailer } = await import('nodemailer');
    if (!process.env.EMAIL_USER || process.env.EMAIL_USER === 'your-gmail@gmail.com') {
      logger.warn(`OTP for ${email}: ${otp} (email not configured — logged only)`);
      return;
    }
    const transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || 'gmail',
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD },
    });
    await transporter.sendMail({
      from: `"TravelHub" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `${otp} — Your TravelHub Verification Code`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:32px;background:#f8fafc;border-radius:16px">
          <h2 style="color:#1e3a5f;margin-bottom:8px">Welcome to TravelHub, ${name}! ✈️</h2>
          <p style="color:#64748b;font-size:15px">Use the code below to verify your account:</p>
          <div style="background:#fff;border:2px solid #e2e8f0;border-radius:12px;padding:24px;text-align:center;margin:24px 0">
            <p style="font-size:40px;font-weight:900;letter-spacing:12px;color:#1e3a5f;margin:0">${otp}</p>
          </div>
          <p style="color:#94a3b8;font-size:13px">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</p>
          <p style="color:#94a3b8;font-size:13px">If you didn't create a TravelHub account, ignore this email.</p>
        </div>
      `,
    });
    logger.info(`OTP sent to ${email}`);
  } catch (err) {
    logger.error(`OTP email error: ${err.message}`);
  }
};