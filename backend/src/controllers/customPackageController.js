import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import CustomPackage, { leadStatuses } from '../models/CustomPackage.js';
import Package from '../models/Package.js';
import { cityKey, experiences, fitsDates, isTravelDate, packageEstimate } from '../utils/tripDiscovery.js';
import {
  sendCustomPackageNotification,
  sendCustomPackageAck,
} from '../utils/emailService.js';
import logger from '../utils/logger.js';
import {
  email as readEmail, httpError, isDbConnected, objectId, paging, phone as readPhone, text,
} from '../utils/input.js';
import { budgetTier as readBudgetTier, priceTrip } from '../utils/pricing.js';

const trim = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export const createCustomPackage = async (req, res, next) => {
  try {
    const {
      startDate, endDate, numberOfTravelers = 1, packageId, source,
      origin, budget, requestedDays, styles, estimateVersion, requiresRequote,
      requestId,
    } = req.body;
    let title = trim(req.body.title, 200);
    let destinations = req.body.destinations;
    const emailInput = req.body.customerEmail || req.body.leadData?.email;
    const phoneInput = req.body.customerPhone || req.body.leadData?.phone;
    const whatsAppInput = req.body.customerWhatsApp || req.body.leadData?.whatsapp;
    const customerName = trim(req.body.customerName || req.body.leadData?.name, 100);
    const customerEmail = readEmail(emailInput);
    const customerPhone = readPhone(phoneInput);
    const customerWhatsApp = readPhone(whatsAppInput);
    const specialRequests = trim(req.body.specialRequests, 2000);

    if (!customerName || (!customerEmail && !customerPhone) ||
        (emailInput && !customerEmail) || (phoneInput && !customerPhone) || (whatsAppInput && !customerWhatsApp) ||
        !Number.isInteger(numberOfTravelers) || numberOfTravelers < 1 || numberOfTravelers > 100 ||
        (startDate && !isTravelDate(startDate)) || (endDate && !isTravelDate(endDate)) ||
        (startDate && endDate && endDate < startDate)) {
      return res.status(400).json({ success: false, message: 'Check your name, contact details, traveler count, and dates.' });
    }

    if (!isDbConnected()) {
      return res.status(503).json({ success: false, message: 'We could not save your request. Please try again shortly.' });
    }

    let packageFields = {};
    if (packageId) {
      if (!mongoose.isObjectIdOrHexString(packageId)) {
        return res.status(400).json({ success: false, message: 'Choose a valid package.' });
      }
      const pkg = await Package.findById(packageId);
      if (!pkg || pkg.pricingMode !== 'quote') {
        return res.status(404).json({ success: false, message: 'This package is no longer available for quote requests.' });
      }
      title = `Quote request — ${pkg.title}`;
      const departure = trim(origin, 100) || pkg.quote.origin;
      const estimate = packageEstimate(pkg, numberOfTravelers);
      const today = new Date().toISOString().slice(0, 10);
      const routeMatches = destinations == null || (
        Array.isArray(destinations) && destinations.length === 1 &&
        cityKey(destinations[0]?.name) === cityKey(pkg.destination) && destinations[0]?.days === pkg.duration
      );
      const applies = !requiresRequote && routeMatches && Boolean(estimate) && cityKey(departure) === cityKey(pkg.quote.origin) &&
        pkg.quote.validThrough >= today && fitsDates(pkg, startDate);
      const version = pkg.updatedAt.toISOString();
      packageFields = {
        packageId: pkg._id,
        packageTitle: pkg.title,
        source: source === 'discovery' ? 'discovery' : 'package',
        origin: departure,
        budget: Number.isSafeInteger(budget) && budget > 0 ? budget : undefined,
        requestedDays: Number.isInteger(requestedDays) && requestedDays >= 1 && requestedDays <= 365 ? requestedDays : undefined,
        experiences: Array.isArray(styles) ? experiences.filter((style) => styles.includes(style)) : [],
        requiresRequote: !applies || Boolean(estimateVersion && estimateVersion !== version),
        shownEstimate: applies && (!estimateVersion || estimateVersion === version)
          ? { ...estimate, version }
          : undefined,
      };
      if (destinations == null) destinations = [{ name: pkg.destination, days: pkg.duration }];
    }

    if (!title || !Array.isArray(destinations) || !destinations.length || destinations.length > 30 ||
        destinations.some((stop) => !trim(stop?.name, 150) || !Number.isInteger(stop?.days) || stop.days < 1 || stop.days > 365)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid route with at least one destination.' });
    }

    const stops = destinations.map((stop) => ({
      name: trim(stop.name, 150), days: stop.days,
      description: trim(stop.description, 500),
    }));
    // The price is worked out here. Any price sent by the browser is ignored.
    let totalPrice;
    const tier = packageId ? undefined : readBudgetTier(req.body.budgetTier);
    if (!packageId) {
      const { breakdown, grandTotal } = await priceTrip(stops, tier, numberOfTravelers);
      totalPrice = grandTotal?.total;
      if (grandTotal) stops.forEach((stop, index) => { stop.costPerDay = breakdown[index].perNight; });
    }
    const submissionId = typeof requestId === 'string' && /^[0-9a-f-]{36}$/i.test(requestId)
      ? createHash('sha256').update(`travelhub-quote:${requestId}`).digest('hex').slice(0, 24)
      : undefined;
    const data = {
      ...(submissionId && { _id: submissionId }),
      userId: 'guest-' + Date.now(), title, destinations: stops, startDate: startDate || undefined, endDate: endDate || undefined,
      numberOfTravelers, specialRequests, customerName, customerEmail, customerPhone, customerWhatsApp,
      totalDays: stops.reduce((total, stop) => total + stop.days, 0),
      totalPrice, budgetTier: tier,
      ...packageFields, status: 'submitted',
      statusHistory: [{ status: 'submitted', by: 'customer', at: new Date() }],
    };
    let customPackage;
    try {
      customPackage = await CustomPackage.create(data);
    } catch (error) {
      if (submissionId && error.code === 11000 && error.keyPattern?._id) {
        return res.json({ success: true, message: 'Your quote request has already been received.' });
      }
      throw error;
    }

    const [staffEmailStatus, customerEmailStatus] = await Promise.all([
      sendCustomPackageNotification(customPackage),
      sendCustomPackageAck(customPackage),
    ]);
    await CustomPackage.updateOne({ _id: customPackage._id }, { staffEmailStatus, customerEmailStatus })
      .catch((error) => logger.error(`Request email status not saved: ${error.message}`));

    logger.info(`Trip request saved: ${customPackage._id}`);
    res.status(201).json({
      success: true,
      message: 'Request received. Our team will contact you.',
      data: { reference: customPackage._id, status: customPackage.status },
    });
  } catch (error) {
    next(error);
  }
};

