import bcryptjs from 'bcryptjs';
import User from '../models/User.js';
import { getToken, isStaleLogin } from '../middleware/auth.js';
import { email as readEmail, httpError, newPassword as readNewPassword, phone as readPhone, text } from '../utils/input.js';
import { sendCodeEmail } from '../utils/emailService.js';
import { consumeCode, findPending, issueCode } from '../utils/otp.js';
import logger from '../utils/logger.js';

const RESET_SENT = 'If this email has an account, a reset code is on its way.';
const unusedHash = bcryptjs.hashSync('no account uses this password', 10);
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: 'customer' });

const sendSignupCode = async (address, name, code) => {
  const result = await sendCodeEmail(address, name, code, 'finish creating your account');
  if (result === 'failed' || (result === 'skipped' && process.env.NODE_ENV === 'production')) {
    throw httpError(503, 'We could not send the code. Please try again shortly.');
  }
};

export const registerUser = async (req, res) => {
  const name = text(req.body.name, 100);
  const address = readEmail(req.body.email);
  const number = req.body.phone ? readPhone(req.body.phone) : '';
  if (!name || !address) throw httpError(400, 'Enter a valid name and email.');
  if (req.body.phone && !number) throw httpError(400, 'Enter a valid phone number.');
  const password = readNewPassword(req.body.password);
  if (await User.exists({ email: address })) throw httpError(400, 'Email already registered');
  const passwordHash = await bcryptjs.hash(password, 10);
  const code = await issueCode('register', address, { name, phone: number, passwordHash });
  await sendSignupCode(address, name, code);
  res.json({ success: true, message: 'Code sent to your email. Enter it to finish creating your account.', email: address });
};

export const verifyOTPAndRegister = async (req, res) => {
  const address = readEmail(req.body.email);
  const pending = await consumeCode('register', address, req.body.otp);
  if (!pending?.passwordHash) throw httpError(400, 'Please start sign-up again.');
  const user = new User({ name: pending.name, email: address, phone: pending.phone, password: pending.passwordHash });
  user.$locals.passwordIsHashed = true;
  await user.save();
  logger.info(`Customer registered: ${user._id}`);
  res.status(201).json({ success: true, token: getToken(user._id), user: publicUser(user) });
};

export const loginUser = async (req, res) => {
  const address = readEmail(req.body.email);
  const { password } = req.body;
  const user = address && await User.findOne({ email: address }).select('+password');
  const matches = typeof password === 'string' && await bcryptjs.compare(password, user?.password || unusedHash);
  if (!user || !matches) throw httpError(401, 'Invalid credentials');
  await User.updateOne({ _id: user._id }, { lastLogin: new Date() });
  res.json({ success: true, token: getToken(user._id), user: publicUser(user) });
};

const startReset = async (address, res) => {
  // Runs after the reply, so its timing does not show whether the account exists.
  res.json({ success: true, message: RESET_SENT });
  try {
    const user = await User.findOne({ email: address });
    if (!user) return;
    const code = await issueCode('customer-reset', address);
    await sendCodeEmail(address, user.name, code, 'reset your password');
  } catch (error) {
    logger.warn(`Reset code not sent: ${error.message}`);
  }
};

export const forgotPassword = async (req, res) => {
  const address = readEmail(req.body.email);
  if (!address) throw httpError(400, 'Enter a valid email.');
  await startReset(address, res);
};

export const resendOTP = async (req, res) => {
  const address = readEmail(req.body.email);
  if (!address) throw httpError(400, 'Enter a valid email.');
  if (req.body.type === 'reset') { await startReset(address, res); return; }
  // Only an unfinished sign-up can be resent, and its saved details are kept.
  const entry = await findPending('register', address);
  if (!entry?.pending?.passwordHash) throw httpError(400, 'Please start sign-up again.');
  const code = await issueCode('register', address);
  await sendSignupCode(address, entry.pending.name, code);
  res.json({ success: true, message: 'A new code is on its way.' });
};

export const resetPassword = async (req, res) => {
  const password = readNewPassword(req.body.newPassword);
  const address = readEmail(req.body.email);
  await consumeCode('customer-reset', address, req.body.otp);
  const user = await User.findOne({ email: address }).select('+password');
  if (!user) throw httpError(400, 'Please request a new code.');
  user.password = password;
  await user.save();
  logger.info(`Customer password reset: ${user._id}`);
  res.json({ success: true, message: 'Password reset successfully' });
};

export const getMe = async (req, res) => {
  const user = req.user.role === 'customer' && await User.findById(req.user.id);
  if (!user || isStaleLogin(user, req.user.iat)) throw httpError(401, 'Please sign in again.');
  res.json({ success: true, user: publicUser(user) });
};
