# Lakbay Caraga API

Backend REST API for **Lakbay Caraga** — a Tourist Spot Inquiry and Traveling Tour Package Management System for the Caraga Region (Region XIII), Philippines. Built with **NestJS**, **Prisma ORM**, and **PostgreSQL**.

---

## Architecture & Key Features

* **Decoupled Stateless REST API:** Built on NestJS MVC architecture with a global `/api` route prefix and interactive OpenAPI documentation at `/api/docs`.
* **Normalized Relational Database (3NF):** 19 PostgreSQL tables managing Caraga provinces, municipalities, destination categories, entrance fees, operating hours, curated multi-stop tour packages, schedules, bookings, inquiries, dual-target reviews, and administrative audit logs.
* **Hybrid Authentication & RBAC:** Short-lived **15-minute JWT Access Tokens** paired with **7-day Argon2id-hashed rotating Refresh Tokens** stored in a `sessions` table, enforcing role-based access (`Visitor`, `Registered User`, and `Tourism Staff / Admin`).
* **Traveling Tour Package & Booking Engine:** Supports `Solo`, `Group`, and `Joiner` bookings with dynamic food/non-food pricing, dietary allergy notes, down payment tracking, on-site walk-in reservations, transactional slot capacity checks, and time-based cancellation cutoffs.
* **Data Privacy & Integrity:** Complies with RA 10173 via data minimization, soft deletes (`is_active = false`), and `SET NULL` audit log retention.

---

## Tech Stack

* **Framework:** NestJS (TypeScript)
* **Database:** PostgreSQL
* **ORM:** Prisma
* **Authentication:** `@nestjs/jwt`, Passport JWT, Argon2id
* **Validation & Security:** `class-validator`, `class-transformer`, Helmet, CORS, `@nestjs/throttler`
* **Testing & Docs:** Jest (Unit & Supertest E2E), Swagger UI (`/api/docs`), Postman Collection v2.1

---

## Local Setup Guide

### 1. Prerequisites
* **Node.js** (v18+ or v20+)
* **PostgreSQL** (v14+ running locally)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the project root (based on `.env.example`) and populate your local database and JWT secrets:

```env
PORT=3000
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/lakbay_caraga?schema=public"
JWT_ACCESS_SECRET="replace-with-a-strong-secret-at-least-32-characters-long"
JWT_REFRESH_SECRET="replace-with-another-strong-secret-at-least-32-characters"
CORS_ORIGIN="http://localhost:3001"
```

*(Note: If running the Nuxt 3 frontend on port `3000`, set `PORT=4000` here or start Nuxt on port `3001`.)*

### 4. Generate Prisma Client, Migrate, and Seed Data
```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

### 5. Start the Development Server
```bash
npm run start:dev
```
* **API Base URL:** `http://localhost:3000/api`
* **Swagger UI Docs:** `http://localhost:3000/api/docs`
* **Health Check:** `http://localhost:3000/api/health`

---

## API Module Overview

| Module | Base Endpoint | Description |
| :--- | :--- | :--- |
| **Health** | `/api/health` | Database connectivity status check |
| **Auth** | `/api/auth` | Registration, login, rotating refresh tokens, and logout |
| **Users** | `/api/users` | Profile management, soft-delete account, and admin user/role management |
| **Locations** | `/api/provinces`, `/api/municipalities` | Caraga Region XIII provinces and municipalities |
| **Categories** | `/api/categories` | Destination tags (Beach, Falls, Eco-Tourism, etc.) |
| **Destinations** | `/api/destinations` | Searchable tourist spots with fees, opening hours, and highlights |
| **Favorites** | `/api/favorites` | User-bookmarked destinations |
| **Tour Packages** | `/api/tour-packages` | Multi-stop tour itineraries, pricing tiers, and date slot availability |
| **Bookings** | `/api/bookings` | Solo/Group/Joiner bookings, walk-ins, ownership isolation, and cutoffs |
| **Inquiries** | `/api/inquiries` | Guest & tourist inquiries with staff reply workflow |
| **Reviews** | `/api/reviews` | Dual-target ratings and comments for destinations and tour packages |
| **Audit Logs** | `/api/audit-logs` | Read-only administrative action trail |

---

## Testing & Postman Collection

* **Unit Tests (40 specs):**
  ```bash
  npm test
  ```
* **End-to-End HTTP Integration Tests (17 specs):**
  ```bash
  npm run test:e2e
  ```
* **Postman Collection:** Import `postman/Lakbay_Caraga_API.postman_collection.json` into Postman. Running the **Login** request automatically saves `{{accessToken}}` and `{{refreshToken}}` into collection variables for all protected endpoints.

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma          # 19-table 3NF database schema
│   ├── migrations/            # Versioned SQL migrations
│   └── seed.ts                # Caraga reference & sample catalog seeder
├── postman/
│   └── Lakbay_Caraga_API.postman_collection.json
├── scripts/
│   └── backup-db.sh           # Compressed pg_dump backup utility
├── src/
│   ├── common/                # Guards, decorators, DTOs, filters, constants
│   ├── modules/               # Feature modules (auth, users, destinations, tour-packages, bookings, etc.)
│   ├── prisma/                # Global PrismaService
│   ├── app.module.ts
│   └── main.ts
├── test/
│   ├── app.e2e-spec.ts        # Full HTTP integration test suite
│   ├── jest-e2e.json
│   └── mocks/                 # CommonJS mocks for NestJS testing utilities
└── render.yaml                # Render Blueprint for production deployment
```