import nodemailer from 'nodemailer';
import logger from './logger.js';
import { estimateRange } from './pricing.js';

const BRAND = 'TravelHub';
let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  const { EMAIL_USER, EMAIL_PASSWORD, EMAIL_SERVICE } = process.env;
  if (!EMAIL_USER || !EMAIL_PASSWORD || /^your-.*@gmail\.com$/.test(EMAIL_USER)) return null;
  transporter = nodemailer.createTransport({
    service: EMAIL_SERVICE || 'gmail',
    auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 8000,
  });
  return transporter;
};

// Lets the tests capture mail instead of sending it.
export const setTransporter = (value) => { transporter = value; };

// Never throws. Returns 'sent', 'failed' or 'skipped' so the result can be saved and shown to staff.
const send = async ({ to, subject, html, text }) => {
  const mailer = getTransporter();
  if (!mailer || !to) {
    logger.warn('Email skipped because email settings are missing');
    return 'skipped';
  }
  try {
    await mailer.sendMail({
      from: { name: BRAND, address: process.env.EMAIL_USER }, to,
      subject: subject.replace(/[\r\n]+/g, ' '), html, text,
    });
    return 'sent';
  } catch (error) {
    logger.error(`Email failed: ${error.message}`);
    return 'failed';
  }
};

export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const lines = (value) => escapeHtml(value).replace(/\n/g, '<br>');
const rupees = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;
const day = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const rows = (entries) => `<table style="border-collapse:collapse">${entries
  .filter(([, value]) => value !== undefined && value !== null && value !== '')
  .map(([label, value]) => `<tr><td style="padding:8px;border:1px solid #e5e7eb"><strong>${label}</strong></td><td style="padding:8px;border:1px solid #e5e7eb">${lines(value)}</td></tr>`)
  .join('')}</table>`;
const page = (heading, body) => `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>${heading}</h2>${body}</div>`;

export const sendCodeEmail = (to, name, code, reason) => {
  if (!getTransporter() && process.env.NODE_ENV === 'development') {
    console.log(`Development only. Code for ${to}: ${code}`);
  }
  return send({
    to,
    subject: `Your ${BRAND} code`,
    html: page(`Your ${BRAND} code`, `<p>Hi ${escapeHtml(name)},</p><p>Use this code to ${reason}:</p>
      <p style="font-size:36px;font-weight:bold;letter-spacing:8px">${code}</p>
      <p>It expires in 10 minutes. If you did not ask for it, ignore this email.</p>`),
    text: `Your ${BRAND} code is ${code}. It expires in 10 minutes.`,
  });
};

const bookingRows = (booking) => [
  ['Reference', booking._id], ['Package', booking.packageTitle], ['Travel date', day(booking.travelDate)],
  ['Travelers', booking.numberOfTravelers], ['Total price', rupees(booking.totalPrice)],
  ['Special requests', booking.specialRequests],
];

export const sendBookingReceived = (booking) => send({
  to: booking.customerEmail,
  subject: `We received your booking request: ${booking.packageTitle}`,
  html: page('Request received', `<p>Hi ${escapeHtml(booking.customerName)},</p>
    <p>We have your request. It is <strong>not confirmed yet</strong>. Our team will check availability and contact you.</p>
    ${rows(bookingRows(booking))}`),
});

export const sendBookingConfirmed = (booking) => send({
  to: booking.customerEmail,
  subject: `Booking confirmed: ${booking.packageTitle}`,
  html: page('Your booking is confirmed', `<p>Hi ${escapeHtml(booking.customerName)},</p>${rows(bookingRows(booking))}`),
});

export const sendBookingAdminAlert = (booking) => send({
  to: process.env.ADMIN_EMAIL,
  subject: `New booking request: ${booking.packageTitle}`,
  html: page('New booking request', rows([
    ['Customer', booking.customerName], ['Email', booking.customerEmail], ['Phone', booking.customerPhone],
    ...bookingRows(booking),
  ])),
});

const estimateLabel = ({ shownEstimate, packageId, totalPrice }) => {
  if (shownEstimate?.min != null && shownEstimate?.max != null) return `${rupees(shownEstimate.min)} to ${rupees(shownEstimate.max)}`;
  if (!packageId && totalPrice > 0) {
    const range = estimateRange(totalPrice);
    return `${rupees(range.min)} to ${rupees(range.max)}`;
  }
  return `To be confirmed by ${BRAND}`;
};
const stopList = (trip) => trip.destinations.map((stop) => `${stop.name}, ${stop.days} ${trip.packageId ? 'days' : 'nights'}`).join('\n');

export const sendCustomPackageNotification = (trip) => send({
  to: process.env.ADMIN_EMAIL,
  subject: `New trip request: ${trip.title}`,
  html: page('New trip request', rows([
    ['Customer', trip.customerName], ['Email', trip.customerEmail], ['Phone', trip.customerPhone],
    ['Departure', trip.origin], ['Destinations', stopList(trip)], ['Travelers', trip.numberOfTravelers],
    ['Start', trip.startDate && day(trip.startDate)], ['Estimate', estimateLabel(trip)],
    ['Special requests', trip.specialRequests],
  ])),
});

export const sendCustomPackageAck = (trip) => (trip.customerEmail ? send({
  to: trip.customerEmail,
  subject: 'We received your trip request',
  html: page('Trip request received', `<p>Hi ${escapeHtml(trip.customerName)},</p>
    <p>Our team will review your request and contact you with what is included and the final price.</p>
    ${rows([['Destinations', stopList(trip)], ['Travelers', trip.numberOfTravelers], ['Estimate', estimateLabel(trip)]])}`),
}) : 'skipped');

export const sendContactNotification = (message) => send({
  to: process.env.ADMIN_EMAIL,
  subject: `New contact message from ${message.name}`,
  html: page('New contact message', rows([
    ['Name', message.name], ['Email', message.email], ['Phone', message.phone], ['Message', message.message],
  ])),
});
