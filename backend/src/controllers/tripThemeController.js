import TripTheme from '../models/TripTheme.js';
import { tripThemes as sampleThemes } from '../data/mockData.js';
import { httpError, isDbConnected, objectId, pick } from '../utils/input.js';

const fields = ['name', 'description', 'icon', 'suggestedDestinations', 'avgDuration', 'avgBudget', 'features', 'image'];

export const getAllTripThemes = async (_req, res) => {
  const data = isDbConnected() ? await TripTheme.find().populate('suggestedDestinations') : sampleThemes;
  res.json({ success: true, count: data.length, data });
};

export const getTripThemeById = async (req, res) => {
  const data = await TripTheme.findById(objectId(req.params.id)).populate('suggestedDestinations');
  if (!data) throw httpError(404, 'Trip theme not found');
  res.json({ success: true, data });
};

export const createTripTheme = async (req, res) => {
  res.status(201).json({ success: true, data: await TripTheme.create(pick(req.body, fields)) });
};
