export const experiences = ['Relaxation', 'Nature', 'Adventure', 'Culture', 'Beach', 'Food'];

export const cityKey = (city) => String(city || '').trim().replace(/\s+/g, ' ').toLowerCase();

export const isTravelDate = (value) => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

export function packageEstimate(pkg, travelers) {
  const { min, max, basis, minTravelers, maxTravelers } = pkg.quote;
  if (travelers < minTravelers || travelers > maxTravelers) return null;
  const quantity = basis === 'person' ? travelers : 1;
  return { min: min * quantity, max: max * quantity, currency: 'INR' };
}

export function fitsDates(pkg, startDate) {
  if (!startDate) return true;
  const lastDay = new Date(startDate);
  lastDay.setUTCDate(lastDay.getUTCDate() + pkg.duration - 1);
  const endDate = lastDay.toISOString().slice(0, 10);
  return startDate >= pkg.quote.validFrom && endDate <= pkg.quote.validThrough;
}

export function recommendTrips(packages, preferences) {
  const { origin, days, travelers, budget, styles, startDate } = preferences;
  const matches = [];

  for (const pkg of packages) {
    if (cityKey(pkg.quote.origin) !== cityKey(origin) || pkg.duration > days || !fitsDates(pkg, startDate)) continue;
    const estimate = packageEstimate(pkg, travelers);
    if (!estimate || estimate.min > budget) continue;

    const matchingStyles = styles.filter((style) => pkg.quote.experiences.includes(style));
    if (matchingStyles.length === 0) continue;
    matches.push({
      package: pkg,
      estimate,
      matchingStyles,
      budgetFit: estimate.max <= budget ? 'within' : 'overlap',
    });
  }

  return matches.sort((a, b) =>
    Number(b.budgetFit === 'within') - Number(a.budgetFit === 'within') ||
    b.matchingStyles.length - a.matchingStyles.length ||
    a.estimate.min - b.estimate.min ||
    a.package.title.localeCompare(b.package.title)
  ).slice(0, 3);
}
