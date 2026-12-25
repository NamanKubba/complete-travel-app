import express from 'express';
import { createTripTheme, getAllTripThemes, getTripThemeById } from '../controllers/tripThemeController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff } from '../middleware/staff.js';
import { asyncHandler as run } from '../utils/input.js';

export default () => express.Router()
  .get('/', run(getAllTripThemes))
  .get('/:id', run(getTripThemeById))
  .post('/', protect, requireStaff, run(createTripTheme));
