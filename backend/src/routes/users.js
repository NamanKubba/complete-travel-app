import express from 'express';
import {
  forgotPassword, getMe, loginUser, registerUser, resendOTP, resetPassword, verifyOTPAndRegister,
} from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler as run } from '../utils/input.js';

export default (limits) => express.Router()
  .post('/register', limits.code, run(registerUser))
  .post('/verify-otp', limits.code, run(verifyOTPAndRegister))
  .post('/resend-otp', limits.code, run(resendOTP))
  .post('/login', limits.login, run(loginUser))
  .post('/forgot-password', limits.code, run(forgotPassword))
  .post('/reset-password', limits.code, run(resetPassword))
  .get('/me', protect, run(getMe));
