export const experiences = ['Relaxation', 'Nature', 'Adventure', 'Culture', 'Beach', 'Food'];

export const rupees = (amount) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(amount);

export const formatEstimate = ({ min, max }) => `${rupees(min)}–${rupees(max)}`;

export const packagePriceLabel = (pkg) => pkg.pricingMode === 'quote'
  ? `${formatEstimate(pkg.quote)} / ${pkg.quote.basis === 'person' ? 'person' : 'group'}`
  : `${rupees(pkg.price)} / person`;

export function getPackageEstimate(pkg, travelers, startDate) {
  const { quote, duration } = pkg;
  if (travelers < quote.minTravelers || travelers > quote.maxTravelers) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (quote.validThrough < today) return null;
  if (startDate) {
    const lastDay = new Date(startDate);
    if (Number.isNaN(lastDay.getTime())) return null;
    lastDay.setUTCDate(lastDay.getUTCDate() + duration - 1);
    if (startDate < today || startDate < quote.validFrom || lastDay.toISOString().slice(0, 10) > quote.validThrough) return null;
  }
  const quantity = quote.basis === 'person' ? travelers : 1;
  return { min: quote.min * quantity, max: quote.max * quantity };
}

// Custom trip estimates use this same range on every page and in emails.
export const estimateRange = (total) => ({ min: Math.round(total * 0.85), max: Math.round(total * 1.2) });
