import mongoose from 'mongoose';
import { experiences, isTravelDate } from '../utils/tripDiscovery.js';

const quoteSchema = new mongoose.Schema({
  min: { type: Number, min: 0, max: 1000000000, required: true },
  max: { type: Number, min: 0, max: 1000000000, required: true },
  basis: { type: String, enum: ['person', 'group'], required: true },
  origin: { type: String, trim: true, maxlength: 100, required: true },
  minTravelers: { type: Number, min: 1, max: 100, required: true },
  maxTravelers: { type: Number, min: 1, max: 100, required: true },
  validFrom: { type: String, validate: isTravelDate, required: true },
  validThrough: { type: String, validate: isTravelDate, required: true },
  experiences: [{ type: String, enum: experiences }],
  inclusions: { type: String, trim: true, maxlength: 1000, required: true },
  exclusions: { type: String, trim: true, maxlength: 1000 },
  priceNotes: { type: String, trim: true, maxlength: 500 },
}, { _id: false });

const packageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a package title'],
      trim: true,
      maxlength: [100, 'Title cannot be more than 100 characters'],
    },
    shortDescription: {
      type: String,
      required: [true, 'Please provide a short description'],
      maxlength: [200, 'Short description cannot be more than 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a full description'],
    },
    category: {
      type: String,
      enum: ['Adventure', 'Family', 'Luxury', 'Budget', 'Cultural', 'Beach', 'Domestic', 'International', 'Honeymoon'],
      required: [true, 'Please provide a category'],
    },
    destination: {
      type: String,
      required: [true, 'Please provide a destination'],
    },
    pricingMode: { type: String, enum: ['fixed', 'quote'], default: 'fixed' },
    quote: { type: quoteSchema },
    price: {
      type: Number,
      required: [true, 'Please provide a price'],
      min: [0, 'Price cannot be negative'],
    },
    duration: {
      type: Number,
      required: [true, 'Please provide duration in days'],
      min: [1, 'Duration must be at least 1 day'],
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviews: {
      type: Number,
      default: 0,
    },
    images: {
      type: [String],
      required: [true, 'Please provide at least one image'],
    },
    highlights: [String],
    inclusions: [{ type: String, trim: true, maxlength: 200 }],
    exclusions: [{ type: String, trim: true, maxlength: 200 }],
    includesFlights: { type: Boolean, default: false },
    itinerary: [
      {
        day: Number,
        title: String,
        description: String,
      },
    ],
    maxGroupSize: {
      type: Number,
      min: 1,
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Moderate', 'Hard'],
      default: 'Moderate',
    },
    includesFood: {
      type: Boolean,
      default: false,
    },
    includesAccommodation: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

packageSchema.pre('validate', function () {
  if (this.pricingMode !== 'quote') return;
  const quote = this.quote;
  if (!quote) {
    this.invalidate('quote', 'Enter the estimated price and trip details.');
    return;
  }
  if (!Number.isSafeInteger(quote.min) || !Number.isSafeInteger(quote.max) || quote.min >= quote.max) {
    this.invalidate('quote.max', 'Enter a maximum price greater than the minimum, in whole rupees.');
  }
  if (!Number.isInteger(quote.minTravelers) || !Number.isInteger(quote.maxTravelers) ||
      quote.minTravelers > quote.maxTravelers) {
    this.invalidate('quote.maxTravelers', 'Enter a valid traveler range.');
  }
  if (!Number.isInteger(this.duration)) this.invalidate('duration', 'Enter a duration in whole days.');
  if (quote.validFrom > quote.validThrough) this.invalidate('quote.validThrough', 'Enter a valid end date.');
  if (!quote.experiences.length) this.invalidate('quote.experiences', 'Select at least one experience.');
  // Use the public starting price for existing package filters and sorting.
  this.price = quote.min;
  this.maxGroupSize = quote.maxTravelers;
});

packageSchema.set('toJSON', {
  transform: (_document, data) => {
    if (data.pricingMode === 'quote') delete data.price;
    return data;
  },
});

packageSchema.index({ category: 1, destination: 1 });
packageSchema.index({ createdAt: -1 });
packageSchema.index({ pricingMode: 1, 'quote.validThrough': 1 });
packageSchema.index({ title: 'text', description: 'text', destination: 'text' });

const Package = mongoose.model('Package', packageSchema);

export default Package;
