import bcryptjs from 'bcryptjs';
import Admin from '../models/Admin.js';
import Booking from '../models/Booking.js';
import ContactMessage from '../models/ContactMessage.js';
import CustomPackage from '../models/CustomPackage.js';
import Package from '../models/Package.js';
import { getToken } from '../middleware/auth.js';
import { email as readEmail, httpError, newPassword as readNewPassword, text } from '../utils/input.js';
import { sendCodeEmail } from '../utils/emailService.js';
import { consumeCode, issueCode } from '../utils/otp.js';
import logger from '../utils/logger.js';

const CODE_SENT = 'If this email has an admin account, a reset code is on its way.';
const unusedHash = bcryptjs.hashSync('no account uses this password', 10);
const publicAdmin = (admin) => ({ id: admin._id, email: admin.email, name: admin.name, role: admin.role });

// Some older accounts were saved with the dots removed from their Gmail address.
const findAdmin = async (address) => {
  const exact = await Admin.findOne({ email: address }).select('+password');
  if (exact || !address.endsWith('@gmail.com')) return exact;
  const name = address.slice(0, -'@gmail.com'.length).split('+')[0].replace(/\./g, '');
  return Admin.findOne({ email: `${name}@gmail.com` }).select('+password');
};

export const registerAdmin = async (req, res) => {
  const address = readEmail(req.body.email);
  const name = text(req.body.name, 100);
  if (!address || !name) throw httpError(400, 'Enter a valid name and email.');
  const password = readNewPassword(req.body.password);
  if (await findAdmin(address)) throw httpError(400, 'Admin with that email already exists');
  const admin = await Admin.create({ email: address, password, name, role: 'admin' });
  logger.info(`Admin ${admin._id} created by ${req.admin._id}`);
  res.status(201).json({ success: true, message: 'Admin created', user: publicAdmin(admin) });
};

export const loginAdmin = async (req, res) => {
  const address = readEmail(req.body.email);
  const { password } = req.body;
  const admin = address && await findAdmin(address);
  const matches = typeof password === 'string' && await bcryptjs.compare(password, admin?.password || unusedHash);
  if (!admin || !matches) throw httpError(401, 'Invalid credentials');
  await Admin.updateOne({ _id: admin._id }, { lastLogin: new Date() });
  logger.info(`Admin login: ${admin._id}`);
  res.json({ success: true, message: 'Login successful', token: getToken(admin._id, admin.role), user: publicAdmin(admin) });
};

export const forgotAdminPassword = async (req, res) => {
  const address = readEmail(req.body.email);
  if (!address) throw httpError(400, 'Enter a valid email.');
  // Runs after the reply, so its timing does not show whether the account exists.
  res.json({ success: true, message: CODE_SENT });
  try {
    const admin = await findAdmin(address);
    if (!admin) return;
    const code = await issueCode('admin-reset', address);
    await sendCodeEmail(admin.email, admin.name, code, 'reset your admin password');
  } catch (error) {
    logger.warn(`Admin reset code not sent: ${error.message}`);
  }
};

export const resetAdminPassword = async (req, res) => {
  const password = readNewPassword(req.body.newPassword);
  const address = readEmail(req.body.email);
  await consumeCode('admin-reset', address, req.body.otp);
  const admin = await findAdmin(address);
  if (!admin) throw httpError(400, 'Please request a new code.');
  admin.password = password;
  await admin.save();
  logger.info(`Admin password reset: ${admin._id}`);
  res.json({ success: true, message: 'Password reset successfully. Please sign in.' });
};

export const verifyToken = async (req, res) => {
  res.json({ success: true, user: publicAdmin(req.admin) });
};

// Shows how the server sees the caller, to confirm TRUST_PROXY_HOPS after a deployment.
export const getConnection = async (req, res) => {
  res.json({ success: true, data: { address: req.ip, forwardedFor: req.headers['x-forwarded-for'] || null } });
};

export const getDashboardStats = async (_req, res) => {
  const [
    totalPackages, totalBookings, pendingBookings, confirmedBookings, cancelledBookings,
    totalCustomPackages, pendingCustomPackages, newMessages, revenue,
  ] = await Promise.all([
    Package.countDocuments(), Booking.countDocuments(),
    Booking.countDocuments({ status: 'pending' }), Booking.countDocuments({ status: 'confirmed' }),
    Booking.countDocuments({ status: 'cancelled' }), CustomPackage.countDocuments(),
    CustomPackage.countDocuments({ status: 'submitted' }), ContactMessage.countDocuments({ status: 'new' }),
    Booking.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: null, total: { $sum: '$totalPrice' } } }]),
  ]);
  res.json({ success: true, data: {
    totalPackages, totalBookings, pendingBookings, confirmedBookings, cancelledBookings,
    totalCustomPackages, pendingCustomPackages, newMessages, totalRevenue: revenue[0]?.total || 0,
  } });
};
