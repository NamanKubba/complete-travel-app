import express from 'express';
import {
  calculatePriceRange, createDestination, deleteDestination, getAllDestinations, getDestinationById,
  getDestinationsByCategory, updateDestination,
} from '../controllers/destinationController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff } from '../middleware/staff.js';
import { handleDestinationImageUpload } from '../middleware/upload.js';
import { asyncHandler as run } from '../utils/input.js';

export default () => express.Router()
  .get('/', run(getAllDestinations))
  .get('/category/:category', run(getDestinationsByCategory))
  .get('/:id', run(getDestinationById))
  .post('/calculate-price', run(calculatePriceRange))
  .use(protect, requireStaff)
  .post('/', handleDestinationImageUpload, run(createDestination))
  .put('/:id', handleDestinationImageUpload, run(updateDestination))
  .delete('/:id', run(deleteDestination));
