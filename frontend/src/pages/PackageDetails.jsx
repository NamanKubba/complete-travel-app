import React, { useState, useEffect } from 'react';
import { getPackageById, createBooking } from '../services/api';
import { handleApiError } from '../utils/errorHandler';
import { formatEstimate, getPackageEstimate, rupees } from '../utils/tripQuotes';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Calendar, Share2, ChevronLeft, Check } from 'lucide-react';
import { contact } from '../config/contact';

const PackageDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [shared, setShared] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [travelers, setTravelers] = useState(1);
  const [showBookingForm, setShowBookingForm] = useState(false);

  useEffect(() => {
    const fetchPackage = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const res = await getPackageById(id);
        setPkg(res.data.data);
      } catch (err) {
        console.error('Failed to fetch package:', err);
        if (err.response?.status !== 404) setLoadError(handleApiError(err, 'We could not load this package.'));
      } finally {
        setLoading(false);
      }
    };
    fetchPackage();
  }, [id, attempt]);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: pkg.title, url }); return; }
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch { /* The visitor closed the share window. */ }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity }}
          className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full"
        />
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900">{loadError || 'Package not found'}</h2>
          {loadError && (
            <button onClick={() => setAttempt((n) => n + 1)} className="mt-4 mr-3 px-6 py-2 border border-blue-600 text-blue-700 rounded-lg">
              Try again
            </button>
          )}
          <button
            onClick={() => navigate('/packages')}
            className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Packages
          </button>
        </div>
      </div>
    );
  }

  const images = pkg.images?.length ? pkg.images : [pkg.imageUrl || 'https://images.unsplash.com/photo-1552733173-892e5e45d11b?w=800&h=500&fit=crop', ...(pkg.additionalImages || [])];
  const needsQuote = pkg.pricingMode === 'quote';
  const largestGroup = needsQuote ? 100 : Math.min(pkg.maxGroupSize || 100, 100);
  const included = pkg.inclusions?.length ? pkg.inclusions : [
    pkg.includesAccommodation && 'Accommodation', pkg.includesFood && 'Meals', pkg.includesFlights && 'Flights',
  ].filter(Boolean);
  const totalPrice = needsQuote ? undefined : pkg.price * travelers;
  const estimate = needsQuote ? getPackageEstimate(pkg, travelers) : null;

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { staggerChildren: 0.1, delayChildren: 0.2 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
      {/* Sticky Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-200/50 shadow-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <motion.button
            whileHover={{ x: -4 }}
            onClick={() => navigate('/packages')}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors font-medium"
          >
            <ChevronLeft size={24} />
            <span>Back to Packages</span>
          </motion.button>

          <div className="flex gap-3">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              onClick={share}
              aria-label="Share this package"
              className="p-2.5 rounded-full hover:bg-blue-50 transition-colors flex items-center gap-2 text-sm text-slate-600"
            >
              {shared && 'Link copied'}<Share2 size={24} className="text-slate-400" />
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8"
        >
          {/* Left Column: Gallery & Details */}
          <div className="lg:col-span-2 space-y-8">
            {/* Main Image Gallery */}
            <motion.div variants={itemVariants} className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl h-56 sm:h-72 lg:h-[500px] bg-slate-200">
                <motion.img
                  key={selectedImage}
                  initial={{ opacity: 0, scale: 1.05 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                  src={images[selectedImage]}
                  alt={pkg.title}
                  className="w-full h-full object-cover"
                />

              </div>

              {/* Thumbnail Gallery */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {images.map((img, idx) => (
                  <motion.button
                    key={idx}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setSelectedImage(idx)}
                    className={`relative rounded-xl overflow-hidden h-16 sm:h-24 border-3 transition-all ${selectedImage === idx
                        ? 'border-blue-500 shadow-lg ring-2 ring-blue-400/50'
                        : 'border-slate-200 hover:border-slate-300'
                      }`}
                  >
                    <img
                      src={img}
                      alt={`Gallery ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {selectedImage === idx && (
                      <motion.div
                        layoutId="activeGallery"
                        className="absolute inset-0 border-3 border-blue-500 rounded-xl"
                      />
                    )}
                  </motion.button>
                ))}
              </div>
            </motion.div>

            {/* Title & Basic Info */}
            <motion.div variants={itemVariants} className="space-y-4">
              <div>
                <motion.h1
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold text-slate-900 mb-3"
                >
                  {pkg.title}
                </motion.h1>
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin size={20} className="text-blue-600" />
                  <span className="text-lg">{pkg.destination}</span>
                </div>
              </div>
            </motion.div>

            {/* Description */}
            <motion.div
              variants={itemVariants}
              className="bg-white/60 backdrop-blur-sm rounded-2xl p-5 sm:p-8 border border-slate-200/50"
            >
              <h2 className="text-2xl font-bold text-slate-900 mb-4">About This Package</h2>
              <p className="text-slate-700 leading-relaxed text-sm sm:text-base lg:text-lg">{pkg.description}</p>
            </motion.div>

            {pkg.highlights?.length > 0 && <DetailList title="Highlights" items={pkg.highlights} />}
            {!needsQuote && (included.length > 0
              ? <DetailList title="What's Included" items={included} />
              : <p className="text-slate-700">Our team will confirm what is included before you book.</p>)}
            {!needsQuote && pkg.exclusions?.length > 0 && (
              <section>
                <h2 className="text-2xl font-bold text-slate-900 mb-4">Not included</h2>
                <ul className="list-disc pl-5 space-y-1 text-slate-700">{pkg.exclusions.map((item) => <li key={item}>{item}</li>)}</ul>
              </section>
            )}

            <section>
              <h2 className="text-2xl font-bold text-slate-900 mb-6">Day-by-Day Itinerary</h2>
              {pkg.itinerary?.length > 0 ? (
                <ol className="space-y-3">
                  {pkg.itinerary.map((day, idx) => (
                    <li key={day._id || idx} className="flex gap-4 p-5 bg-white rounded-xl shadow-sm border border-slate-200/50">
                      <span className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm shrink-0">{day.day || idx + 1}</span>
                      <div>
                        <p className="font-semibold text-slate-900">{day.title || `Day ${day.day || idx + 1}`}</p>
                        {day.description && <p className="mt-1 text-slate-700 whitespace-pre-line">{day.description}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-slate-700">Our team will share the day-by-day plan when they contact you.</p>}
            </section>
          </div>

          {/* Right Column: Booking Card */}
          <motion.div variants={itemVariants} className="lg:col-span-1">
            <div className="sticky top-24 space-y-5">
              {/* Price Card - Premium */}
              <motion.div
                whileHover={{ y: -6 }}
                className="bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800 rounded-2xl p-7 text-white shadow-2xl border border-blue-400/20"
              >
                <div className="space-y-6">
                  <div>
                    <p className="text-blue-100 text-sm font-medium mb-1">{needsQuote ? 'Estimated group total' : 'Total Price'}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl sm:text-3xl font-bold">
                        {needsQuote ? (estimate ? formatEstimate(estimate) : 'Ask for a quote') : rupees(totalPrice)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 pb-6 border-b border-blue-500/30">
                    <div className="flex items-center justify-between text-blue-100">
                      <span className="flex items-center gap-2">
                        <Calendar size={18} />
                        Duration
                      </span>
                      <span className="font-semibold">{pkg.duration} Days</span>
                    </div>
                    <div className="flex items-center justify-between text-blue-100">
                      <span>{needsQuote ? 'Departure city' : 'Per Person'}</span>
                      <span className="font-semibold">{needsQuote ? pkg.quote.origin : rupees(pkg.price)}</span>
                    </div>
                    {needsQuote && (
                      <div className="space-y-2 text-sm text-blue-100">
                        <p><strong>Includes</strong> {pkg.quote.inclusions}</p>
                        {pkg.quote.exclusions && <p><strong>Extra costs</strong> {pkg.quote.exclusions}</p>}
                        <p>{pkg.quote.priceNotes || 'Your consultant will confirm availability and the final price.'}</p>
                      </div>
                    )}
                  </div>

                  {/* Traveler Counter */}
                  <div>
                    <label className="block text-sm font-semibold mb-4">Number of Travelers</label>
                    <div className="flex items-center gap-2 bg-blue-500/30 rounded-xl p-2 backdrop-blur-sm">
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setTravelers(Math.max(1, travelers - 1))}
                        className="w-10 h-10 rounded-lg bg-blue-400 hover:bg-blue-300 transition-colors flex items-center justify-center font-bold text-lg"
                      >
                        −
                      </motion.button>
                      <span className="flex-1 text-center font-bold text-lg">{travelers}</span>
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setTravelers(Math.min(largestGroup, travelers + 1))}
                        className="w-10 h-10 rounded-lg bg-blue-400 hover:bg-blue-300 transition-colors flex items-center justify-center font-bold text-lg"
                      >
                        +
                      </motion.button>
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => needsQuote ? navigate(`/find-trip?package=${pkg._id}`, { state: { travelers } }) : setShowBookingForm(true)}
                    className="w-full bg-white text-blue-700 font-bold py-3.5 rounded-xl hover:bg-blue-50 transition-all shadow-lg hover:shadow-xl"
                  >
                    {needsQuote ? 'Get my quote' : 'Request This Trip'}
                  </motion.button>
                  {needsQuote && (
                    <Link to={`/custom-trip?package=${pkg._id}`} state={{ travelers, source: 'package' }}
                      className="block text-center text-sm font-semibold text-white hover:underline">
                      Customize this trip
                    </Link>
                  )}
                </div>
              </motion.div>

              {!needsQuote && (
                <p className="p-4 bg-white rounded-xl border border-slate-200/50 text-sm text-slate-700">
                  You do not pay now. Our team checks availability and contacts you to confirm.
                </p>
              )}

              {/* Contact Card */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                whileHover={{ y: -2 }}
                className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-5 border border-amber-200/50 shadow-sm"
              >
                <p className="text-sm font-semibold text-slate-900 mb-2">Need Assistance?</p>
                <p className="text-sm text-slate-600">
                  {contact.phone && <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`} className="block font-bold text-slate-900">{contact.phone}</a>}
                  <Link to="/contact" className="font-bold text-slate-900 underline">Send us a message</Link>
                </p>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Booking Modal */}
      {showBookingForm && !needsQuote && (
        <BookingModal
          pkg={pkg}
          travelers={travelers}
          totalPrice={totalPrice}
          onClose={() => setShowBookingForm(false)}
        />
      )}
    </div>
  );
};

const DetailList = ({ title, items }) => (
  <section>
    <h2 className="text-2xl font-bold text-slate-900 mb-6">{title}</h2>
    <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((item, idx) => (
        <li key={idx} className="flex items-center gap-4 p-4 bg-white rounded-xl shadow-sm border border-slate-200/50">
          <span className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center shrink-0"><Check size={18} className="text-white" /></span>
          <span className="text-slate-700 font-medium">{item}</span>
        </li>
      ))}
    </ul>
  </section>
);


const BookingModal = ({ pkg, travelers, totalPrice, onClose }) => {
  const [formData, setFormData] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    travelDate: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const [bookingError, setBookingError] = useState('');
  const [bookingReference, setBookingReference] = useState('');
  const today = new Date().toISOString().slice(0, 10);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setBookingError('');
    try {
      const response = await createBooking({
        packageId: pkg._id,
        customerName: formData.customerName,
        customerEmail: formData.customerEmail,
        customerPhone: formData.customerPhone,
        numberOfTravelers: travelers,
        travelDate: formData.travelDate,
        specialRequests: formData.specialRequests || '',
      });
      setBookingReference(response.data.data.reference);
    } catch (err) {
      setBookingError(handleApiError(err, 'Booking failed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-8 shadow-2xl border border-slate-200/50 max-h-[90vh] overflow-y-auto"
      >
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-5">{bookingReference ? 'Request received' : 'Request this trip'}</h2>

        {bookingReference ? (
          <div role="status" className="space-y-4 text-slate-700">
            <p>Your trip is not confirmed yet. Our team will check availability and contact you.</p>
            <p className="text-sm">Reference: <strong className="break-all">{bookingReference}</strong></p>
            <button type="button" onClick={onClose} className="w-full px-4 py-3 bg-blue-600 text-white font-semibold rounded-xl">Done</button>
          </div>
        ) : <form onSubmit={handleSubmit} className="space-y-5">
          {/* Form Fields */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2.5">Full Name</label>
            <motion.input
              whileFocus={{ scale: 1.02 }}
              type="text"
              name="customerName"
              value={formData.customerName}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="Your full name"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2.5">Email Address</label>
            <motion.input
              whileFocus={{ scale: 1.02 }}
              type="email"
              name="customerEmail"
              value={formData.customerEmail}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2.5">Phone Number</label>
            <motion.input
              whileFocus={{ scale: 1.02 }}
              type="tel"
              name="customerPhone"
              value={formData.customerPhone}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="+91 98765 43210"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2.5">Travel Date</label>
            <motion.input
              whileFocus={{ scale: 1.02 }}
              type="date"
              name="travelDate"
              min={today}
              value={formData.travelDate}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              required
            />
          </div>

          {/* Price Summary */}
          <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-5 border border-slate-200/50">
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-700">
                <span>Price per person:</span>
                <span className="font-semibold">{rupees(pkg.price)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Number of travelers:</span>
                <span className="font-semibold">×{travelers}</span>
              </div>
              <div className="border-t border-slate-300 pt-3 flex justify-between font-bold text-slate-900 text-base">
                <span>Total price:</span>
                <span className="text-blue-600">{rupees(totalPrice)}</span>
              </div>
            </div>
          </div>

          {/* Special Requests */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2.5">Special Requests <span className="text-slate-400 font-normal">(optional)</span></label>
            <textarea
              name="specialRequests"
              value={formData.specialRequests || ''}
              onChange={handleChange}
              rows={2}
              maxLength={500}
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
              placeholder="Dietary requirements, room preferences..."
            />
          </div>

          {bookingError && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {bookingError}
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 pt-4">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 border-2 border-slate-300 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 transition-colors"
            >
              Cancel
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:shadow-lg disabled:opacity-50 transition-all"
            >
              {isSubmitting ? 'Sending...' : 'Send request'}
            </motion.button>
          </div>
        </form>}
      </motion.div>
    </motion.div>
  );
};

export default PackageDetails;
