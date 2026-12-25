// Set these in Vercel. Anything left empty stays hidden, so the site never shows made-up details.
const read = (value) => (value || '').trim();

export const contact = {
  email: read(import.meta.env.VITE_CONTACT_EMAIL),
  phone: read(import.meta.env.VITE_CONTACT_PHONE),
  whatsapp: read(import.meta.env.VITE_WHATSAPP_NUMBER).replace(/\D/g, ''),
  address: read(import.meta.env.VITE_CONTACT_ADDRESS),
};
