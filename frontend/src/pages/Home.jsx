import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plane, MapPin, ArrowRight, Clock, Sparkles, Headphones, IndianRupee, Plus,
  Minus, Route, ShoppingCart, X,
} from 'lucide-react';
import { getFeaturedPackages, getAllDestinations } from '../services/api';
import Loading from '../components/common/Loading';
import { useCart } from '../context/CartContext';
import { estimateRange, formatEstimate, packagePriceLabel } from '../utils/tripQuotes';

/* ── Helpers ── */
function fmt(n) {
  if (!n) return '₹0';
  if (n >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
  if (n >= 1000) return '₹' + Math.round(n / 1000) + 'k';
  return '₹' + n;
}

const DEST_SUGGESTIONS = [
  'Goa', 'Manali', 'Kashmir', 'Shimla', 'Jaipur', 'Udaipur', 'Jaisalmer',
  'Kerala', 'Andaman', 'Mumbai', 'Bali', 'Dubai', 'Thailand', 'Singapore',
  'Maldives', 'Vietnam', 'Turkey', 'Switzerland',
];

/* ── Destination Card on homepage ── */
function DestCard({ dest }) {
  return (
    <Link to={`/packages?search=${encodeURIComponent(dest.name)}`}
      className="group relative rounded-2xl overflow-hidden aspect-[3/4] block flex-shrink-0 w-40 md:w-48">
      <img src={dest.image || `https://images.unsplash.com/photo-1507525428034?w=300&q=70`}
        alt={dest.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-3">
        <div className="font-bold text-white text-sm">{dest.name}</div>
        <div className="text-white/70 text-xs mt-0.5">
          {dest.economyPerNight > 0 ? `From ${fmt(dest.economyPerNight)} a night` : dest.country}
        </div>
      </div>
    </Link>
  );
}

/* ── Package Card for homepage featured ── */
function FeaturedCard({ pkg }) {
  const img = pkg.images?.[0] || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&q=80';
  return (
    <Link to={`/packages/${pkg._id}`}
      className="group bg-white rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-300 border border-surface-100 flex-shrink-0 w-64 md:w-72">
      <div className="relative h-44 overflow-hidden">
        {pkg.isBestSeller && <span className="absolute top-3 left-3 z-10 bg-red-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">Best Seller</span>}
        {pkg.category === 'Luxury' && <span className="absolute top-3 left-3 z-10 bg-amber-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">Luxury</span>}
        <img src={img} alt={pkg.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="font-display font-bold text-surface-900 text-sm leading-tight line-clamp-1 group-hover:text-primary-600 transition-colors">{pkg.title}</h3>
        </div>
        <div className="text-xs text-surface-400 mb-3 flex items-center gap-2">
          <Clock className="w-3 h-3" />{pkg.duration}D/{Math.max(1, pkg.duration - 1)}N
          <MapPin className="w-3 h-3 ml-1" />{pkg.destination}
        </div>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] text-surface-400">{pkg.pricingMode === 'quote' ? 'Estimated range' : 'Price'}</div>
            <div className="font-display font-extrabold text-lg text-primary-600 flex items-center">
              {packagePriceLabel(pkg)}
            </div>
          </div>
          <span className="text-xs font-bold text-primary-600 bg-primary-50 px-3 py-1.5 rounded-xl group-hover:bg-primary-600 group-hover:text-white transition-all">View →</span>
        </div>
      </div>
    </Link>
  );
}

/* ── Hero Search (Holiday Packages tab only) ── */
function PackagesSearch({ navigate }) {
  const [to, setTo] = useState('');
  const [subTab, setSubTab] = useState('Search');
  const [showToDD, setShowToDD] = useState(false);
  const toRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (toRef.current && !toRef.current.contains(e.target)) setShowToDD(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const SUB_TABS = [
    { label: 'Search', category: '' },
    { label: 'Honeymoon', category: 'Honeymoon' },
    { label: 'Adventure', category: 'Adventure' },
    { label: 'Family', category: 'Family' },
    { label: 'Luxury', category: 'Luxury' },
    { label: 'Beach', category: 'Beach' },
  ];

  const handleSearch = () => {
    const activeTab = SUB_TABS.find(t => t.label === subTab);
    const params = new URLSearchParams();
    if (to.trim()) params.set('search', to.trim());
    if (activeTab?.category) params.set('category', activeTab.category);
    navigate(`/packages${params.toString() ? '?' + params.toString() : ''}`);
  };

  return (
    <div>
      {/* Sub tabs */}
      <div className="flex gap-1 mb-5 overflow-x-auto pb-1">
        {SUB_TABS.map(t => (
          <button key={t.label} onClick={() => setSubTab(t.label)}
            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all shrink-0 ${subTab === t.label ? 'bg-primary-600 text-white shadow-md' : 'bg-surface-100 text-surface-600 hover:bg-surface-200'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Fields */}
      <div className="border border-surface-200 rounded-2xl mb-5 bg-white">
        {/* To */}
        <div ref={toRef} className="relative p-4 search-field-box min-w-0">
          <div className="text-[11px] font-bold text-surface-400 uppercase mb-1 leading-tight truncate">WHERE DO YOU WANT TO GO?</div>
          <input value={to} onChange={e => setTo(e.target.value)} onFocus={() => setShowToDD(true)}
            placeholder="Type a destination..."
            className="w-full font-bold text-surface-800 text-base bg-transparent border-0 p-0 focus:outline-none focus:ring-0 placeholder:text-surface-300 placeholder:font-normal" />
          <div className="text-xs text-surface-400 mt-0.5">India or International</div>
          {showToDD && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-surface-200 rounded-xl shadow-xl z-50 max-h-52 overflow-y-auto">
              {DEST_SUGGESTIONS.filter(c => c.toLowerCase().includes(to.toLowerCase())).map(c => (
                <button key={c} onClick={() => { setTo(c); setShowToDD(false); }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-surface-50 transition-colors">{c}</button>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* CTA */}
      <div className="flex justify-center">
        <button onClick={handleSearch}
          className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-extrabold text-sm sm:text-base px-8 sm:px-16 py-3.5 sm:py-4 rounded-full shadow-xl hover:shadow-indigo-500/30 transition-all duration-300 tracking-wide uppercase w-full sm:w-auto">
          SEARCH PACKAGES
        </button>
      </div>
    </div>
  );
}

/* ── Trip Builder (Customize Trip tab) ── */
function TripBuilderSearch({ navigate }) {
  const { cart, addDestination, removeDestination, updateCart, setBudgetType, setTravelers } = useCart();
  const [destInput, setDestInput] = useState('');
  const [destDays, setDestDays] = useState(3);
  const [showDD, setShowDD] = useState(false);
  const [allDests, setAllDests] = useState([]);

  useEffect(() => {
    getAllDestinations().then(r => setAllDests(r.data.data || [])).catch(() => { });
  }, []);

  const filtered = allDests.filter(d => !destInput || d.name.toLowerCase().includes(destInput.toLowerCase())).slice(0, 7);

  const TIER_COLORS = { Economy: 'bg-emerald-500', Standard: 'bg-blue-500', Luxury: 'bg-violet-600' };

  const totalDays = cart.totalDays;
  const estimate = cart.totalPrice > 0 ? formatEstimate(estimateRange(cart.totalPrice)) : 'Our team will price this trip';

  return (
    <div>
      {/* Row 1: trip config */}
      <div className="grid grid-cols-2 md:grid-cols-4 border border-surface-200 rounded-2xl divide-y md:divide-y-0 md:divide-x divide-surface-200 mb-5 bg-white">
        {/* Travelers */}
        <div className="p-4">
          <div className="text-[11px] font-bold text-surface-400 uppercase tracking-wider mb-2">TRAVELERS</div>
          <div className="flex items-center gap-3">
            <button onClick={() => setTravelers(Math.max(1, cart.numberOfTravelers - 1))} className="w-7 h-7 rounded-full bg-surface-100 hover:bg-primary-100 flex items-center justify-center transition-colors"><Minus className="w-3.5 h-3.5 text-surface-600" /></button>
            <span className="font-bold text-surface-800 text-lg w-5 text-center">{cart.numberOfTravelers}</span>
            <button onClick={() => setTravelers(Math.min(20, cart.numberOfTravelers + 1))} className="w-7 h-7 rounded-full bg-surface-100 hover:bg-primary-100 flex items-center justify-center transition-colors"><Plus className="w-3.5 h-3.5 text-surface-600" /></button>
          </div>
        </div>

        {/* Start Date */}
        <div className="p-4">
          <div className="text-[11px] font-bold text-surface-400 uppercase tracking-wider mb-2">START DATE</div>
          <input type="date" value={cart.startDate} onChange={e => updateCart({ startDate: e.target.value })}
            className="w-full font-bold text-surface-800 text-sm bg-transparent border-0 p-0 focus:outline-none focus:ring-0" />
        </div>

        {/* Budget */}
        <div className="p-4 md:col-span-2">
          <div className="text-[11px] font-bold text-surface-400 uppercase tracking-wider mb-2">BUDGET TIER</div>
          <div className="flex gap-2">
            {['Economy', 'Standard', 'Luxury'].map(tier => (
              <button key={tier} onClick={() => setBudgetType(tier.toLowerCase())}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${cart.budgetType === tier.toLowerCase() ? TIER_COLORS[tier] + ' text-white border-transparent' : 'border-surface-200 text-surface-500 hover:border-primary-400'}`}>
                {tier}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Add destination */}
      <div className="border border-dashed border-primary-200 rounded-2xl p-4 mb-4 bg-primary-50/30">
        <div className="flex items-center gap-2 mb-3">
          <Route className="w-4 h-4 text-primary-500" />
          <span className="text-sm font-bold text-primary-700">Build Your Route</span>
        </div>
        <div className="flex gap-2 relative">
          <input value={destInput} onChange={e => { setDestInput(e.target.value); setShowDD(true); }} onFocus={() => setShowDD(true)}
            placeholder="Add destination (Goa, Bali, Kashmir…)"
            className="flex-1 border border-surface-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-300" />
          {showDD && (destInput || filtered.length > 0) && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-surface-200 rounded-xl shadow-xl z-50 max-h-48 overflow-y-auto">
              {filtered.map(d => (
                <button key={d._id} onClick={() => { addDestination({ _id: d._id, name: d.name, days: destDays, economyPerNight: d.economyPerNight, standardPerNight: d.standardPerNight, luxuryPerNight: d.luxuryPerNight, transportCharge: d.transportCharge, activitiesCharge: d.activitiesCharge }); setDestInput(''); setShowDD(false); }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary-50 flex items-center gap-3 transition-colors">
                  {d.image && <img src={d.image} className="w-7 h-7 rounded-lg object-cover" alt="" />}
                  <div>
                    <div className="font-semibold text-surface-800">{d.name}</div>
                    <div className="text-xs text-surface-400">{d.country} · Std: {fmt(d.standardPerNight)}/N</div>
                  </div>
                </button>
              ))}
              {destInput && filtered.length === 0 && (
                <button onClick={() => { addDestination({ name: destInput.trim(), days: destDays }); setDestInput(''); setShowDD(false); }}
                  className="w-full text-left px-4 py-3 text-sm text-primary-600 font-semibold hover:bg-primary-50">
                  + Add "{destInput}" manually
                </button>
              )}
            </div>
          )}
          <div className="flex items-center gap-1 border border-surface-200 rounded-xl px-3 py-2.5 bg-white">
            <button onClick={() => setDestDays(d => Math.max(1, d - 1))} className="text-surface-400 hover:text-primary-600"><Minus className="w-3 h-3" /></button>
            <span className="font-bold text-surface-700 text-sm w-10 text-center">{destDays}N</span>
            <button onClick={() => setDestDays(d => Math.min(30, d + 1))} className="text-surface-400 hover:text-primary-600"><Plus className="w-3 h-3" /></button>
          </div>
        </div>
      </div>

      {/* Route pills */}
      {cart.destinations.length > 0 && (
        <div className="border border-surface-200 rounded-2xl overflow-hidden mb-4">
          <div className="bg-surface-50 px-4 py-2.5 flex items-center justify-between border-b border-surface-100 text-xs">
            <span className="font-bold text-surface-500 uppercase tracking-wider flex items-center gap-1.5">
              <ShoppingCart className="w-3.5 h-3.5" /> {cart.destinations.length} stops · {totalDays} nights
            </span>
            <span className="font-bold text-primary-600">{estimate}</span>
          </div>
          <div className="p-3 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 px-3 py-1.5 bg-green-50 border border-green-200 rounded-full text-xs font-bold text-green-700">
              <Plane className="w-3 h-3" /> Origin
            </div>
            {cart.destinations.map((dest, i) => (
              <div key={i} className="flex items-center gap-1">
                <ArrowRight className="w-3 h-3 text-surface-300 shrink-0" />
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-surface-200 rounded-full text-xs font-semibold text-surface-700 group hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <MapPin className="w-3 h-3 text-primary-500" />
                  {dest.name} <span className="text-surface-400 font-normal">{dest.days}N</span>
                  <button onClick={() => removeDestination(i)} className="ml-0.5 text-surface-300 hover:text-red-500 transition-colors"><X className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {cart.destinations.length === 0 && (
        <div className="text-center py-3 text-surface-400 text-sm flex items-center justify-center gap-2">
          <Route className="w-4 h-4 text-surface-300" /> Add destinations above to build your route
        </div>
      )}

      {/* CTA */}
      <div className="flex justify-center mt-4">
        <button onClick={() => navigate('/custom-trip')} disabled={cart.destinations.length === 0}
          className="bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base px-8 sm:px-16 py-3.5 sm:py-4 rounded-full shadow-xl hover:shadow-orange-500/30 transition-all duration-300 tracking-wide uppercase flex items-center gap-2 w-full sm:w-auto justify-center">
          <ShoppingCart className="w-5 h-5" />
          {cart.destinations.length === 0 ? 'ADD DESTINATIONS' : `PLAN TRIP · ${totalDays}N`}
        </button>
      </div>
    </div>
  );
}

/* ══════════════════ MAIN HOME ══════════════════ */
export default function Home() {
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('packages');

  useEffect(() => {
    Promise.all([
      getFeaturedPackages().then(r => setPackages(Array.isArray(r?.data?.data) ? r.data.data : [])).catch(() => []),
      getAllDestinations().then(r => setDestinations(r?.data?.data || [])).catch(() => []),
    ]).finally(() => setLoading(false));
  }, []);


  return (
    <div className="min-h-screen bg-white">

      {/* ── HERO ── */}
      <section className="relative min-h-[88vh] flex items-center overflow-hidden bg-gradient-to-br from-slate-900 via-primary-950 to-slate-900">
        <div className="absolute inset-0">
          <img src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1400&q=70" alt="hero" className="w-full h-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/80 via-slate-900/40 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-16 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-12 items-center">

            {/* Left — headline */}
            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }}>
              <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 text-white/80 text-xs font-semibold px-4 py-2 rounded-full mb-6">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Your Journey, Our Expertise
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-white leading-tight mb-4">
                Discover the World's<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-300 to-accent-400">Most Beautiful</span><br />
                Places
              </h1>
              <p className="text-white/60 text-sm italic mb-2">with Dreams &amp; Affordability ✨</p>
              <p className="text-white/70 text-lg mb-8 leading-relaxed max-w-md">
                Ready-made packages and custom trips, planned with you.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
                <Link to="/packages" className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-8 py-4 rounded-2xl transition-all shadow-xl shadow-primary-900/30 flex items-center gap-2 text-sm">
                  Explore Packages <ArrowRight className="w-4 h-4" />
                  <span className="text-white/60 text-xs font-normal ml-1">Handpicked deals</span>
                </Link>
                <Link to="/custom-trip" className="bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 text-white font-bold px-8 py-4 rounded-2xl transition-all flex items-center gap-2 text-sm">
                  Build Custom Trip <ArrowRight className="w-4 h-4" />
                  <span className="text-white/50 text-xs font-normal ml-1">Plan your dream trip</span>
                </Link>
              </div>

            </motion.div>

            {/* Right — Search Widget */}
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}>
              <div className="bg-white rounded-3xl shadow-2xl p-4 sm:p-6">
                {/* Tabs */}
                <div className="flex gap-1 bg-surface-100 rounded-2xl p-1 mb-6">
                  <button onClick={() => setActiveTab('packages')}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'packages' ? 'bg-white shadow-md text-primary-700' : 'text-surface-500 hover:text-surface-700'}`}>
                    🏖️ Holiday Packages
                  </button>
                  <button onClick={() => setActiveTab('customize')}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'customize' ? 'bg-white shadow-md text-orange-600' : 'text-surface-500 hover:text-surface-700'}`}>
                    ✏️ Customize Trip
                  </button>
                </div>
                {activeTab === 'packages'
                  ? <PackagesSearch navigate={navigate} />
                  : <TripBuilderSearch navigate={navigate} />
                }
                <div className="mt-5 border-t border-surface-100 pt-4 text-center text-sm text-surface-600">
                  Not sure where to go? <Link to="/find-trip" className="font-bold text-primary-700 hover:underline">Find a trip that fits</Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── POPULAR DESTINATIONS ── */}
      {destinations.length > 0 && (
        <section className="py-14 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-8">
              <div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-surface-900">Popular Destinations</h2>
                <p className="text-surface-400 mt-1 text-sm">Places you can add to your trip</p>
              </div>
              <Link to="/packages" className="text-primary-600 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all">
                View all destinations <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
              {destinations.slice(0, 10).map(d => <DestCard key={d._id} dest={d} />)}
            </div>
          </div>
        </section>
      )}

      {/* ── FEATURED PACKAGES ── */}
      <section className="py-14 bg-surface-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-surface-900">Featured Packages</h2>
              <p className="text-surface-400 mt-1 text-sm">Curated packages for unforgettable experiences</p>
            </div>
            <Link to="/packages" className="text-primary-600 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all">
              View all packages <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? <div className="py-12"><Loading /></div> : (
            <div className="flex gap-5 overflow-x-auto pb-4 scrollbar-hide">
              {packages.map(pkg => <FeaturedCard key={pkg._id} pkg={pkg} />)}
              {packages.length === 0 && (
                <div className="text-center py-12 w-full text-surface-400">
                  <p>Our packages are not showing right now. <Link to="/contact" className="font-semibold text-primary-600">Ask us about a trip</Link></p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ── WHY US ── */}
      <section className="py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-surface-900 mb-3">Why Choose TravelHub?</h2>
            <p className="text-surface-400 max-w-xl mx-auto">Tell us what you want, and our team plans it with you.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {[
              { icon: Route, color: 'bg-blue-50 text-blue-600', title: 'Your route', desc: 'Pick a package or build your own trip, stop by stop' },
              { icon: IndianRupee, color: 'bg-amber-50 text-amber-600', title: 'Price before you commit', desc: 'We confirm availability and the final price with you first' },
              { icon: Headphones, color: 'bg-green-50 text-green-600', title: 'Talk to a person', desc: 'Our team reads every request and replies to you' },
            ].map((f, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                className="bg-surface-50 rounded-2xl p-6 text-center hover:shadow-card transition-all">
                <div className={`w-12 h-12 ${f.color} rounded-2xl flex items-center justify-center mx-auto mb-4`}>
                  <f.icon className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-surface-900 mb-2">{f.title}</h3>
                <p className="text-surface-400 text-xs leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section className="py-16 bg-gradient-to-r from-primary-600 to-primary-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl md:text-4xl text-white mb-4">Ready to Start Your Adventure?</h2>
          <p className="text-primary-200 text-lg mb-8">Browse our packages, or tell us about the trip you have in mind.</p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center">
            <Link to="/packages" className="bg-white text-primary-700 font-extrabold px-10 py-4 rounded-2xl hover:bg-surface-50 transition-all shadow-xl text-sm">
              Browse Packages
            </Link>
            <Link to="/contact" className="border-2 border-white/40 text-white font-bold px-10 py-4 rounded-2xl hover:bg-white/10 transition-all text-sm">
              Talk to an Expert
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
