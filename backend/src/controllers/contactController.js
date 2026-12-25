import ContactMessage, { messageStatuses } from '../models/ContactMessage.js';
import { email as readEmail, httpError, objectId, paging, phone as readPhone, text } from '../utils/input.js';
import { sendContactNotification } from '../utils/emailService.js';
import logger from '../utils/logger.js';

export const createMessage = async (req, res) => {
  const name = text(req.body.name, 100);
  const address = readEmail(req.body.email);
  const number = req.body.phone ? readPhone(req.body.phone) : '';
  const message = text(req.body.message, 3000);
  if (name.length < 2) throw httpError(400, 'Enter your name.');
  if (!address) throw httpError(400, 'Enter a valid email address.');
  if (req.body.phone && !number) throw httpError(400, 'Enter a valid phone number.');
  if (message.length < 10) throw httpError(400, 'Your message must be 10 to 3,000 characters.');
  const saved = await ContactMessage.create({ name, email: address, phone: number, message });
  const staffEmail = await sendContactNotification(saved);
  await ContactMessage.updateOne({ _id: saved._id }, { staffEmail })
    .catch((error) => logger.error(`Message email status not saved: ${error.message}`));
  res.status(201).json({ success: true, message: 'We received your message and will reply as soon as we can.' });
};

export const getMessages = async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const [messages, total] = await Promise.all([
    ContactMessage.find().sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit), ContactMessage.countDocuments(),
  ]);
  res.json({ success: true, total, page, pages: Math.ceil(total / limit) || 1, data: messages });
};

export const updateMessage = async (req, res) => {
  const { status } = req.body;
  if (!messageStatuses.includes(status)) throw httpError(400, 'Invalid status value');
  const message = await ContactMessage.findByIdAndUpdate(objectId(req.params.id), { status }, { returnDocument: 'after' });
  if (!message) throw httpError(404, 'Message not found');
  res.json({ success: true, data: message });
};
