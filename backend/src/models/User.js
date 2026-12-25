import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name:  { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    phone: { type: String },
    password: { type: String, required: true, minlength: 6, select: false },
    role:  { type: String, enum: ['customer'], default: 'customer' },
    avatar: String,
    lastLogin: Date,
    passwordChangedAt: Date,
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password') || this.$locals.passwordIsHashed) return;
  this.password = await bcryptjs.hash(this.password, 10);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.matchPassword = async function (entered) {
  return bcryptjs.compare(entered, this.password);
};

export default mongoose.model('User', userSchema);