import express from 'express';
import {
  forgotAdminPassword, getConnection, getDashboardStats, loginAdmin, registerAdmin, resetAdminPassword, verifyToken,
} from '../controllers/adminController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff, requireSuperadmin } from '../middleware/staff.js';
import { asyncHandler as run } from '../utils/input.js';

export default (limits) => express.Router()
  .post('/login', limits.login, run(loginAdmin))
  .post('/forgot-password', limits.code, run(forgotAdminPassword))
  .post('/reset-password', limits.code, run(resetAdminPassword))
  .post('/register', protect, requireSuperadmin, run(registerAdmin))
  .get('/verify', protect, requireStaff, run(verifyToken))
  .get('/dashboard', protect, requireStaff, run(getDashboardStats))
  .get('/connection', protect, requireStaff, run(getConnection));
