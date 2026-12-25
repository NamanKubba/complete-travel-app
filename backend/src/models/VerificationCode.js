import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  purpose: { type: String, enum: ['register', 'customer-reset', 'admin-reset'], required: true },
  email: { type: String, required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sends: { type: Number, default: 1 },
  windowStartedAt: { type: Date, required: true },
  lastSentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  // Pending sign-up details. The password is already hashed here.
  pending: { name: String, phone: String, passwordHash: String },
  purgeAt: { type: Date, required: true },
});
schema.index({ purpose: 1, email: 1 }, { unique: true });
schema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('VerificationCode', schema);