export const updateLeadStatus = async (req, res) => {
  const { status, quotedTotal, quoteNotes } = req.body;
  if (!leadStatuses.includes(status) || status === 'draft' ||
      (status === 'quoted' && (!Number.isSafeInteger(quotedTotal) || quotedTotal < 0))) {
    throw httpError(400, 'Choose a valid status and enter a quote total in whole rupees when marking as quoted.');
  }
  const lead = await CustomPackage.findByIdAndUpdate(objectId(req.params.id), {
    $set: { status, ...(status === 'quoted' && { quotedTotal, quoteNotes: trim(quoteNotes, 2000) }) },
    $push: { statusHistory: { status, by: req.admin.email, at: new Date() } },
  }, { returnDocument: 'after', runValidators: true });
  if (!lead) throw httpError(404, 'Trip request not found.');
  res.json({ success: true, data: lead });
};

export const getCustomPackage = async (req, res) => {
  const data = await CustomPackage.findById(objectId(req.params.id));
  if (!data) throw httpError(404, 'Custom package not found');
  res.json({ success: true, data });
};

export const getAllCustomPackages = async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const status = text(req.query.status, 20);
  const query = leadStatuses.includes(status) ? { status } : {};
  const [data, total] = await Promise.all([
    CustomPackage.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit), CustomPackage.countDocuments(query),
  ]);
  res.json({ success: true, count: data.length, total, page, pages: Math.ceil(total / limit) || 1, data });
};

export const deleteCustomPackage = async (req, res) => {
  const data = await CustomPackage.findByIdAndDelete(objectId(req.params.id));
  if (!data) throw httpError(404, 'Not found');
  res.json({ success: true, message: 'Custom package deleted' });
};
