import Destination from '../models/Destination.js';
import { escapeRegex, httpError, isDbConnected, objectId, pick, text, wholeNumber } from '../utils/input.js';
import { budgetTier, priceTrip } from '../utils/pricing.js';
import { deleteCloudinaryImage } from '../utils/cloudinary.js';
import { destinations as sampleDestinations } from '../data/sampleDestinations.js';

const fields = [
  'name', 'country', 'isInternational', 'region', 'description', 'image', 'category', 'economyPerNight',
  'standardPerNight', 'luxuryPerNight', 'transportCharge', 'activitiesCharge', 'difficulty', 'highlights',
  'activities', 'bestTime',
];

const readFields = (req) => {
  const values = pick(req.body, fields);
  if (values.name !== undefined && !text(values.name, 100)) throw httpError(400, 'Enter a destination name.');
  for (const key of ['economyPerNight', 'standardPerNight', 'luxuryPerNight', 'transportCharge', 'activitiesCharge']) {
    if (values[key] === undefined) continue;
    values[key] = wholeNumber(values[key], 0, 100000000);
    if (values[key] === null) throw httpError(400, 'Prices must be whole rupees.');
  }
  if (req.uploadedImages?.length) [values.image] = req.uploadedImages;
  else if (values.image && !/^https:\/\//.test(text(values.image, 1000))) throw httpError(400, 'The photo address must start with https://');
  return values;
};

export const getAllDestinations = async (req, res) => {
  // Sample data is only reachable in development. app.js refuses requests without a database in production.
  if (!isDbConnected()) return res.json({ success: true, count: sampleDestinations.length, data: sampleDestinations });
  const query = {};
  const category = text(req.query.category, 50);
  const search = text(req.query.search, 100);
  if (category) query.category = category;
  if (req.query.international !== undefined) query.isInternational = req.query.international === 'true';
  if (search) query.name = new RegExp(escapeRegex(search), 'i');
  const data = await Destination.find(query).sort('name');
  return res.json({ success: true, count: data.length, data });
};

export const getDestinationById = async (req, res) => {
  const data = await Destination.findById(objectId(req.params.id));
  if (!data) throw httpError(404, 'Destination not found');
  res.json({ success: true, data });
};

export const getDestinationsByCategory = async (req, res) => {
  const data = await Destination.find({ category: text(req.params.category, 50) }).sort('name');
  res.json({ success: true, count: data.length, data });
};

export const createDestination = async (req, res) => {
  const data = await Destination.create(readFields(req));
  res.status(201).json({ success: true, data });
};

export const updateDestination = async (req, res) => {
  const data = await Destination.findById(objectId(req.params.id));
  if (!data) throw httpError(404, 'Destination not found');
  const previousImage = data.image;
  data.set(readFields(req));
  await data.save();
  if (req.uploadedImages?.length) await deleteCloudinaryImage(previousImage);
  res.json({ success: true, data });
};

export const deleteDestination = async (req, res) => {
  const data = await Destination.findByIdAndDelete(objectId(req.params.id));
  if (!data) throw httpError(404, 'Destination not found');
  await deleteCloudinaryImage(data.image);
  res.json({ success: true, message: 'Destination deleted' });
};

export const calculatePriceRange = async (req, res) => {
  const { destinations } = req.body;
  const travelers = wholeNumber(req.body.travelers ?? 1, 1, 100);
  if (!Array.isArray(destinations) || !destinations.length || destinations.length > 30 || !travelers) {
    throw httpError(400, 'Check your destinations and number of travelers.');
  }
  const stops = destinations.map((stop) => ({ name: text(stop?.name, 150), days: wholeNumber(stop?.days, 1, 365) }));
  if (stops.some((stop) => !stop.name || !stop.days)) throw httpError(400, 'Check your destinations and nights.');
  const tier = budgetTier(req.body.budgetTier);
  res.json({ success: true, data: { ...await priceTrip(stops, tier, travelers), budgetTier: tier, travelers } });
};
