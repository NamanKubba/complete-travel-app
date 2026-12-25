import { v2 as cloudinary } from 'cloudinary';
import logger from './logger.js';

// Initialize Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const isConfigured = () =>
  !!(process.env.CLOUDINARY_CLOUD_NAME &&
     process.env.CLOUDINARY_API_KEY &&
     process.env.CLOUDINARY_API_SECRET &&
     process.env.CLOUDINARY_CLOUD_NAME !== 'your_cloud_name');

export const uploadImage = (buffer, folder, width, height) => new Promise((resolve, reject) => {
  cloudinary.uploader.upload_stream({
    folder,
    resource_type: 'image',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'heic', 'heif'],
    transformation: [{ width, height, crop: 'fill', quality: 'auto', fetch_format: 'auto' }],
  }, (error, result) => (error ? reject(new Error(error.message)) : resolve(result.secure_url))).end(buffer);
});

/* ── Delete image from Cloudinary ── */
export const deleteCloudinaryImage = async (imageUrl) => {
  if (!isConfigured() || !imageUrl) return;
  try {
    // Extract public_id from URL
    const parts = imageUrl.split('/');
    const filename = parts[parts.length - 1].split('.')[0];
    const folder = parts[parts.length - 2];
    const publicId = `${folder}/${filename}`;
    await cloudinary.uploader.destroy(publicId);
    logger.info(`Deleted cloudinary image: ${publicId}`);
  } catch (err) {
    logger.error('Cloudinary delete error:', err.message);
  }
};

/* ── Upload from URL (for seeding) ── */
export const uploadFromUrl = async (url, folder = 'travelhub/misc') => {
  if (!isConfigured()) return url; // return original if not configured
  try {
    const result = await cloudinary.uploader.upload(url, {
      folder,
      transformation: [{ quality: 'auto' }],
    });
    return result.secure_url;
  } catch (err) {
    logger.warn(`Cloudinary upload from URL failed, using original: ${err.message}`);
    return url;
  }
};

export { cloudinary, isConfigured };
export default cloudinary;