import express from 'express';
import {
  createBooking, getAllBookings, getBookingById, getBookingStats, updateBookingStatus,
} from '../controllers/bookingController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff } from '../middleware/staff.js';
import { asyncHandler as run } from '../utils/input.js';

export default (limits) => express.Router()
  .post('/', limits.form, run(createBooking))
  // Everything below shows customer details, so it is for staff only.
  .use(protect, requireStaff)
  .get('/', run(getAllBookings))
  .get('/stats', run(getBookingStats))
  .get('/:id', run(getBookingById))
  .put('/:id', run(updateBookingStatus));
