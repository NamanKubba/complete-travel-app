import Destination from '../models/Destination.js';
import { escapeRegex, text } from './input.js';

const rateFields = {
  economy: ['economyPerNight', 'minPrice'],
  standard: ['standardPerNight', 'avgPrice'],
  luxury: ['luxuryPerNight', 'maxPrice'],
};

export const budgetTier = (value) => {
  const tier = text(value, 20).toLowerCase();
  return rateFields[tier] ? tier : 'standard';
};

// Every charge is per traveler. This is the only place a custom trip is priced.
export const destinationCost = (destination, nights, tier, travelers) => {
  const [main, legacy] = rateFields[tier];
  const perNight = destination[main] ?? destination[legacy];
  if (!Number.isFinite(perNight)) return null;
  const accommodation = perNight * nights * travelers;
  const transport = (destination.transportCharge ?? 0) * travelers;
  const activities = (destination.activitiesCharge ?? 0) * travelers;
  return { perNight, accommodation, transport, activities, total: accommodation + transport + activities };
};

// stops: [{ name, days }]. grandTotal is null when any stop has no price on file.
export async function priceTrip(stops, tier, travelers) {
  const names = [...new Set(stops.map((stop) => stop.name.toLowerCase()))];
  const found = await Destination.find({ name: { $in: names.map((name) => new RegExp(`^${escapeRegex(name)}$`, 'i')) } });
  const byName = new Map(found.map((destination) => [destination.name.toLowerCase(), destination]));
  const breakdown = [];
  const unpriced = [];
  const grandTotal = { accommodation: 0, transport: 0, activities: 0, total: 0 };
  for (const stop of stops) {
    const destination = byName.get(stop.name.toLowerCase());
    const cost = destination && destinationCost(destination, stop.days, tier, travelers);
    if (!cost) { unpriced.push(stop.name); continue; }
    breakdown.push({ name: destination.name, nights: stop.days, ...cost });
    for (const key of Object.keys(grandTotal)) grandTotal[key] += cost[key];
  }
  return { breakdown, unpriced, grandTotal: unpriced.length ? null : grandTotal };
}

export const estimateRange = (total) => ({ min: Math.round(total * 0.85), max: Math.round(total * 1.2) });
