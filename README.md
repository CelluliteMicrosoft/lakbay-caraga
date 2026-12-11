# Lakbay Caraga: Tourist Spot Inquiry System (Nuxt 3)

Frontend application built with Nuxt 3, Vue 3, TypeScript, and Tailwind CSS v4 for exploring tourist spots and tour packages across the Caraga Region (Region XIII). Authentication, user profiles, destinations, tour packages, saved favorites, bookings, staff approvals, and walk-in reservations connect to the NestJS and PostgreSQL backend API. The 3-day itinerary, budget estimator, and contact/feedback forms are saved in the browser.

## Run it in VS Code

Keep the project in a short path with no spaces or parentheses, for example `C:\dev\lakbay-caraga`.

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env` and set `NUXT_PUBLIC_API_BASE` (default: `https://lakbay-caraga-api.onrender.com/api`).
3. In VS Code: File > Open Folder > choose this folder.
4. Open the terminal and run:

```bash
npm install
npm run dev