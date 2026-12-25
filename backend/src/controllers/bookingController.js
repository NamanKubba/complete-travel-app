import Booking from '../models/Booking.js';
import Package from '../models/Package.js';
import { email as readEmail, httpError, objectId, paging, phone as readPhone, text, wholeNumber } from '../utils/input.js';
import { isTravelDate } from '../utils/tripDiscovery.js';
import { sendBookingAdminAlert, sendBookingConfirmed, sendBookingReceived } from '../utils/emailService.js';
import logger from '../utils/logger.js';

const statuses = ['pending', 'confirmed', 'cancelled'];

export const createBooking = async (req, res) => {
  const { body } = req;
  const customer = {
    customerName: text(body.customerName, 100), customerEmail: readEmail(body.customerEmail),
    customerPhone: readPhone(body.customerPhone),
  };
  if (customer.customerName.length < 2) throw httpError(400, 'Enter your full name.');
  if (!customer.customerEmail) throw httpError(400, 'Enter a valid email address.');
  if (!customer.customerPhone) throw httpError(400, 'Enter a valid phone number.');
  const travelDate = text(body.travelDate, 10);
  if (!isTravelDate(travelDate) || travelDate < new Date().toISOString().slice(0, 10)) {
    throw httpError(400, 'Choose a travel date that is today or later.');
  }
  const specialRequests = text(body.specialRequests, 500);
  if (body.specialRequests && !specialRequests && String(body.specialRequests).trim()) {
    throw httpError(400, 'Special requests must be 500 characters or fewer.');
  }
  const pkg = await Package.findById(objectId(body.packageId));
  if (!pkg) throw httpError(404, 'Package not found');
  if (pkg.pricingMode === 'quote') throw httpError(409, 'Request a personalized quote for this package.');
  const largestGroup = Math.min(pkg.maxGroupSize || 100, 100);
  const numberOfTravelers = wholeNumber(body.numberOfTravelers, 1, largestGroup);
  if (!numberOfTravelers) throw httpError(400, `This package takes 1 to ${largestGroup} travelers.`);

  const booking = await Booking.create({
    ...customer, packageId: pkg._id, packageTitle: pkg.title, numberOfTravelers, travelDate, specialRequests,
    totalPrice: pkg.price * numberOfTravelers,
    statusHistory: [{ status: 'pending', by: 'customer', at: new Date() }],
  });
  const [customerEmailStatus, staffEmailStatus] = await Promise.all([
    sendBookingReceived(booking), sendBookingAdminAlert(booking),
  ]);
  await Booking.updateOne({ _id: booking._id }, { customerEmailStatus, staffEmailStatus })
    .catch((error) => logger.error(`Booking email status not saved: ${error.message}`));
  logger.info(`Booking request saved: ${booking._id}`);
  res.status(201).json({
    success: true,
    message: 'Request received. Our team will contact you to confirm it.',
    data: { reference: booking._id, status: booking.status, totalPrice: booking.totalPrice },
  });
};

export const getAllBookings = async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const query = statuses.includes(req.query.status) ? { status: req.query.status } : {};
  const [bookings, total] = await Promise.all([
    Booking.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit), Booking.countDocuments(query),
  ]);
  res.json({ success: true, count: bookings.length, total, page, pages: Math.ceil(total / limit) || 1, data: bookings });
};

export const getBookingById = async (req, res) => {
  const booking = await Booking.findById(objectId(req.params.id));
  if (!booking) throw httpError(404, 'Booking not found');
  res.json({ success: true, data: booking });
};

export const updateBookingStatus = async (req, res) => {
  const { status } = req.body;
  if (!statuses.includes(status)) throw httpError(400, 'Invalid status value');
  const id = objectId(req.params.id);
  // Only a real change matches, so clicking twice cannot send two emails.
  let booking = await Booking.findOneAndUpdate({ _id: id, status: { $ne: status } }, {
    $set: { status }, $push: { statusHistory: { status, by: req.admin.email, at: new Date() } },
  }, { returnDocument: 'after' });
  if (!booking) {
    booking = await Booking.findById(id);
    if (!booking) throw httpError(404, 'Booking not found');
    return res.json({ success: true, message: 'Booking already has this status', data: booking });
  }
  if (status === 'confirmed') {
    booking.customerEmailStatus = await sendBookingConfirmed(booking);
    await Booking.updateOne({ _id: id }, { customerEmailStatus: booking.customerEmailStatus });
  }
  return res.json({ success: true, message: 'Booking updated', data: booking });
};

export const getBookingStats = async (_req, res) => {
  const [total, pending, confirmed, cancelled, revenue] = await Promise.all([
    Booking.countDocuments(), ...statuses.map((status) => Booking.countDocuments({ status })),
    Booking.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: null, total: { $sum: '$totalPrice' } } }]),
  ]);
  res.json({ success: true, data: { total, pending, confirmed, cancelled, totalRevenue: revenue[0]?.total || 0 } });
};
