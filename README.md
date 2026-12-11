# Lakbay Caraga: Tourist Spot Inquiry System (Nuxt 3)

Frontend prototype built with Nuxt 3, Vue 3 and Tailwind CSS v4, rebuilt from the Lakbay Caraga Base44 spec. Accounts and bookings use the NestJS backend. Feedback, favorites, the itinerary and the budget are still saved in the browser.

## Run it in VS Code

Keep the project in a short path with no spaces or parentheses, for example `C:\dev\lakbay-caraga`.

1. Install Node.js 20 or newer.
2. In VS Code: File > Open Folder > choose this folder.
3. Open the terminal and run:

```bash
npm install
npm run dev
```

4. Open http://localhost:3001

## Backend

Start the API first (in the backend folder, with PostgreSQL running and `.env` filled in):

```bash
npm install
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

The API runs on port 3000 and this app on http://localhost:3001. Sign up for a visitor account. Walk-in needs the staff account from `SEED_ADMIN_EMAIL`. To use another API address, set `NUXT_PUBLIC_API_BASE`.

## Screens

Home, Destinations (20 places), Destination details, Map, Itinerary, Search results, About, Contact, Sign up, Log in, My bookings, Walk-in, Feedback.

New features from the instructor: "My budget" range, Solo/Group bookings, tour types (Set place, Land tour, Island hopping) with Max out, cost breakdown, change date/time, cancel with refund, walk-in booking, and feedback.

## Photos

Put your photos in `public/images/`, named after the destination id (for example `enchanted-river.jpg`). The ids are in `utils/data.ts`. Without a photo, a colored placeholder shows.

## Connecting your partners' backend (Final)

Data logic lives in `composables/` (`useAuth`, `useBookings`, `useTrip`, `useFeedback`) and `utils/`. Replace the functions inside them with `$fetch` calls to the backend, and keep the pages.

- `useAuth`: hash passwords on the server and use an httpOnly session cookie.
- `useBookings`: let the backend decide the status, slots left, and refund.
- `utils/data.ts`: replace the sample text, prices and map positions with real data.

## Notes

- Prices, the 100 daily slots, refund rules, walk-in requirements, and the map pin positions are sample values.
- Every file imports what it needs (for example `import { useAuth } from '~/composables/useAuth'`), so it does not depend on Nuxt's auto-import of our own files.
