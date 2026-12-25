import express from 'express';
import {
  createCustomPackage, deleteCustomPackage, getAllCustomPackages, getCustomPackage, updateLeadStatus,
} from '../controllers/customPackageController.js';
import { protect } from '../middleware/auth.js';
import { requireStaff } from '../middleware/staff.js';
import { asyncHandler as run } from '../utils/input.js';

export default (limits) => express.Router()
  .post('/', limits.form, run(createCustomPackage))
  .use(protect, requireStaff)
  .get('/', run(getAllCustomPackages))
  .get('/:id', run(getCustomPackage))
  .patch('/:id/status', run(updateLeadStatus))
  .delete('/:id', run(deleteCustomPackage));
