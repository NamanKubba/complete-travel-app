import mongoose from 'mongoose';

export const messageStatuses = ['new', 'handled'];

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: String,
  message: { type: String, required: true },
  status: { type: String, enum: messageStatuses, default: 'new' },
  staffEmail: { type: String, enum: ['pending', 'sent', 'failed', 'skipped'], default: 'pending' },
}, { timestamps: true });
schema.index({ createdAt: -1 });

export default mongoose.model('ContactMessage', schema);
