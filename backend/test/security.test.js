import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';

// Never uses the real .env: the database is temporary and mail is captured, not sent.
for (const key of Object.keys(process.env)) if (/^(EMAIL_|CLOUDINARY_|STRIPE_|MONGODB_URI|ADMIN_)/.test(key)) delete process.env[key];
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: 'test-only-secret-that-is-long-enough-123', ADMIN_EMAIL: 'staff@example.com', EMAIL_USER: 'site@example.com',
});

const { createApp } = await import('../src/app.js');
const { getToken } = await import('../src/middleware/auth.js');
const { setTransporter } = await import('../src/utils/emailService.js');
const [Admin, Booking, ContactMessage, CustomPackage, Destination, Package, User, VerificationCode] = await Promise.all(
  ['Admin', 'Booking', 'ContactMessage', 'CustomPackage', 'Destination', 'Package', 'User', 'VerificationCode']
    .map((name) => import(`../src/models/${name}.js`).then((module) => module.default)),
);

let database; let server; let base; let mail; let mailWorks;
const listen = async () => {
  if (server) await new Promise((done) => { server.closeAllConnections(); server.close(done); });
  server = createApp().listen(0);
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${server.address().port}/api`;
};
const call = async (method, path, body, token, headers = {}) => {
  const raw = body instanceof FormData;
  const response = await fetch(base + path, {
    method,
    headers: { ...(!raw && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: raw ? body : body && (typeof body === 'string' ? body : JSON.stringify(body)),
  });
  const content = await response.text();
  let json = {}; try { json = JSON.parse(content); } catch { /* not JSON */ }
  return { status: response.status, json, content };
};
const until = async (check) => { for (let i = 0; i < 100 && !check(); i += 1) await new Promise((done) => setTimeout(done, 20)); };
const lastCode = () => mail.at(-1).text.match(/\d{6}/)[0];
const allowResend = () => VerificationCode.updateMany({}, { lastSentAt: new Date(Date.now() - 60000) });
const future = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);

let admin; let superadmin; let staff; let boss; let customer; let pkg; let booking;
before(async () => {
  database = await MongoMemoryServer.create();
  await mongoose.connect(database.getUri());
  await Promise.all([Admin, User, VerificationCode, Destination].map((model) => model.init()));
});
after(async () => {
  server.closeAllConnections(); server.close();
  await mongoose.disconnect(); await database.stop();
});
beforeEach(async () => {
  await Promise.all([Admin, Booking, ContactMessage, CustomPackage, Destination, Package, User, VerificationCode].map((model) => model.deleteMany({})));
  mail = []; mailWorks = true;
  setTransporter({ sendMail: async (message) => { if (!mailWorks) throw new Error('mail down'); mail.push(message); } });
  await listen();
  admin = await Admin.create({ email: 'staff@example.com', name: 'Staff', password: 'staff-password' });
  superadmin = await Admin.create({ email: 'boss@example.com', name: 'Boss', password: 'boss-password', role: 'superadmin' });
  staff = getToken(admin._id, 'admin'); boss = getToken(superadmin._id, 'superadmin');
  const user = await User.create({ name: 'Customer', email: 'customer@example.com', password: 'customer-password' });
  customer = getToken(user._id);
  pkg = await Package.create({ title: 'Bali week', shortDescription: 'x', description: 'x', category: 'Beach', destination: 'Bali', price: 50000, duration: 7, images: ['https://example.com/a.jpg'], maxGroupSize: 4 });
  booking = {
    packageId: pkg.id, customerName: 'Asha Rao', customerEmail: 'asha+trip@example.info', customerPhone: '+91 98765 43210',
    numberOfTravelers: 2, travelDate: future,
  };
});

test('staff addresses refuse strangers, customers and removed admins', async () => {
  const saved = (await call('POST', '/bookings', booking)).json.data.reference;
  const id = '64b000000000000000000001';
  const addresses = [
    ['GET', '/bookings'], ['GET', '/bookings/stats'], ['GET', `/bookings/${saved}`], ['PUT', `/bookings/${saved}`],
    ['GET', '/admin/dashboard'], ['GET', '/admin/verify'], ['GET', '/admin/connection'], ['POST', '/admin/register'],
    ['GET', '/contact'], ['PATCH', `/contact/${id}`], ['GET', '/custom-packages'], ['GET', `/custom-packages/${id}`],
    ['PATCH', `/custom-packages/${id}/status`], ['DELETE', `/custom-packages/${id}`],
    ['POST', '/packages'], ['PUT', `/packages/${pkg.id}`], ['DELETE', `/packages/${pkg.id}`],
    ['POST', '/destinations'], ['PUT', `/destinations/${id}`], ['DELETE', `/destinations/${id}`], ['POST', '/trip-themes'],
  ];
  const removed = getToken(id, 'superadmin');
  for (const [method, path] of addresses) {
    const body = method === 'GET' ? undefined : { status: 'confirmed' };
    assert.equal((await call(method, path, body)).status, 401, `stranger ${method} ${path}`);
    assert.equal((await call(method, path, body, customer)).status, 403, `customer ${method} ${path}`);
    assert.equal((await call(method, path, body, removed)).status, 401, `removed admin ${method} ${path}`);
  }
  assert.equal((await Booking.findById(saved)).status, 'pending');
  for (const path of ['/bookings', '/admin/dashboard', '/contact', '/custom-packages', `/bookings/${saved}`]) {
    assert.equal((await call('GET', path, undefined, staff)).status, 200, path);
  }
});

test('only a superadmin can create an admin', async () => {
  const person = { name: 'New', email: 'new@example.com', password: 'a-long-password', role: 'superadmin' };
  assert.equal((await call('POST', '/admin/register', person, staff)).status, 403);
  assert.equal((await call('POST', '/admin/register', person, boss)).status, 201);
  assert.equal((await Admin.findOne({ email: person.email })).role, 'admin');
});

test('bad input is refused and the server keeps running', async () => {
  const forms = ['/users/register', '/users/verify-otp', '/users/resend-otp', '/users/forgot-password', '/users/reset-password',
    '/admin/forgot-password', '/admin/reset-password', '/bookings', '/contact', '/custom-packages', '/destinations/calculate-price', '/packages/recommendations'];
  for (const path of forms) {
    await listen();
    for (const body of [{ email: 12345, name: 'x', otp: 1 }, { email: ['a@b.com'], otp: {}, newPassword: 5 }, { email: { $gt: '' } }, {}, '{broken']) {
      assert.equal((await call('POST', path, body)).status, 400, `${path} ${JSON.stringify(body)}`);
    }
  }
  for (const path of ['/users/login', '/admin/login']) {
    assert.equal((await call('POST', path, { email: 'boss@example.com', password: 1 })).status, 401);
    assert.equal((await call('POST', path, { email: { $gt: '' }, password: { $gt: '' } })).status, 400);
  }
  assert.equal((await call('POST', '/contact', { message: 'x'.repeat(200000) })).status, 413);
  for (const query of ['?search=(', '?search=.*%2B', '?category[$ne]=x', '?limit=0', '?page=-1', '?sortBy=$x']) {
    assert.equal((await call('GET', `/packages${query}`)).status, 200, query);
  }
  assert.equal((await call('GET', '/packages?search=.*')).json.total, 0);
  assert.equal((await call('GET', '/health')).status, 200);
});

test('sign-up keeps the chosen password when the code is resent', async () => {
  const person = { name: '<b>Ravi</b>', email: 'Ravi@Example.com', password: 'ravi-password' };
  assert.equal((await call('POST', '/users/register', { ...person, password: 'short' })).status, 400);
  assert.equal((await call('POST', '/users/register', person)).status, 200);
  assert.ok(!mail.at(-1).html.includes('<b>Ravi'));
  const first = lastCode();
  assert.equal((await call('POST', '/users/resend-otp', { email: person.email })).status, 429);
  await allowResend();
  assert.equal((await call('POST', '/users/resend-otp', { email: person.email })).status, 200);
  const second = lastCode();
  if (first !== second) assert.equal((await call('POST', '/users/verify-otp', { email: person.email, otp: first })).status, 400);
  assert.equal((await call('POST', '/users/verify-otp', { email: person.email, otp: second })).status, 201);
  assert.equal((await call('POST', '/users/verify-otp', { email: person.email, otp: second })).status, 400, 'a code works once');
  const login = await call('POST', '/users/login', person);
  assert.equal(login.status, 200);
  assert.equal((await call('GET', '/users/me', undefined, login.json.token)).status, 200);
  assert.equal((await call('POST', '/users/resend-otp', { email: 'stranger@example.com' })).status, 400);
});

test('five wrong tries cancel a code, and sends are limited', async () => {
  const forgot = () => call('POST', '/users/forgot-password', { email: 'customer@example.com' });
  await forgot(); await until(() => mail.length);
  const code = lastCode();
  const wrong = code === '111111' ? '222222' : '111111';
  const reset = (otp) => call('POST', '/users/reset-password', { email: 'customer@example.com', otp, newPassword: 'brand-new-password' });
  for (let i = 0; i < 5; i += 1) assert.equal((await reset(wrong)).status, 400);
  assert.equal((await reset(code)).status, 400);
  for (let i = 0; i < 8; i += 1) { await allowResend(); await forgot(); await new Promise((done) => setTimeout(done, 40)); }
  assert.equal(mail.length, 5);
});

test('expired codes and customer codes used for admin are refused', async () => {
  await User.create({ name: 'Both', email: 'boss@example.com', password: 'another-password' });
  await call('POST', '/users/forgot-password', { email: 'boss@example.com' }); await until(() => mail.length);
  const body = { email: 'boss@example.com', otp: lastCode(), newPassword: 'brand-new-password' };
  assert.equal((await call('POST', '/admin/reset-password', body)).status, 400);
  await VerificationCode.updateMany({}, { expiresAt: new Date(0) });
  assert.equal((await call('POST', '/users/reset-password', body)).status, 400);
  assert.ok(!JSON.stringify(await VerificationCode.find()).includes(body.otp), 'the code is not stored as plain text');
});

test('forgot password hides whether an account exists', async () => {
  for (const path of ['/users/forgot-password', '/admin/forgot-password']) {
    const known = await call('POST', path, { email: path.includes('admin') ? 'boss@example.com' : 'customer@example.com' });
    const unknown = await call('POST', path, { email: 'nobody@example.com' });
    assert.deepEqual([known.status, known.content], [unknown.status, unknown.content]);
  }
  await until(() => mail.length === 2);
  assert.equal(mail.length, 2);
});

test('an admin password reset signs out older logins', async () => {
  const old = getToken(superadmin._id, 'superadmin');
  await new Promise((done) => setTimeout(done, 1100));
  await call('POST', '/admin/forgot-password', { email: 'boss@example.com' }); await until(() => mail.length);
  const newPassword = 'brand-new-password';
  assert.equal((await call('POST', '/admin/reset-password', { email: 'boss@example.com', otp: lastCode(), newPassword })).status, 200);
  assert.equal((await call('GET', '/admin/verify', undefined, old)).status, 401);
  const login = await call('POST', '/admin/login', { email: 'boss@example.com', password: newPassword });
  assert.equal((await call('GET', '/admin/verify', undefined, login.json.token)).status, 200);
});

test('limits apply per visitor and cannot be avoided by faking an address', async () => {
  const guess = (forwarded) => call('POST', '/users/login', { email: 'a@example.com', password: 'x' }, undefined, { 'X-Forwarded-For': forwarded });
  process.env.TRUST_PROXY_HOPS = '1';
  try {
    await listen();
    for (let i = 0; i < 10; i += 1) assert.equal((await guess(`9.9.9.${i}, 1.1.1.1`)).status, 401);
    assert.equal((await guess('8.8.8.8, 1.1.1.1')).status, 429);
    assert.equal((await guess('2.2.2.2')).status, 401);
  } finally { delete process.env.TRUST_PROXY_HOPS; }
});

test('bookings are checked, priced by the server and say pending until staff confirm', async () => {
  for (const change of [{ travelDate: '2020-01-01' }, { numberOfTravelers: 5 }, { numberOfTravelers: 0 }, { customerEmail: 'nope' }, { customerPhone: 'abc' }, { packageId: 'x' }]) {
    assert.equal((await call('POST', '/bookings', { ...booking, ...change })).status, 400, JSON.stringify(change));
  }
  const created = await call('POST', '/bookings', { ...booking, customerName: '<a href=x>Asha</a>', totalPrice: 1 });
  assert.equal(created.status, 201);
  assert.deepEqual(Object.keys(created.json.data).sort(), ['reference', 'status', 'totalPrice']);
  assert.equal(created.json.data.totalPrice, 100000);
  assert.equal(created.json.data.status, 'pending');
  assert.ok(mail.every((message) => !message.html.includes('<a href=x>') && message.html.includes('₹1,00,000')));
  assert.ok(mail.every((message) => !/^booking confirmed/i.test(message.subject)));
  const stats = async () => (await call('GET', '/bookings/stats', undefined, staff)).json.data.totalRevenue;
  assert.equal(await stats(), 0);
  mail = [];
  const confirm = () => call('PUT', `/bookings/${created.json.data.reference}`, { status: 'confirmed' }, staff);
  await Promise.all([confirm(), confirm()]);
  assert.equal(mail.length, 1);
  assert.equal(await stats(), 100000);
  assert.equal((await Booking.findOne()).statusHistory.at(-1).by, 'staff@example.com');
});

test('enquiries are kept when email is down', async () => {
  mailWorks = false;
  assert.equal((await call('POST', '/contact', { name: 'Asha', email: 'asha@example.com', message: 'Please call me about Bali.' })).status, 201);
  assert.equal((await call('POST', '/bookings', booking)).status, 201);
  assert.equal((await call('GET', '/contact', undefined, staff)).json.data[0].staffEmail, 'failed');
  assert.equal((await Booking.findOne()).staffEmailStatus, 'failed');
});

test('custom trips use one server price and ignore the price sent by the browser', async () => {
  await Destination.create({ name: 'Maldives', economyPerNight: 5000, standardPerNight: 10000, luxuryPerNight: 20000, transportCharge: 3000, activitiesCharge: 2000 });
  const destinations = [{ name: 'maldives', days: 3, costPerDay: 1 }];
  const price = await call('POST', '/destinations/calculate-price', { destinations, budgetTier: 'standard', travelers: 2 });
  assert.equal(price.json.data.grandTotal.total, 70000);
  const request = { title: 'Trip', destinations, budgetTier: 'standard', numberOfTravelers: 2, customerName: 'Asha', customerEmail: 'asha@example.com' };
  const sent = await call('POST', '/custom-packages', request);
  assert.equal(sent.status, 201);
  assert.deepEqual(Object.keys(sent.json.data).sort(), ['reference', 'status']);
  assert.equal((await CustomPackage.findOne()).totalPrice, 70000);
  assert.ok(mail.every((message) => message.html.includes('₹59,500 to ₹84,000')));
  await call('POST', '/custom-packages', { ...request, destinations: [{ name: 'Atlantis', days: 3, costPerDay: 9 }] });
  assert.equal((await CustomPackage.findOne().sort('-createdAt')).totalPrice, undefined);
});

test('staff can edit packages and destinations, and the wrong file type is refused', async () => {
  const form = new FormData();
  form.set('inclusions', JSON.stringify(['Hotel', 'Breakfast'])); form.set('price', '60000'); form.set('rating', '5');
  const edited = await call('PUT', `/packages/${pkg.id}`, form, staff);
  assert.equal(edited.status, 200, edited.content);
  assert.deepEqual([edited.json.data.inclusions, edited.json.data.price, edited.json.data.rating], [['Hotel', 'Breakfast'], 60000, 0]);
  const gif = new FormData();
  gif.set('images', new Blob(['GIF89a'], { type: 'image/gif' }), 'a.gif');
  assert.equal((await call('PUT', `/packages/${pkg.id}`, gif, staff)).status, 400);
  const place = new FormData(); place.set('name', 'Goa'); place.set('standardPerNight', '5000');
  assert.equal((await call('POST', '/destinations', place, staff)).status, 201);
  assert.equal((await call('GET', '/health')).status, 200);
});

test('nothing claims to be saved when the database is down', async () => {
  await mongoose.disconnect();
  process.env.NODE_ENV = 'production';
  try {
    await listen();
    for (const [method, path, body] of [['POST', '/contact', { name: 'Asha' }], ['POST', '/bookings', booking], ['GET', '/packages'], ['POST', '/users/register', {}]]) {
      const result = await call(method, path, body);
      assert.equal(result.status, 503); assert.equal(result.json.success, false);
    }
  } finally {
    process.env.NODE_ENV = 'test';
    await mongoose.connect(database.getUri());
  }
});
