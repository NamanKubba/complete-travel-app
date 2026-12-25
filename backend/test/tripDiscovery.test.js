import assert from 'node:assert/strict';
import test from 'node:test';
import Package from '../src/models/Package.js';
import { packageEstimate, recommendTrips } from '../src/utils/tripDiscovery.js';
import { getPackageEstimate } from '../../frontend/src/utils/tripQuotes.js';

const quote = {
  min: 4500, max: 6000, basis: 'person', origin: 'Pune', minTravelers: 1, maxTravelers: 4,
  validFrom: '2099-01-01', validThrough: '2099-02-01',
  experiences: ['Relaxation', 'Nature'], inclusions: 'Stay and breakfast',
};
const pkg = { title: 'Lakeside stay', destination: 'Lake district', duration: 2, quote };
const preferences = {
  origin: ' pune ', days: 2, travelers: 2, budget: 10000, styles: ['Relaxation'], startDate: '2099-01-20',
};

test('uses the price basis and party size to calculate an estimate', () => {
  assert.deepEqual(packageEstimate(pkg, 2), { min: 9000, max: 12000, currency: 'INR' });
  assert.deepEqual(packageEstimate({ ...pkg, quote: { ...quote, basis: 'group' } }, 2), { min: 4500, max: 6000, currency: 'INR' });
  assert.equal(packageEstimate(pkg, 5), null);
});

test('distinguishes a fully in-budget trip from a range overlapping the budget', () => {
  const alternative = { ...pkg, title: 'Woodland stay', quote: { ...quote, min: 4750, max: 4950 } };
  const result = recommendTrips([pkg, alternative], preferences);
  assert.deepEqual(result.map((match) => [match.package.title, match.budgetFit]), [
    ['Woodland stay', 'within'],
    ['Lakeside stay', 'overlap'],
  ]);
});

test('rejects mismatched trips on city, style, price, duration, dates, or traveler count', () => {
  for (const changes of [
    { origin: 'Mumbai' }, { styles: ['Adventure'] }, { budget: 8999 }, { days: 1 },
    { travelers: 5 }, { startDate: '2099-02-01' },
  ]) {
    assert.deepEqual(recommendTrips([pkg], { ...preferences, ...changes }), [], JSON.stringify(changes));
  }
});

test('returns at most three matches with the most style matches first within budget', () => {
  const options = [
    { ...pkg, title: 'Quiet walk', quote: { ...quote, min: 2500, max: 3000, experiences: ['Relaxation'] } },
    ...['Forest', 'Dunes', 'Lake', 'Garden'].map((title) => ({ ...pkg, title })),
  ];
  const result = recommendTrips(options, { ...preferences, styles: ['Relaxation', 'Nature'], budget: 14000 });
  assert.deepEqual(result.map((match) => match.package.title), ['Dunes', 'Forest', 'Garden']);
});

test('package validation accepts owner estimates and omits the fixed price from the public quote package', async () => {
  const data = { ...pkg, category: 'Domestic', pricingMode: 'quote', shortDescription: 'A break by the water', description: 'Two days outdoors with a stay by the lake' };
  const offer = new Package(data);
  await offer.validate();
  assert.equal(offer.price, quote.min);
  assert.equal(offer.maxGroupSize, 4);
  assert.equal(offer.toJSON().price, undefined);
  await assert.rejects(new Package({ ...data, quote: { ...quote, max: 2000 } }).validate(), /maximum price/i);
  await assert.rejects(new Package({ ...data, quote: { ...quote, validFrom: '2099-02-30' } }).validate(), /validFrom/i);
  const fixed = new Package({ ...data, pricingMode: 'fixed', quote: undefined, price: 5000 });
  await fixed.validate();
  assert.equal(fixed.toJSON().price, 5000);
});

test('the customer display uses the same estimate and rejects a trip that ends outside the price window', () => {
  assert.deepEqual(getPackageEstimate(pkg, 2, preferences.startDate), { min: 9000, max: 12000 });
  assert.equal(getPackageEstimate(pkg, 2, '2099-02-01'), null);
});
