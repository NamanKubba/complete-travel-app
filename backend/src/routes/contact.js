import express from 'express';
import { createMessage, getMessages, updateMessage } from '../controllers/contactController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff } from '../middleware/staff.js';
import { asyncHandler as run } from '../utils/input.js';

export default (limits) => express.Router()
  .post('/', limits.form, run(createMessage))
  .use(protect, requireStaff)
  .get('/', run(getMessages))
  .patch('/:id', run(updateMessage));
