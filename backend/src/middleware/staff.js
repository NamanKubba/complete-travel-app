import Admin from '../models/Admin.js';
import { isStaleLogin } from './auth.js';
import { asyncHandler, httpError, isDbConnected } from '../utils/input.js';

// The role is read from the database each time, so a removed admin loses access at once.
const requireRole = (roles) => asyncHandler(async (req, _res, next) => {
  if (!['admin', 'superadmin'].includes(req.user?.role)) throw httpError(403, 'Staff access is required.');
  if (!isDbConnected()) throw httpError(503, 'Service temporarily unavailable.');
  const admin = await Admin.findById(req.user.id);
  if (!admin || isStaleLogin(admin, req.user.iat)) throw httpError(401, 'Please sign in again.');
  if (!roles.includes(admin.role)) throw httpError(403, 'You do not have permission to do this.');
  req.admin = admin;
  next();
});

export const requireStaff = requireRole(['admin', 'superadmin']);
export const requireSuperadmin = requireRole(['superadmin']);
