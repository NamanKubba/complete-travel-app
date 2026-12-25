import React, { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, Compass, MapPin } from 'lucide-react';
import { createCustomPackage, getPackageById, getTripDiscovery, getTripRecommendations } from '../services/api';
import { experiences, formatEstimate, getPackageEstimate, rupees } from '../utils/tripQuotes';

const inputClass = 'w-full rounded-xl border border-surface-200 bg-white px-4 py-3 text-sm';
const actionClass = 'rounded-xl bg-primary-600 px-5 py-3 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50';
const panelClass = 'rounded-2xl border border-surface-200 bg-white p-6 shadow-card';
const emptyPreferences = { styles: [], origin: '', days: '2', travelers: '2', budget: '', startDate: '' };
const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

function QuoteRequest({ pkg, preferences, source, onClose }) {
  const [form, setForm] = useState({
    customerName: '', customerEmail: '', customerPhone: '', specialRequests: '',
    travelers: preferences.travelers || pkg.quote.minTravelers, startDate: preferences.startDate || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [requestId] = useState(() => globalThis.crypto?.randomUUID?.());
  const estimate = getPackageEstimate(pkg, Number(form.travelers), form.startDate);
  const field = (key) => ({
    value: form[key], onChange: (event) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!form.customerEmail.trim() && !form.customerPhone.trim()) {
      setError('Enter an email address or phone number so we can reply.');
      return;
    }
    setSubmitting(true);
    try {
      await createCustomPackage({
        requestId,
        packageId: pkg._id, source, origin: preferences.origin || pkg.quote.origin,
        budget: preferences.budget, styles: preferences.styles, requestedDays: preferences.days,
        startDate: form.startDate || undefined, numberOfTravelers: Number(form.travelers),
        customerName: form.customerName, customerEmail: form.customerEmail, customerPhone: form.customerPhone,
        specialRequests: form.specialRequests, estimateVersion: pkg.updatedAt,
        requiresRequote: !estimate,
      });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err, 'We could not save your request. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <section className={panelClass} role="status">
        <h2 className="text-xl font-bold text-primary-900">Your quote request is in</h2>
        <p className="mt-2 text-sm text-surface-600">The TravelHub team will contact you to confirm what’s available, what’s included, and the final price.</p>
        <button type="button" onClick={onClose} className="mt-4 font-semibold text-primary-700">Back to trips</button>
      </section>
    );
  }

  return (
    <section className={panelClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-surface-900">Get a quote for {pkg.title}</h2>
          <p className="mt-1 text-sm text-surface-600">Departing from {pkg.quote.origin} · {pkg.duration} days</p>
        </div>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-primary-700">Back to trips</button>
      </div>
      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Your name
          <input {...field('customerName')} autoComplete="name" required maxLength={100} className={inputClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Email
          <input {...field('customerEmail')} autoComplete="email" type="email" maxLength={254} className={inputClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Phone
          <input {...field('customerPhone')} autoComplete="tel" type="tel" maxLength={32} className={inputClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Travelers
          <input {...field('travelers')} type="number" min={1} max={100} required className={inputClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Preferred departure date (optional)
          <input {...field('startDate')} type="date" min={new Date().toISOString().slice(0, 10)} className={inputClass} />
        </label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Anything we should know? (optional)
          <textarea {...field('specialRequests')} rows={2} maxLength={2000} className={inputClass} />
        </label>
        <p className="rounded-xl bg-primary-50 p-3 text-sm text-primary-900 sm:col-span-2">
          {estimate ? `Estimated ${formatEstimate(estimate)} total for ${form.travelers} travelers. Your consultant will confirm the final price.`
            : 'Our team will check pricing and availability for the dates and group size you entered.'}
        </p>
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <button type="submit" disabled={submitting} className={actionClass}>{submitting ? 'Sending…' : 'Request my quote'}</button>
      </form>
    </section>
  );
}

export default function DiscoverTrips() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const directId = params.get('package');
  const [form, setForm] = useState(emptyPreferences);
  const [origins, setOrigins] = useState([]);
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState(null);
  const [selection, setSelection] = useState(null);
  const [directPackage, setDirectPackage] = useState(null);
  const [directError, setDirectError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getTripDiscovery().then((response) => {
      if (active) setOrigins(response.data.data.origins);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!directId) return;
    let active = true;
    setDirectPackage(null);
    setDirectError('');
    getPackageById(directId).then((response) => {
      if (!active) return;
      const pkg = response.data.data;
      if (pkg?.pricingMode === 'quote') setDirectPackage(pkg);
      else setDirectError('This package no longer takes quote requests.');
    }).catch((err) => {
      if (active) setDirectError(errorMessage(err, 'Could not load the package.'));
    });
    return () => { active = false; };
  }, [directId]);

  const change = (key) => ({
    value: form[key], onChange: (event) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });
  const toggleStyle = (style) => setForm((current) => ({
    ...current,
    styles: current.styles.includes(style) ? current.styles.filter((item) => item !== style) : [...current.styles, style],
  }));

  async function findTrips(event) {
    event.preventDefault();
    if (loading) return;
    setError('');
    setSelection(null);
    setLoading(true);
    const preferences = {
      ...form, origin: form.origin.trim(), days: Number(form.days), travelers: Number(form.travelers), budget: Number(form.budget),
    };
    try {
      const response = await getTripRecommendations(preferences);
      setSearch({ preferences, matches: response.data.data });
      setStep(2);
    } catch (err) {
      setError(errorMessage(err, 'Could not find trips right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[70vh] bg-surface-50 px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-3xl space-y-5">
        <header>
          <Compass className="mb-4 h-8 w-8 text-primary-600" aria-hidden="true" />
          <h1 className="font-display text-4xl font-extrabold text-surface-900 sm:text-5xl">{directId ? 'Plan this trip with us' : 'Find a trip that fits'}</h1>
          <p className="mt-3 max-w-xl text-surface-600">
            {directId ? 'Share a few details and our team will help you plan the trip.' : 'Tell us what you’re in the mood for. We’ll suggest trips you can customize or discuss with our team.'}
          </p>
        </header>

        {directId ? (
          directError ? (
            <section className={panelClass}><p role="alert">{directError}</p><Link className="mt-3 inline-block text-primary-700" to="/packages">Browse packages</Link></section>
          ) : directPackage ? (
            <QuoteRequest key={directId} pkg={directPackage} preferences={location.state || {}} source="package" onClose={() => setParams({})} />
          ) : <p role="status">Loading package…</p>
        ) : step === 0 ? (
          <section className={panelClass}>
            <h2 className="text-xl font-bold">What kind of trip are you looking for?</h2>
            <p className="mt-1 text-sm text-surface-600">Choose one or more experiences.</p>
            <div className="my-5 flex flex-wrap gap-2">
              {experiences.map((style) => (
                <button key={style} type="button" aria-pressed={form.styles.includes(style)} onClick={() => toggleStyle(style)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold ${form.styles.includes(style) ? 'border-primary-600 bg-primary-50 text-primary-800' : 'border-surface-200 text-surface-700'}`}>
                  {style}
                </button>
              ))}
            </div>
            <button type="button" disabled={!form.styles.length} onClick={() => setStep(1)} className={actionClass}>Continue</button>
          </section>
        ) : step === 1 ? (
          <section className={panelClass}>
            <h2 className="text-xl font-bold">What works for your trip?</h2>
            <p className="mt-1 text-sm text-surface-600">{form.styles.join(' · ')}</p>
            <form onSubmit={findTrips} className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">Leaving from
                <input {...change('origin')} list="trip-origins" required maxLength={100} placeholder="Departure city" className={inputClass} />
                <datalist id="trip-origins">{origins.map((city) => <option value={city} key={city} />)}</datalist>
              </label>
              <label className="grid gap-1 text-sm font-semibold">Days available
                <input {...change('days')} type="number" min={1} max={365} required className={inputClass} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Travelers
                <input {...change('travelers')} type="number" min={1} max={100} required className={inputClass} />
              </label>
              <label className="grid gap-1 text-sm font-semibold">Total group budget (₹)
                <input {...change('budget')} type="number" min={1} required placeholder="e.g. 12000" className={inputClass} />
              </label>
              <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Departure date (optional)
                <input {...change('startDate')} type="date" min={new Date().toISOString().slice(0, 10)} className={inputClass} />
              </label>
              {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <button type="submit" disabled={loading} className={actionClass}>{loading ? 'Finding trips…' : 'Find trips'}</button>
                <button type="button" disabled={loading} onClick={() => setStep(0)} className="text-sm font-semibold text-primary-700">Change experiences</button>
              </div>
            </form>
          </section>
        ) : selection ? (
          <QuoteRequest key={selection._id} pkg={selection} preferences={search.preferences} source="discovery" onClose={() => setSelection(null)} />
        ) : (
          <section className="space-y-4" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">{search.matches.length ? 'Trips for you' : 'No packages match yet'}</h2>
              <button type="button" onClick={() => setStep(1)} className="text-sm font-semibold text-primary-700">Change trip details</button>
            </div>
            {search.matches.length === 0 && <p className={panelClass}>Try a different departure city, more days, or a wider budget. You can also <Link to="/contact" className="font-semibold text-primary-700">ask our team</Link> to help.</p>}
            {search.matches.map(({ package: pkg, estimate, matchingStyles, budgetFit }, index) => (
              <article key={pkg._id} className={panelClass}>
                {index === 0 && <p className="mb-2 text-sm font-semibold text-primary-700">Best match</p>}
                <h3 className="text-xl font-bold text-surface-900"><Link to={`/packages/${pkg._id}`} className="hover:text-primary-700">{pkg.title}</Link></h3>
                <p className="mt-1 flex items-center gap-2 text-sm text-surface-600"><MapPin className="h-4 w-4" aria-hidden="true" /> {pkg.destination} · {pkg.duration} days</p>
                <p className="mt-3 text-sm text-surface-700">Matches your interest in {matchingStyles.map((style) => style.toLowerCase()).join(' and ')}. {pkg.shortDescription}</p>
                <p className="mt-4 font-bold text-primary-800">Estimated {formatEstimate(estimate)} total for {search.preferences.travelers}</p>
                <p className="mt-1 text-sm text-surface-600">
                  {budgetFit === 'within' ? `The package estimate fits your ${rupees(search.preferences.budget)} budget.` : 'May fit your budget depending on the final quote.'} Includes {pkg.quote.inclusions}
                </p>
                {pkg.quote.exclusions && <p className="mt-1 text-sm text-surface-600">Extra costs include {pkg.quote.exclusions}</p>}
                {pkg.quote.priceNotes && <p className="mt-1 text-sm text-surface-600">{pkg.quote.priceNotes}</p>}
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <button type="button" onClick={() => setSelection(pkg)} className={actionClass}>Get my quote</button>
                  <Link to={`/custom-trip?package=${pkg._id}`} state={{ ...search.preferences, source: 'discovery' }} className="inline-flex items-center gap-1 text-sm font-semibold text-primary-700">
                    Customize this trip <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
