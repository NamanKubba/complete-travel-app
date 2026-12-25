import mongoose from 'mongoose';

export const leadStatuses = ['draft', 'submitted', 'contacted', 'quoted', 'confirmed', 'cancelled'];

const customPackageSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    // Customer contact info (added so we can email them)
    customerName: {
      type: String,
      default: '',
    },
    customerEmail: {
      type: String,
      default: '',
      lowercase: true,
    },
    customerPhone: {
      type: String,
      default: '',
    },
    customerWhatsApp: String,
    source: { type: String, enum: ['custom_builder', 'discovery', 'package'], default: 'custom_builder' },
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package' },
    packageTitle: String,
    origin: String,
    budget: Number,
    requestedDays: Number,
    experiences: [String],
    requiresRequote: Boolean,
    shownEstimate: {
      min: Number,
      max: Number,
      currency: String,
      version: String,
    },
    quotedTotal: { type: Number, min: 0 },
    quoteNotes: String,
    budgetTier: { type: String, enum: ['economy', 'standard', 'luxury'] },
    statusHistory: [{ _id: false, status: String, by: String, at: Date }],
    customerEmailStatus: String,
    staffEmailStatus: String,
    destinations: [
      {
        name: String,
        days: Number,
        description: String,
        costPerDay: Number,
      },
    ],
    startDate: Date,
    endDate: Date,
    numberOfTravelers: {
      type: Number,
      default: 1,
    },
    totalDays: Number,
    totalPrice: Number,
    specialRequests: String,
    status: {
      type: String,
      enum: leadStatuses,
      default: 'draft',
    },
  },
  { timestamps: true }
);

customPackageSchema.index({ status: 1, createdAt: -1 });
customPackageSchema.index({ createdAt: -1 });

const CustomPackage = mongoose.model('CustomPackage', customPackageSchema);
export default CustomPackage;
