import multer from 'multer';
import { httpError } from '../utils/input.js';
import { isConfigured, uploadImage } from '../utils/cloudinary.js';
import logger from '../utils/logger.js';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5, fields: 60, fieldSize: 200 * 1024, fieldNameSize: 100 },
  fileFilter: (_req, file, done) => (imageTypes.includes(file.mimetype)
    ? done(null, true)
    : done(httpError(400, 'Use a JPG, PNG, WebP, AVIF or HEIC photo.'))),
});

const handler = (parse, folder, width, height) => (req, res, next) => parse(req, res, async (error) => {
  try {
    if (error) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'Photos must be 10 MB or smaller.' : error.message;
      throw httpError(400, message);
    }
    const files = req.files || (req.file ? [req.file] : []);
    if (files.length && !isConfigured()) throw httpError(503, 'Photo uploads are not set up.');
    req.uploadedImages = [];
    for (const file of files) {
      try {
        req.uploadedImages.push(await uploadImage(file.buffer, folder, width, height));
      } catch (uploadError) {
        logger.error(`Photo upload failed: ${uploadError.message}`);
        throw httpError(400, 'A photo could not be uploaded. Check that the file is a valid image.');
      }
    }
    next();
  } catch (failure) {
    next(failure);
  }
});

export const handlePackageImageUpload = handler(upload.array('images', 5), 'travelhub/packages', 1200, 800);
export const handleDestinationImageUpload = handler(upload.single('image'), 'travelhub/destinations', 800, 600);
