import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import VerificationCode from '../models/VerificationCode.js';
import { httpError } from './input.js';

const MINUTE = 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 5;
const invalidCode = () => httpError(400, 'That code is wrong or has expired. Please request a new code.');

const hashCode = (purpose, email, code) =>
  createHmac('sha256', process.env.JWT_SECRET).update(`${purpose}:${email}:${code}`).digest('hex');

// Creates a new code and replaces the old one. Returns the code to be emailed.
export async function issueCode(purpose, email, pending) {
  const now = Date.now();
  const existing = await VerificationCode.findOne({ purpose, email });
  const sameWindow = existing && now - existing.windowStartedAt.getTime() < 60 * MINUTE;
  if (existing && now - existing.lastSentAt.getTime() < 25 * 1000) {
    throw httpError(429, 'Please wait a moment before requesting another code.');
  }
  if (sameWindow && existing.sends >= MAX_SENDS_PER_HOUR) {
    throw httpError(429, 'Too many codes requested. Please try again in an hour.');
  }

  const code = randomInt(100000, 1000000).toString();
  const windowStartedAt = sameWindow ? existing.windowStartedAt : new Date(now);
  const values = {
    codeHash: hashCode(purpose, email, code),
    attempts: 0,
    sends: sameWindow ? existing.sends + 1 : 1,
    windowStartedAt,
    lastSentAt: new Date(now),
    expiresAt: new Date(now + 10 * MINUTE),
    purgeAt: new Date(now + 60 * MINUTE),
    ...(pending && { pending }),
  };
  try {
    if (existing) {
      // Matching on lastSentAt stops two requests at once from both sending.
      const updated = await VerificationCode.updateOne({ _id: existing._id, lastSentAt: existing.lastSentAt }, { $set: values });
      if (!updated.modifiedCount) throw httpError(429, 'Please wait a moment before requesting another code.');
    } else {
      await VerificationCode.create({ purpose, email, ...values });
    }
  } catch (error) {
    if (error.code === 11000) throw httpError(429, 'Please wait a moment before requesting another code.');
    throw error;
  }
  return code;
}

export const findPending = (purpose, email) => VerificationCode.findOne({ purpose, email });

// A code works once and is cancelled after five wrong tries.
export async function consumeCode(purpose, email, code) {
  if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code)) throw invalidCode();
  const entry = await VerificationCode.findOneAndUpdate(
    { purpose, email, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
  );
  const expected = entry && Buffer.from(entry.codeHash, 'hex');
  if (!entry || !timingSafeEqual(expected, Buffer.from(hashCode(purpose, email, code), 'hex'))) throw invalidCode();
  const removed = await VerificationCode.deleteOne({ _id: entry._id, codeHash: entry.codeHash });
  if (!removed.deletedCount) throw invalidCode();
  return entry.pending;
}
