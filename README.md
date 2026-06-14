# Complete Travel App

A full-stack travel booking application with a React/Vite frontend and an Express/MongoDB backend. It includes destination browsing, travel packages, custom package requests, bookings, customer authentication, and an admin dashboard.

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, Axios, React Router
- Backend: Node.js, Express, MongoDB, Mongoose
- Auth: JWT, bcrypt
- Optional services: Cloudinary, Stripe, email via SMTP/Gmail

## Project Structure

```text
complete-travel-app/
  backend/    Express API and MongoDB models
  frontend/   React/Vite client
```

## Environment Variables

Create `backend/.env` from `backend/.env.example` and fill in your real values. Do not commit `.env` files.

Important backend variables:

```env
MONGODB_URI=your-mongodb-uri
JWT_SECRET=your-long-random-secret
FRONTEND_URL=http://localhost:5173
ADMIN_NAME=Your Admin Name
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your-secure-admin-password
ADMIN_ROLE=admin
```

Create `frontend/.env` for the deployed API URL:

```env
VITE_API_URL=http://localhost:5000/api
```

For production, set `VITE_API_URL` to your hosted backend URL ending in `/api`.

## Local Development

Install backend dependencies:

```bash
cd backend
npm install
npm run dev
```

Install frontend dependencies:

```bash
cd frontend
npm install
npm run dev
```

## Admin Account

Set the admin values in `backend/.env`, then run:

```bash
cd backend
npm run create-admin
```

The admin password is read from `.env` and is not committed to GitHub.

## Deployment

Deploy the backend as a Node.js web service:

- Root directory: `backend`
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: copy the required values from `backend/.env.example`

Deploy the frontend as a static/Vite app:

- Root directory: `frontend`
- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variable: `VITE_API_URL=https://your-backend-url/api`

After the frontend is deployed, update the backend `FRONTEND_URL` or `ALLOWED_ORIGINS` with the frontend URL so CORS allows requests.

## Privacy Notes

The repository ignores `.env`, `.env.production`, logs, build output, and `node_modules`. Keep secrets such as MongoDB URIs, JWT secrets, email passwords, Cloudinary secrets, and Stripe keys only in environment variables on your hosting platform.
