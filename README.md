# DeepKala NestJS Backend (MongoDB Atlas + Render)

Production-structured REST API built with **NestJS 11 + TypeScript + MongoDB (Mongoose)**, preconfigured for **Render** deployment.

## Features
- **MongoDB Atlas persistence** via Mongoose (`deepkala` database):
  - `deepkala_cms` — singleton CMS document (auto-seeded on first boot)
  - `deepkala_admins` — admin accounts with `bcryptjs` password hashes
  - `deepkala_inquiries` — contact form messages
  - `deepkala_commissions` — Custom Art Studio commission briefs
  - `deepkala_media` — uploaded images (survive Render container restarts/redeploys!)
- **JWT Authentication** (`/api/auth/login`, `/api/auth/me`, `/api/auth/change-password`)
- **Public Storefront API** (`/api/cms`, `/api/cms/products`, `/api/cms/products/:slug`, `/api/cms/categories`, `/api/cms/artists`, `/api/cms/settings`, `/api/cms/coupons/validate`, `/api/cms/contact`, `/api/cms/commissions`)
- **Protected Admin API** (`/api/admin/products`, `/api/admin/categories`, `/api/admin/artists`, `/api/admin/settings`, `/api/admin/sections`, `/api/admin/announcements`, `/api/admin/custom-studio`, `/api/admin/reviews`, `/api/admin/testimonials`, `/api/admin/coupons`, `/api/admin/faqs`, `/api/admin/inquiries`, `/api/admin/commissions`, `/api/admin/uploads`, `/api/admin/export`, `/api/admin/import`, `/api/admin/reset`)
- **Durable Media Serving**: `GET /api/uploads/:id` with immutable caching headers
- **Health Check**: `GET /api/health` (reports MongoDB connection state + counts)

## Local Development

```bash
cd backend
cp .env.example .env   # (Already created locally with your MONGODB_URI — gitignored)
# Set JWT_SECRET and ADMIN_PASSWORD inside backend/.env
npm install
npm run start:dev
```

API runs on **`http://localhost:4000/api`**.
Health check: **`http://localhost:4000/api/health`**.

## Deploying to Render

A Blueprint file ([render.yaml](../render.yaml)) is already included at the repo root.

1. **MongoDB Atlas Network Access:** Ensure `0.0.0.0/0` (Allow Access from Anywhere) is enabled in Atlas → *Network Access* so Render can connect.
2. **Create Web Service on Render:**
   - Either use **Blueprint** (reads `render.yaml`) or manually create a **Web Service**:
     - **Root Directory:** `backend`
     - **Build Command:** `npm install && npm run build`
     - **Start Command:** `npm run start:prod`
     - **Health Check Path:** `/api/health`
3. **Set Environment Variables in Render Dashboard:**
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = your Atlas URI (with `/deepkala` database name)
   - `JWT_SECRET` = strong random secret (auto-generated with Blueprint)
   - `ADMIN_EMAIL` = `admin@deepkala.art` (or your preferred email)
   - `ADMIN_PASSWORD` = strong password
   - `CORS_ORIGIN` = your deployed frontend URL (e.g., `https://your-site.vercel.app`, comma-separated for multiple origins)
4. **Connect Next.js Frontend (Vercel / local `.env.local`):**
   ```env
   NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com/api
   ```
5. Open **`/admin`** on your frontend and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
