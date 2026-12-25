import express from 'express';
import {
  createPackage, deletePackage, getAllPackages, getDiscoveryPackages, getFeaturedPackages, getPackageById,
  getPackagesByCategory, getRecommendations, updatePackage,
} from '../controllers/packageController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff } from '../middleware/staff.js';
import { handlePackageImageUpload } from '../middleware/upload.js';
import { asyncHandler as run } from '../utils/input.js';

export default () => express.Router()
  .get('/', run(getAllPackages))
  .get('/featured', run(getFeaturedPackages))
  .get('/discovery', run(getDiscoveryPackages))
  .get('/category/:category', run(getPackagesByCategory))
  .get('/:id', run(getPackageById))
  .post('/recommendations', run(getRecommendations))
  .use(protect, requireStaff)
  .post('/', handlePackageImageUpload, run(createPackage))
  .put('/:id', handlePackageImageUpload, run(updatePackage))
  .delete('/:id', run(deletePackage));
