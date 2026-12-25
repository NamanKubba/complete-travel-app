import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getAllTripThemes, getAllDestinations, calculateDestinationPrice } from '../services/api';
import { estimateRange, formatEstimate, rupees } from '../utils/tripQuotes';
import { useCart } from '../context/CartContext';
import Loading from '../components/common/Loading';

const TRIP_TYPES = [
  'Honeymoon',
  'Family',
  'Adventure',
  'Cultural',
  'Beach',
  'Budget',
  'Luxury',
  'Solo',
];

export default function TripPlanner() {
  const navigate = useNavigate();

  const { updateCart, cart } = useCart();

  const [themes, setThemes] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedTheme, setSelectedTheme] = useState(null);
  const [selectedDestinations, setSelectedDestinations] = useState([]);

  const [priceRange, setPriceRange] = useState({
    minPrice: 0,
    maxPrice: 0,
    avgPrice: 0,
  });

  const [formData, setFormData] = useState({
    travelers: 2,
    nights: 5,
    startDate: '',
    endDate: '',
  });

  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [themesRes, destRes] = await Promise.all([
          getAllTripThemes(),
          getAllDestinations(),
        ]);

        setThemes(themesRes.data.data);
        setDestinations(destRes.data.data);
      } catch (err) {
        setError('Failed to load data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleThemeSelect = (theme) => {
    setSelectedTheme(theme);

    setSelectedDestinations([]);

    setPriceRange({
      minPrice: 0,
      maxPrice: 0,
      avgPrice: 0,
    });
  };

  const toggleDestination = (destination) => {
    const exists = selectedDestinations.find(
      (d) => d._id === destination._id
    );

    if (exists) {
      setSelectedDestinations(
        selectedDestinations.filter((d) => d._id !== destination._id)
      );
    } else {
      setSelectedDestinations([...selectedDestinations, destination]);
    }
  };

  const filteredDestinations = selectedTheme
    ? destinations.filter((d) => d.category === selectedTheme)
    : destinations;

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const updateCounter = (field, delta) => {
    setFormData((prev) => ({
      ...prev,
      [field]: Math.min(field === 'travelers' ? 100 : 365, Math.max(1, prev[field] + delta)),
    }));
  };

  const validateForm = () => {
    if (!formData.startDate || !formData.endDate) {
      setError('Please select travel dates');
      return false;
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      setError('End date cannot be before start date');
      return false;
    }

    if (selectedDestinations.length === 0) {
      setError('Please select at least one destination');
      return false;
    }

    setError('');
    return true;
  };

  const calculatePrice = async () => {
    if (!validateForm()) return;

    try {
      const destinations = selectedDestinations.map((destination) => ({
        _id: destination._id, name: destination.name, days: formData.nights,
      }));
      const [economy, standard, luxury] = await Promise.all(
        ['Economy', 'Standard', 'Luxury'].map((budgetTier) =>
          calculateDestinationPrice({ destinations, budgetTier, travelers: formData.travelers })
        )
      );
      if ([economy, standard, luxury].some((tier) => !tier.data.data.grandTotal)) {
        setError('One of these places has no price yet. Contact us and we will price it for you.');
        return;
      }
      setPriceRange({
        minPrice: economy.data.data.grandTotal.total,
        avgPrice: standard.data.data.grandTotal.total,
        maxPrice: luxury.data.data.grandTotal.total,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to calculate price');
    }
  };

  const handleAddToTrip = () => {
    const stops = selectedDestinations.map((dest) => ({
      _id: dest._id, name: dest.name, days: formData.nights, nights: formData.nights,
      image: dest.image, country: dest.country, category: dest.category,
      economyPerNight: dest.economyPerNight, standardPerNight: dest.standardPerNight, luxuryPerNight: dest.luxuryPerNight,
      transportCharge: dest.transportCharge, activitiesCharge: dest.activitiesCharge,
    }));
    updateCart({
      destinations: [...cart.destinations, ...stops],
      startDate: formData.startDate,
      endDate: formData.endDate,
      numberOfTravelers: formData.travelers,
    });

    navigate('/custom-trip');
  };

  if (loading) return <Loading />;

  return (
    <div className="min-h-screen bg-surface-50 py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-surface-900 mb-4 tracking-tight">
            Plan Your Dream Journey
          </h1>

          <p className="text-xl text-surface-500 max-w-2xl mx-auto">
            Create personalized travel experiences with destinations,
            budgets, dates and custom itineraries.
          </p>
        </div>

        {/* Three Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">

          {[
            {
              title: 'I know my destination',
              description:
                'Choose one or more places below and see an estimate.',
              icon: '✈️',
            },

            {
              title: 'I have a shortlist',
              description:
                'Compare destinations and discover the best value for your travel budget.',
              icon: '📍',
            },

            {
              title: 'Inspire Me',
              description:
                'Explore curated destinations and trending experiences around the world.',
              icon: '🧭',
              to: '/find-trip',
            },
          ].map((card, index) => (
            <div
              key={index}
              className="bg-white rounded-3xl p-8 shadow-card hover:shadow-card-hover border border-surface-200/50 transition-all duration-300 hover:-translate-y-2"
            >

              <div className="flex gap-5">

                <div className="w-16 h-16 rounded-2xl bg-primary-100 flex items-center justify-center text-3xl">
                  {card.icon}
                </div>

                <div>
                  <h3 className="font-bold text-primary-600 text-xl mb-3">
                    {card.title}
                  </h3>

                  <p className="text-surface-500 text-sm leading-relaxed">
                    {card.description}
                  </p>
                  {card.to && <Link to={card.to} className="mt-3 inline-block text-sm font-bold text-primary-700 hover:underline">Find a trip that fits</Link>}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Planner Form */}
        <div className="bg-white rounded-3xl shadow-card p-8 border border-surface-200/40 mb-16">

          <h2 className="font-display font-bold text-3xl text-surface-900 mb-10">
            Trip Details
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Travelers */}
            <div>
              <label className="block text-sm font-semibold text-surface-700 mb-2">
                Number of Travellers
              </label>

              <div className="flex items-center justify-between border border-surface-300 rounded-2xl px-4 py-4">

                <button
                  type="button"
                  onClick={() => updateCounter('travelers', -1)}
                  className="text-primary-600 text-2xl font-bold"
                >
                  −
                </button>

                <span className="font-bold text-lg">
                  {formData.travelers} Travellers
                </span>

                <button
                  type="button"
                  onClick={() => updateCounter('travelers', 1)}
                  className="text-primary-600 text-2xl font-bold"
                >
                  +
                </button>
              </div>
            </div>

            {/* Nights */}
            <div>
              <label className="block text-sm font-semibold text-surface-700 mb-2">
                Nights in each place
              </label>

              <div className="flex items-center justify-between border border-surface-300 rounded-2xl px-4 py-4">

                <button
                  type="button"
                  onClick={() => updateCounter('nights', -1)}
                  className="text-primary-600 text-2xl font-bold"
                >
                  −
                </button>

                <span className="font-bold text-lg">
                  {formData.nights} Nights
                </span>

                <button
                  type="button"
                  onClick={() => updateCounter('nights', 1)}
                  className="text-primary-600 text-2xl font-bold"
                >
                  +
                </button>
              </div>
            </div>

            {/* Start Date */}
            <div>
              <label className="block text-sm font-semibold text-surface-700 mb-2">
                Start Date
              </label>

              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleInputChange}
                className="w-full px-4 py-4 rounded-2xl border border-surface-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-sm font-semibold text-surface-700 mb-2">
                End Date
              </label>

              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleInputChange}
                className="w-full px-4 py-4 rounded-2xl border border-surface-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-2xl text-red-600 font-semibold">
              {error}
            </div>
          )}

          {/* Buttons */}
          <div className="flex justify-end gap-4 mt-10">

            <button
              onClick={() =>
                setFormData({
                  travelers: 2,
                  nights: 5,
                  startDate: '',
                  endDate: '',
                })
              }
              className="px-8 py-4 rounded-full border border-surface-300 text-surface-700 hover:bg-surface-100 transition-all duration-300"
            >
              Cancel
            </button>

            <button
              onClick={calculatePrice}
              className="px-10 py-4 rounded-full bg-primary-600 text-white font-semibold hover:bg-primary-700 transition-all duration-300 shadow-lg"
            >
              Calculate Budget
            </button>
          </div>
        </div>

        {/* Trip Types */}
        <div className="mb-16">

          <h2 className="font-display font-bold text-3xl text-surface-900 mb-8">
            Select Trip Style
          </h2>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">

            {TRIP_TYPES.map((type) => {
              const isSelected = selectedTheme === type;

              return (
                <button
                  key={type}
                  onClick={() => handleThemeSelect(type)}
                  className={`rounded-2xl py-6 px-6 font-bold transition-all duration-300 ${isSelected
                      ? 'bg-primary-600 text-white shadow-lg scale-105'
                      : 'bg-white border border-surface-200 hover:border-primary-400 hover:shadow-card'
                    }`}
                >

                  <div className="text-2xl sm:text-3xl md:text-4xl mb-3">
                    {type === 'Honeymoon' && '💑'}
                    {type === 'Family' && '👨‍👩‍👧‍👦'}
                    {type === 'Adventure' && '🏔️'}
                    {type === 'Cultural' && '🏛️'}
                    {type === 'Beach' && '🏖️'}
                    {type === 'Budget' && '💰'}
                    {type === 'Luxury' && '✨'}
                    {type === 'Solo' && '🧑'}
                  </div>

                  <div>{type}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Destinations */}
        {selectedTheme && (
          <div>

            <h2 className="font-display font-bold text-3xl text-surface-900 mb-8">
              Choose Destinations
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">

              {filteredDestinations.map((dest) => {
                const isSelected = selectedDestinations.find(
                  (d) => d._id === dest._id
                );

                return (
                  <button
                    key={dest._id}
                    onClick={() => toggleDestination(dest)}
                    className={`bg-white rounded-3xl overflow-hidden shadow-card transition-all duration-300 border text-left ${isSelected
                        ? 'ring-4 ring-primary-500 scale-[1.02]'
                        : 'border-surface-200/50 hover:shadow-card-hover'
                      }`}
                  >

                    <div className="relative h-52 overflow-hidden">

                      <img
                        src={
                          dest.image ||
                          'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80'
                        }
                        alt={dest.name}
                        className="w-full h-full object-cover"
                      />

                      {isSelected && (
                        <div className="absolute top-4 right-4 bg-primary-600 text-white w-9 h-9 rounded-full flex items-center justify-center font-bold shadow-lg">
                          ✓
                        </div>
                      )}
                    </div>

                    <div className="p-6">

                      <h3 className="font-display font-bold text-xl text-surface-900 mb-2">
                        {dest.name}
                      </h3>

                      <p className="text-surface-500 text-sm mb-4">
                        📍 {dest.country}
                      </p>

                      <div className="flex justify-between items-center">


                        <span className="font-bold text-primary-600">
                          {Number.isFinite(dest.economyPerNight) && Number.isFinite(dest.luxuryPerNight)
                            ? `${rupees(dest.economyPerNight)}–${rupees(dest.luxuryPerNight)} a night`
                            : 'Price on request'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Price Estimate */}
        {priceRange.minPrice > 0 && (
          <div className="mt-16 bg-white rounded-3xl shadow-card p-10 border border-surface-200/50">

            <h2 className="font-display font-bold text-3xl text-surface-900 mb-8">
              Estimated Budget
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

              <div className="bg-primary-50 rounded-2xl p-6 text-center">
                <p className="text-surface-500 font-semibold mb-2">
                  Economy
                </p>

                <h3 className="text-xl lg:text-2xl font-display font-extrabold text-primary-600">
                  {formatEstimate(estimateRange(priceRange.minPrice))}
                </h3>
              </div>

              <div className="bg-emerald-50 rounded-2xl p-6 text-center">
                <p className="text-surface-500 font-semibold mb-2">
                  Standard
                </p>

                <h3 className="text-xl lg:text-2xl font-display font-extrabold text-emerald-600">
                  {formatEstimate(estimateRange(priceRange.avgPrice))}
                </h3>
              </div>

              <div className="bg-amber-50 rounded-2xl p-6 text-center">
                <p className="text-surface-500 font-semibold mb-2">
                  Luxury
                </p>

                <h3 className="text-xl lg:text-2xl font-display font-extrabold text-amber-500">
                  {formatEstimate(estimateRange(priceRange.maxPrice))}
                </h3>
              </div>
            </div>

            <button
              onClick={handleAddToTrip}
              className="w-full mt-10 bg-emerald-600 text-white py-5 rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-all duration-300 shadow-lg"
            >
              Continue To Customize Itinerary →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
