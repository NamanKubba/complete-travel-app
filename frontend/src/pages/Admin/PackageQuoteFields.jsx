import React from 'react';
import { experiences } from '../../utils/tripQuotes';

export const emptyQuote = {
  min: '', max: '', basis: 'person', origin: '', minTravelers: '1', maxTravelers: '10',
  validFrom: '', validThrough: '', experiences: [], inclusions: '', exclusions: '', priceNotes: '',
};

const inputClass = 'w-full rounded-xl border border-surface-200 px-4 py-2.5 text-sm font-normal';

export default function PackageQuoteFields({ quote, onChange }) {
  const fields = [
    { name: 'origin', label: 'Departure city', type: 'text' },
    { name: 'min', label: 'Minimum estimate (₹)', type: 'number', min: 0 },
    { name: 'max', label: 'Maximum estimate (₹)', type: 'number', min: 1 },
    { name: 'minTravelers', label: 'Minimum travelers', type: 'number', min: 1, max: 100 },
    { name: 'maxTravelers', label: 'Maximum travelers', type: 'number', min: 1, max: 100 },
    { name: 'validFrom', label: 'Travel window starts', type: 'date' },
    { name: 'validThrough', label: 'Travel window ends', type: 'date' },
  ];
  return (
    <fieldset className="grid gap-4 rounded-xl border border-surface-200 p-4 md:col-span-2 md:grid-cols-2">
      <legend className="px-2 text-sm font-semibold">Quote package details</legend>
      <label className="grid gap-1 text-sm font-semibold">Price range applies to
        <select className={inputClass} value={quote.basis} onChange={(event) => onChange('basis', event.target.value)}>
          <option value="person">Each person</option>
          <option value="group">The whole group</option>
        </select>
      </label>
      {fields.map(({ name, label, ...props }) => (
        <label key={name} className="grid gap-1 text-sm font-semibold">
          {label}
          <input {...props} className={inputClass} value={quote[name]} onChange={(event) => onChange(name, event.target.value)} />
        </label>
      ))}
      <div className="md:col-span-2">
        <p className="mb-2 text-sm font-semibold">Experiences</p>
        <div className="flex flex-wrap gap-3">
          {experiences.map((style) => (
            <label key={style} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={quote.experiences.includes(style)}
                onChange={(event) => onChange('experiences', event.target.checked
                  ? [...quote.experiences, style]
                  : quote.experiences.filter((item) => item !== style))} />
              {style}
            </label>
          ))}
        </div>
      </div>
      {[
        ['inclusions', 'Included in the estimate'],
        ['exclusions', 'Extra costs (optional)'],
        ['priceNotes', 'What can change the price? (optional)'],
      ].map(([name, label]) => (
        <label key={name} className="grid gap-1 text-sm font-semibold md:col-span-2">
          {label}
          <textarea className={inputClass} rows={2} maxLength={name === 'priceNotes' ? 500 : 1000}
            value={quote[name]} onChange={(event) => onChange(name, event.target.value)} />
        </label>
      ))}
    </fieldset>
  );
}
