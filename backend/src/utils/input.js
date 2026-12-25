import mongoose from 'mongoose';

export const isDbConnected = () => mongoose.connection.readyState === 1;

export const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

// Express 4 does not catch errors thrown by async handlers, so every route goes through this.
export const asyncHandler = (handler) => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch (error) {
    next(error);
  }
};

// Returns trimmed text, or '' when the value is not text or is too long.
export const text = (value, max = 200) => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : '';
};

export const email = (value) => {
  const address = text(value, 254).toLowerCase();
  return /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\.]{2,}$/.test(address) ? address : '';
};

export const phone = (value) => {
  const number = text(value, 32);
  const digits = number.replace(/\D/g, '').length;
  return /^[+\d\s().-]+$/.test(number) && digits >= 7 && digits <= 15 ? number : '';
};

// bcrypt only reads the first 72 bytes, so longer passwords are refused instead of silently cut.
export const newPassword = (value) => {
  if (typeof value !== 'string' || value.length < 10 || Buffer.byteLength(value) > 72) {
    throw httpError(400, 'Password must be 10 to 72 characters long.');
  }
  return value;
};

export const wholeNumber = (value, min, max) => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return Number.isInteger(number) && number >= min && number <= max ? number : null;
};

export const objectId = (value) => {
  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) throw httpError(400, 'Invalid ID.');
  return value;
};

export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const paging = (query, defaultLimit = 20) => {
  const page = wholeNumber(query.page, 1, 100000) ?? 1;
  const limit = wholeNumber(query.limit, 1, 100) ?? defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
};

export const pick = (source, fields) => Object.fromEntries(
  fields.filter((field) => source?.[field] !== undefined).map((field) => [field, source[field]]),
);

const unsafeKey = (value, depth = 0) => {
  if (value === null || typeof value !== 'object') return false;
  if (depth > 10) return true;
  return Object.entries(value).some(([key, child]) =>
    key.startsWith('$') || key === '__proto__' || unsafeKey(child, depth + 1));
};

export const rejectUnsafeKeys = (req, res, next) => (unsafeKey(req.body)
  ? res.status(400).json({ success: false, message: 'Invalid request.' })
  : next());
