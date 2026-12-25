import Package from '../models/Package.js';
import { packages as mockPackages } from '../data/mockData.js';
import { experiences, isTravelDate, recommendTrips } from '../utils/tripDiscovery.js';
import { escapeRegex, httpError, isDbConnected, objectId, paging, pick, text, wholeNumber } from '../utils/input.js';
import { deleteCloudinaryImage } from '../utils/cloudinary.js';
import logger from '../utils/logger.js';

const fields = [
  'title', 'shortDescription', 'description', 'category', 'destination', 'pricingMode', 'quote', 'price', 'duration',
  'highlights', 'inclusions', 'exclusions', 'itinerary', 'maxGroupSize', 'difficulty', 'includesFood',
  'includesAccommodation', 'includesFlights',
];
const sorts = ['createdAt', '-createdAt', 'price', '-price', 'duration', '-duration'];

// Photos only come from uploads. Ratings are left out because there are no customer reviews yet.
const readPackageFields = (body) => {
  const values = pick(body, fields);
  for (const field of ['quote', 'highlights', 'inclusions', 'exclusions', 'itinerary']) {
    if (typeof values[field] !== 'string') continue;
    try {
      values[field] = JSON.parse(values[field]);
    } catch {
      throw httpError(400, `Invalid ${field} data.`);
    }
  }
  return values;
};

export const getDiscoveryPackages = async (_req, res, next) => {
  try {
    if (!isDbConnected()) return res.json({ success: true, data: { origins: [] } });
    const today = new Date().toISOString().slice(0, 10);
    const origins = await Package.distinct('quote.origin', {
      pricingMode: 'quote', 'quote.validThrough': { $gte: today },
    });
    return res.json({ success: true, data: { origins: origins.sort() } });
  } catch (error) {
    next(error);
  }
};

export const getRecommendations = async (req, res, next) => {
  try {
    const { origin, days, travelers, budget, styles, startDate } = req.body;
    const today = new Date().toISOString().slice(0, 10);
    if (typeof origin !== 'string' || !origin.trim() || origin.length > 100 ||
        !Number.isInteger(days) || days < 1 || days > 365 ||
        !Number.isInteger(travelers) || travelers < 1 || travelers > 100 ||
        !Number.isSafeInteger(budget) || budget < 1 ||
        !Array.isArray(styles) || !styles.length || styles.length > experiences.length ||
        styles.some((style) => !experiences.includes(style)) ||
        (startDate && (!isTravelDate(startDate) || startDate < today))) {
      return res.status(400).json({ success: false, message: 'Check your trip style, departure city, dates, travelers, and total budget.' });
    }
    if (!isDbConnected()) return res.status(503).json({ success: false, message: 'Trip recommendations are temporarily unavailable.' });
    const packages = await Package.find({ pricingMode: 'quote', 'quote.validThrough': { $gte: today } });
    const matches = recommendTrips(packages, { origin, days, travelers, budget, styles: [...new Set(styles)], startDate });
    logger.info('Trip discovery search', { matchCount: matches.length });
    return res.json({ success: true, data: matches });
  } catch (error) {
    next(error);
  }
};

export const getAllPackages = async (req, res) => {
  const { page, limit, skip } = paging(req.query, 12);
  // Sample data is only reachable in development. app.js refuses requests without a database in production.
  if (!isDbConnected()) {
    return res.json({ success: true, count: mockPackages.length, total: mockPackages.length, pages: 1, data: mockPackages });
  }
  const query = {};
  const category = text(req.query.category, 50);
  const difficulty = text(req.query.difficulty, 20);
  const search = text(req.query.search, 100);
  if (category) query.category = category;
  if (difficulty) query.difficulty = difficulty;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ title: pattern }, { description: pattern }, { destination: pattern }];
  }
  for (const [field, min, max] of [['price', 'minPrice', 'maxPrice'], ['duration', 'minDuration', 'maxDuration']]) {
    const from = wholeNumber(req.query[min], 0, 1000000000);
    const to = wholeNumber(req.query[max], 0, 1000000000);
    if (from !== null || to !== null) query[field] = { ...(from !== null && { $gte: from }), ...(to !== null && { $lte: to }) };
  }
  const sort = sorts.includes(req.query.sortBy) ? req.query.sortBy : '-createdAt';
  const [data, total] = await Promise.all([
    Package.find(query).sort(`${sort} _id`).skip(skip).limit(limit), Package.countDocuments(query),
  ]);
  return res.json({ success: true, count: data.length, total, page, pages: Math.ceil(total / limit) || 1, data });
};

export const getPackageById = async (req, res) => {
  const data = isDbConnected()
    ? await Package.findById(objectId(req.params.id))
    : mockPackages.find((item) => item._id === req.params.id);
  if (!data) throw httpError(404, 'Package not found');
  res.json({ success: true, data });
};

export const createPackage = async (req, res) => {
  if (!req.uploadedImages?.length) throw httpError(400, 'Add at least one photo.');
  const data = await Package.create({ ...readPackageFields(req.body), images: req.uploadedImages });
  res.status(201).json({ success: true, data });
};

export const updatePackage = async (req, res) => {
  const pkg = await Package.findById(objectId(req.params.id));
  if (!pkg) throw httpError(404, 'Package not found');
  const previousImages = [...pkg.images];
  pkg.set(readPackageFields(req.body));
  if (req.uploadedImages?.length) pkg.images = req.uploadedImages;
  if (pkg.pricingMode === 'fixed') pkg.quote = undefined;
  await pkg.save();
  if (req.uploadedImages?.length) await Promise.allSettled(previousImages.map(deleteCloudinaryImage));
  res.json({ success: true, data: pkg });
};

export const deletePackage = async (req, res) => {
  const pkg = await Package.findByIdAndDelete(objectId(req.params.id));
  if (!pkg) throw httpError(404, 'Package not found');
  await Promise.allSettled(pkg.images.map(deleteCloudinaryImage));
  res.json({ success: true, message: 'Package deleted successfully' });
};

export const getPackagesByCategory = async (req, res) => {
  const data = await Package.find({ category: text(req.params.category, 50) }).limit(100);
  res.json({ success: true, count: data.length, data });
};

export const getFeaturedPackages = async (_req, res) => {
  const data = isDbConnected() ? await Package.find().sort('-createdAt').limit(6) : mockPackages.slice(0, 6);
  res.json({ success: true, count: data.length, data });
};
