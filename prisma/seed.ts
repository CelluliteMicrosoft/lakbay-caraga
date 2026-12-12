/**
 * Lakbay Caraga API | prisma/seed.ts
 *
 * Idempotent: safe to run repeatedly (`npx prisma db seed`).
 *  - Lookup rows and parents are upserted on their unique keys.
 *  - Child rows without a natural unique key (opening_hours, highlight_tips,
 *    destination_categories, package_destinations) are replaced inside a
 *    transaction so re-runs never duplicate them.
 *
 * DATA NOTICE: fees, hours, capacities and prices are realistic SAMPLE values for
 * development and demos. Staff must verify them with the LGU / tourism office
 * before production use. Coordinates are approximate (town-level at best): verify them on site before production.
 */
import 'dotenv/config';
import { PrismaClient, TipKind, TourType } from '@prisma/client';
import * as argon2 from 'argon2';
import { EXTRA_DESTINATIONS } from './seed-data/extra-destinations';

const prisma = new PrismaClient();

// -----------------------------------------------------------------------------
// Reference data
// -----------------------------------------------------------------------------
const ROLES = ['Registered User', 'Tourism Staff / Admin'] as const;
const ADMIN_ROLE = 'Tourism Staff / Admin';

const LOCATIONS: Record<string, string[]> = {
  'Agusan del Norte': ['Butuan City', 'Cabadbaran City', 'Nasipit', 'Buenavista', 'Magallanes'],
  'Agusan del Sur': ['Prosperidad', 'Bayugan City', 'San Francisco', 'Bunawan', 'Esperanza'],
  'Surigao del Norte': ['Surigao City', 'General Luna', 'Dapa', 'Pilar', 'Del Carmen', 'Socorro', 'Mainit'],
  'Surigao del Sur': [
    'Tandag City',
    'Bislig City',
    'Hinatuan',
    'Cagwait',
    'Lianga',
    'San Agustin',
    'Barobo',
    'Cantilan',
    'Lanuza',
    'Cortes',
  ],
  'Dinagat Islands': ['San Jose', 'Basilisa', 'Cagdianao', 'Dinagat', 'Libjo', 'Loreto', 'Tubajon'],
};

const CATEGORIES: { name: string; description: string }[] = [
  { name: 'Beach', description: 'Sandy shores, coves, and coastal swimming areas' },
  { name: 'Falls', description: 'Waterfalls and cascading rivers' },
  { name: 'Nature', description: 'Natural attractions, springs, rock formations, and parks' },
  { name: 'Island', description: 'Islands, islets, and island-hopping destinations' },
  { name: 'Cave', description: 'Caves, caverns, and underground rivers' },
  { name: 'Cultural / Heritage', description: 'Museums, shrines, churches, and historical sites' },
];

// -----------------------------------------------------------------------------
// Destinations
// -----------------------------------------------------------------------------
export interface DestinationSeed {
  slug: string;
  name: string;
  province: string;
  municipality: string;
  summary: string;
  description: string;
  bestTime: string;
  gettingThere: string;
  imageUrl: string;
  imageAlt: string;
  capacity: number;
  categories: string[];
  fees: { label: string; amountPhp: number }[];
  hours: { days: string; opensCloses: string }[];
  tips: { kind: TipKind; text: string }[];
}

// Approximate [latitude, longitude]. Town-level accuracy at best: verify on site before production.
const COORDS: Record<string, [number, number]> = {
  'agusan-marsh-wildlife-sanctuary': [8.35, 125.95], 'balangay-shrine-museum': [8.9655, 125.504], 'britania-group-of-islands': [8.78, 126.28],
  'butuan-national-museum': [8.9496, 125.5409], 'cagwait-white-beach': [8.94, 126.13], 'cloud-9-boardwalk': [9.8425, 126.1638],
  'dayasan-floating-village': [9.758, 125.501], 'guyam-island': [9.7917, 126.1722], 'hinatuan-enchanted-river': [8.4187, 126.3305],
  'lake-mainit': [9.45, 125.5167], 'laswitan-lagoon': [9.22, 126.18], 'mabua-pebble-beach': [9.7348, 125.5638],
  'magallanes-marker': [8.984, 125.483], 'magpupungko-rock-pools': [9.923, 126.123], 'mount-hilong-hilong': [9.1, 125.6],
  'naked-island': [9.752, 126.18], 'siargao-island': [9.8482, 126.0458], 'sohoton-cove': [9.642, 125.964],
  'sugba-lagoon': [9.825, 126.015], 'tinuy-an-falls': [8.185, 126.145],
};

const BASE_DESTINATIONS: DestinationSeed[] = [
  {
    slug: 'tinuy-an-falls',
    name: 'Tinuy-an Falls',
    province: 'Surigao del Sur',
    municipality: 'Bislig City',
    summary:
      'Wide, multi-tiered curtain waterfall in Bislig City, often called the Niagara Falls of the Philippines.',
    description:
      'Tinuy-an Falls is a broad, three-tiered waterfall in Bislig City, Surigao del Sur. Its wide curtain of water spreads across a limestone shelf and drops into a cool, turquoise basin that visitors can swim in when conditions are safe. The site has cottages, a viewing area, and a bamboo raft ride that brings visitors close to the main curtain. It is one of the best-known natural attractions in the Caraga Region.',
    bestTime: 'March to June; avoid heavy-rain days',
    gettingThere:
      'From Bislig City proper, take a tricycle or habal-habal to the falls in Barangay Mangagoy. Public vans and buses connect Bislig City to Butuan City and Davao City.',
    imageUrl: '/images/destinations/tinuy-an-falls.jpg',
    imageAlt: 'Wide curtain of Tinuy-an Falls dropping into a turquoise pool',
    capacity: 300,
    categories: ['Falls', 'Nature'],
    fees: [
      { label: 'Adult', amountPhp: 50 },
      { label: 'Child (below 12)', amountPhp: 25 },
      { label: 'Environmental', amountPhp: 20 },
      { label: 'Bamboo raft ride (optional)', amountPhp: 100 },
    ],
    hours: [{ days: 'Mon-Sun', opensCloses: '7:00 AM - 5:00 PM' }],
    tips: [
      { kind: TipKind.highlight, text: 'The bamboo raft ride takes you right up to the main curtain of the falls.' },
      { kind: TipKind.highlight, text: 'Three tiers and a wide basin make it good for both viewing and swimming.' },
      { kind: TipKind.tip, text: 'After heavy rain the water turns muddy and swimming may be closed; check conditions first.' },
      { kind: TipKind.tip, text: 'Bring water shoes. The rocks near the basin are slippery.' },
    ],
  },
  {
    slug: 'hinatuan-enchanted-river',
    name: 'Hinatuan Enchanted River',
    province: 'Surigao del Sur',
    municipality: 'Hinatuan',
    summary:
      'Deep, crystal-clear saltwater spring in Hinatuan with striking blue water and a cave at its source.',
    description:
      'The Hinatuan Enchanted River is a very deep saltwater spring that feeds into the Philippine Sea. Its water shifts between deep blue and emerald depending on the light, and a cave opening at its source adds to its mystique. Swimming is allowed in designated areas under lifeguard supervision. Visitors also come for the local fish-feeding activity that is commonly held around midday.',
    bestTime: 'Morning visits on dry, sunny days',
    gettingThere:
      'Hinatuan is about 2 to 3 hours by road from Tandag City or Bislig City. From the town proper, take a tricycle or habal-habal to the river site in Barangay Talisay.',
    imageUrl: '/images/destinations/hinatuan-enchanted-river.jpg',
    imageAlt: 'Clear blue water of the Hinatuan Enchanted River surrounded by trees',
    capacity: 400,
    categories: ['Nature'],
    fees: [
      { label: 'Adult', amountPhp: 100 },
      { label: 'Child (below 12)', amountPhp: 50 },
      { label: 'Life jacket rental', amountPhp: 50 },
      { label: 'Parking (van)', amountPhp: 50 },
    ],
    hours: [{ days: 'Mon-Sun', opensCloses: '8:00 AM - 4:00 PM' }],
    tips: [
      { kind: TipKind.highlight, text: 'The water is extremely deep and clear; the color shifts with the sunlight.' },
      { kind: TipKind.highlight, text: 'A fish-feeding activity is commonly held around noon.' },
      { kind: TipKind.tip, text: 'Swim only in designated areas and follow lifeguard instructions.' },
      { kind: TipKind.tip, text: 'Arrive early; the road from other Surigao del Sur towns is long.' },
    ],
  },
  {
    slug: 'magpupungko-rock-pools',
    name: 'Magpupungko Rock Pools',
    province: 'Surigao del Norte',
    municipality: 'Pilar',
    summary:
      'Tidal rock pools on Siargao Island that fill with clear water at low tide, ideal for swimming and jumping.',
    description:
      'Magpupungko Rock Pools are natural tidal pools carved into a wide coral rock shelf along the coast of Pilar on Siargao Island. At low tide the pools are calm, clear, and deep enough for swimming, while the open sea crashes beyond the rock wall. At high tide the pools are submerged and swimming is not possible, so timing matters. Local operators manage the site, which has a small shop area and basic facilities.',
    bestTime: 'Low tide, morning to early afternoon',
    gettingThere:
      'From General Luna, the site is roughly 45 to 60 minutes by motorbike or van heading north along the coastal road to Pilar. Look for the signs to Magpupungko.',
    imageUrl: '/images/destinations/magpupungko-rock-pools.jpg',
    imageAlt: 'Natural tidal rock pools at Magpupungko with the sea in the background',
    capacity: 250,
    categories: ['Beach', 'Nature'],
    fees: [
      { label: 'Adult', amountPhp: 50 },
      { label: 'Child (below 12)', amountPhp: 25 },
      { label: 'Parking (motorbike)', amountPhp: 20 },
    ],
    hours: [{ days: 'Mon-Sun', opensCloses: '6:00 AM - 5:00 PM (tide dependent)' }],
    tips: [
      { kind: TipKind.highlight, text: 'The deepest pool has a rock ledge popular for jumping at low tide.' },
      { kind: TipKind.tip, text: 'Check the local tide table before going; the pools are only usable around low tide.' },
      { kind: TipKind.tip, text: 'Wear reef shoes. The coral rock is sharp and slippery.' },
      { kind: TipKind.tip, text: 'Do not stay on the rock shelf when the tide begins to rise.' },
    ],
  },
  {
    slug: 'britania-group-of-islands',
    name: 'Britania Group of Islands',
    province: 'Surigao del Sur',
    municipality: 'San Agustin',
    summary:
      'Cluster of small islands, sandbars, and lagoons in San Agustin, popular for island hopping and snorkeling.',
    description:
      'The Britania Group of Islands is a cluster of small limestone islets, sandbars, and shallow lagoons off the coast of San Agustin, Surigao del Sur. Island hopping is done by local pump boat, with stops for swimming, snorkeling, and picnics on quiet white-sand shores. Boats are arranged through the local tourism office or accredited operators, and the best conditions are on calm days.',
    bestTime: 'March to June; calm-sea mornings',
    gettingThere:
      'Travel to San Agustin by road from Tandag City or Bislig City, then register at the local tourism office or boat landing to arrange a pump boat. Trips depend on sea and weather conditions.',
    imageUrl: '/images/destinations/britania-group-of-islands.jpg',
    imageAlt: 'Small islets and turquoise lagoons of the Britania Group of Islands',
    capacity: 150,
    categories: ['Island', 'Beach'],
    fees: [
      { label: 'Environmental', amountPhp: 50 },
      { label: 'Boat rental (per boat, up to 10 pax)', amountPhp: 3500 },
    ],
    hours: [{ days: 'Mon-Sun', opensCloses: '6:00 AM - 4:00 PM (weather permitting)' }],
    tips: [
      { kind: TipKind.highlight, text: 'Quiet sandbars and lagoons make it great for snorkeling and picnics.' },
      { kind: TipKind.tip, text: 'Boat trips can be cancelled in rough seas; keep your schedule flexible.' },
      { kind: TipKind.tip, text: 'Bring reef-safe sunscreen, water, and a dry bag. Facilities on the islets are minimal.' },
    ],
  },
  {
    slug: 'balangay-shrine-museum',
    name: 'Balangay Shrine Museum',
    province: 'Agusan del Norte',
    municipality: 'Butuan City',
    summary:
      'Heritage site in Butuan City preserving ancient balangay boats excavated from the Libertad area.',
    description:
      'The Balangay Shrine Museum in Butuan City preserves ancient wooden balangay boats that were excavated in the Libertad area. The boats, among the earliest known watercraft found in the Philippines, are displayed in a shrine-style building with interpretive exhibits on the early maritime trade and history of Butuan. It is a key stop for anyone interested in Caraga heritage.',
    bestTime: 'Any time of year; mornings are quieter',
    gettingThere:
      'From Butuan City proper, take a tricycle or jeepney heading to Barangay Libertad. The site is a short ride from the city center.',
    imageUrl: '/images/destinations/balangay-shrine-museum.jpg',
    imageAlt: 'Ancient balangay boats displayed inside the Balangay Shrine Museum in Butuan',
    capacity: 200,
    categories: ['Cultural / Heritage'],
    fees: [
      { label: 'Adult', amountPhp: 30 },
      { label: 'Student / Senior', amountPhp: 20 },
      { label: 'Guided tour (per group)', amountPhp: 100 },
    ],
    hours: [
      { days: 'Tue-Sun', opensCloses: '8:00 AM - 5:00 PM' },
      { days: 'Mon', opensCloses: 'Closed' },
    ],
    tips: [
      { kind: TipKind.highlight, text: 'See balangay boats that date back many centuries, preserved where they were found.' },
      { kind: TipKind.tip, text: 'Ask for a guide to understand the excavation story and the boats\' construction.' },
      { kind: TipKind.tip, text: 'Photography rules may apply inside the exhibits; ask staff before using flash.' },
    ],
  },
  // Sixth destination added so the Surigao del Sur land loop has more than two stops.
  {
    slug: 'cagwait-white-beach',
    name: 'Cagwait White Beach',
    province: 'Surigao del Sur',
    municipality: 'Cagwait',
    summary: 'Long white-sand beach in Cagwait with calm water, cottages, and sunrise views.',
    description:
      'Cagwait White Beach is a long stretch of fine white sand on the coast of Cagwait, Surigao del Sur. The shoreline is gently sloping and good for relaxed swimming on calm days. Local cottages and picnic areas line the beach, and the east-facing coast makes it a good place for sunrise views.',
    bestTime: 'March to June; early morning',
    gettingThere:
      'Cagwait is along the national highway of Surigao del Sur and reachable by bus or van from Tandag City or Bislig City. Tricycles run from the town proper to the beach.',
    imageUrl: '/images/destinations/cagwait-white-beach.jpg',
    imageAlt: 'White sand shoreline and calm water at Cagwait White Beach',
    capacity: 300,
    categories: ['Beach'],
    fees: [
      { label: 'Adult', amountPhp: 30 },
      { label: 'Child (below 12)', amountPhp: 15 },
      { label: 'Cottage rental', amountPhp: 300 },
    ],
    hours: [{ days: 'Mon-Sun', opensCloses: '6:00 AM - 6:00 PM' }],
    tips: [
      { kind: TipKind.highlight, text: 'The east-facing shoreline gives good sunrise views.' },
      { kind: TipKind.tip, text: 'Currents can strengthen on rough-sea days; swim near the cottage area.' },
    ],
  },
];

// -----------------------------------------------------------------------------
// Tour packages
// -----------------------------------------------------------------------------
interface PackageSeed {
  slug: string;
  name: string;
  summary: string;
  description: string;
  tourType: TourType;
  durationDays: number;
  priceWithFood: number;
  priceWithoutFood: number;
  minGroupSize: number;
  maxGroupSize: number;
  cancellationCutoffHrs: number;
  downPaymentPercent: number;
  imageUrl: string;
  imageAlt: string;
  stops: { destinationSlug: string; stopOrder: number; dayNumber: number }[];
  inclusions: { item: string; isIncluded: boolean; notes?: string }[];
  schedule: { departureDate: string; maxSlots: number; openForJoiners: boolean };
}

const DESTINATIONS: DestinationSeed[] = [...BASE_DESTINATIONS, ...EXTRA_DESTINATIONS];

const PACKAGES: PackageSeed[] = [
  {
    slug: 'surigao-del-sur-land-loop',
    name: 'Surigao del Sur Falls, Beach & Enchanted River Loop',
    summary:
      '2-day land tour covering Tinuy-an Falls in Bislig, Cagwait White Beach, and the Hinatuan Enchanted River.',
    description:
      'A guided two-day loop through the best-known land attractions of Surigao del Sur. Visit the wide curtain of Tinuy-an Falls in Bislig City, relax at Cagwait White Beach, and finish at the deep blue Hinatuan Enchanted River. Transport between stops, entrance and environmental fees, and a local guide are included. Choose the with-food option to add meals during the tour.',
    tourType: TourType.LandTour,
    durationDays: 2,
    priceWithFood: 3200,
    priceWithoutFood: 2400,
    minGroupSize: 4,
    maxGroupSize: 12,
    cancellationCutoffHrs: 72,
    downPaymentPercent: 30,
    imageUrl: '/images/packages/surigao-del-sur-land-loop.jpg',
    imageAlt: 'Tour van parked near Tinuy-an Falls in Bislig City',
    stops: [
      { destinationSlug: 'tinuy-an-falls', stopOrder: 1, dayNumber: 1 },
      { destinationSlug: 'cagwait-white-beach', stopOrder: 2, dayNumber: 1 },
      { destinationSlug: 'hinatuan-enchanted-river', stopOrder: 3, dayNumber: 2 },
    ],
    inclusions: [
      { item: 'Entrance and environmental fees', isIncluded: true, notes: 'All listed stops' },
      { item: 'Van transfers between stops', isIncluded: true },
      { item: 'Local tour guide', isIncluded: true },
      { item: 'Meals', isIncluded: true, notes: 'Only with the with-food option' },
      { item: 'Accommodation', isIncluded: false, notes: 'Arrange separately for the overnight stay' },
      { item: 'Personal expenses and tips', isIncluded: false },
    ],
    schedule: { departureDate: '2027-01-23', maxSlots: 12, openForJoiners: true },
  },
  {
    slug: 'britania-island-hopping',
    name: 'Britania Island Hopping Day Trip',
    summary: '1-day island-hopping package around the Britania Group of Islands in San Agustin.',
    description:
      'A one-day island-hopping trip around the Britania Group of Islands. Cruise between islets, sandbars, and lagoons by pump boat with stops for swimming and snorkeling. Boat rental, life jackets, and environmental fees are included. Choose the with-food option for a packed seafood-style lunch on the islands. Trips depend on sea and weather conditions.',
    tourType: TourType.IslandHopping,
    durationDays: 1,
    priceWithFood: 2100,
    priceWithoutFood: 1500,
    minGroupSize: 2,
    maxGroupSize: 10,
    cancellationCutoffHrs: 48,
    downPaymentPercent: 30,
    imageUrl: '/images/packages/britania-island-hopping.jpg',
    imageAlt: 'Pump boat anchored near a sandbar at the Britania Group of Islands',
    stops: [{ destinationSlug: 'britania-group-of-islands', stopOrder: 1, dayNumber: 1 }],
    inclusions: [
      { item: 'Boat rental', isIncluded: true, notes: 'Pump boat for the whole group' },
      { item: 'Entrance and environmental fees', isIncluded: true },
      { item: 'Life jackets', isIncluded: true },
      { item: 'Lunch', isIncluded: true, notes: 'Only with the with-food option' },
      { item: 'Snorkeling gear', isIncluded: false, notes: 'Available for rent at the landing' },
      { item: 'Land transfer to the boat landing', isIncluded: false },
    ],
    schedule: { departureDate: '2027-01-30', maxSlots: 10, openForJoiners: true },
  },
];

// -----------------------------------------------------------------------------
// Seed steps
// -----------------------------------------------------------------------------
async function seedRoles(): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  for (const roleName of ROLES) {
    const role = await prisma.role.upsert({ where: { roleName }, update: {}, create: { roleName } });
    map.set(role.roleName, role.roleId);
  }
  console.log(`  roles: ${ROLES.length}`);
  return map;
}

async function seedLocations(): Promise<Map<string, number>> {
  const municipalityIds = new Map<string, number>(); // key: "Province|Municipality"
  let count = 0;
  for (const [provinceName, municipalities] of Object.entries(LOCATIONS)) {
    const province = await prisma.province.upsert({
      where: { provinceName },
      update: {},
      create: { provinceName },
    });
    for (const municipalityName of municipalities) {
      const municipality = await prisma.municipality.upsert({
        where: { provinceId_municipalityName: { provinceId: province.provinceId, municipalityName } },
        update: {},
        create: { provinceId: province.provinceId, municipalityName },
      });
      municipalityIds.set(`${provinceName}|${municipalityName}`, municipality.municipalityId);
      count++;
    }
  }
  console.log(`  provinces: ${Object.keys(LOCATIONS).length}, municipalities: ${count}`);
  return municipalityIds;
}

async function seedCategories(): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  for (const { name, description } of CATEGORIES) {
    const category = await prisma.category.upsert({
      where: { categoryName: name },
      update: { description },
      create: { categoryName: name, description },
    });
    map.set(category.categoryName, category.categoryId);
  }
  console.log(`  categories: ${CATEGORIES.length}`);
  return map;
}

async function seedDestinations(
  municipalityIds: Map<string, number>,
  categoryIds: Map<string, number>,
): Promise<Map<string, number>> {
  const destinationIds = new Map<string, number>();

  for (const d of DESTINATIONS) {
    const municipalityId = municipalityIds.get(`${d.province}|${d.municipality}`);
    if (municipalityId === undefined) {
      throw new Error(`Unknown municipality "${d.municipality}" in "${d.province}" for ${d.slug}`);
    }

    const core = {
      municipalityId,
      name: d.name,
      summary: d.summary,
      description: d.description,
      bestTime: d.bestTime,
      gettingThere: d.gettingThere,
      imageUrl: d.imageUrl,
      imageAlt: d.imageAlt,
      capacity: d.capacity,
      latitude: COORDS[d.slug]?.[0] ?? null,
      longitude: COORDS[d.slug]?.[1] ?? null,
    };

    const destinationId = await prisma.$transaction(async (tx) => {
      const destination = await tx.destination.upsert({
        where: { slug: d.slug },
        update: { ...core, status: 'active' },
        create: { slug: d.slug, ...core },
      });
      const id = destination.destinationId;

      // Fees have a natural unique key (destination, label)
      for (const fee of d.fees) {
        await tx.fee.upsert({
          where: { destinationId_label: { destinationId: id, label: fee.label } },
          update: { amountPhp: fee.amountPhp },
          create: { destinationId: id, label: fee.label, amountPhp: fee.amountPhp },
        });
      }

      // Replace child rows that have no natural unique key
      await tx.openingHour.deleteMany({ where: { destinationId: id } });
      await tx.openingHour.createMany({
        data: d.hours.map((h) => ({ destinationId: id, days: h.days, opensCloses: h.opensCloses })),
      });

      await tx.highlightTip.deleteMany({ where: { destinationId: id } });
      await tx.highlightTip.createMany({
        data: d.tips.map((t) => ({ destinationId: id, kind: t.kind, text: t.text })),
      });

      await tx.destinationCategory.deleteMany({ where: { destinationId: id } });
      await tx.destinationCategory.createMany({
        data: d.categories.map((name) => {
          const categoryId = categoryIds.get(name);
          if (categoryId === undefined) throw new Error(`Unknown category "${name}" for ${d.slug}`);
          return { destinationId: id, categoryId };
        }),
      });

      return id;
    });

    destinationIds.set(d.slug, destinationId);
  }

  console.log(`  destinations: ${DESTINATIONS.length}`);
  return destinationIds;
}

async function seedTourPackages(destinationIds: Map<string, number>): Promise<void> {
  for (const p of PACKAGES) {
    const core = {
      name: p.name,
      summary: p.summary,
      description: p.description,
      tourType: p.tourType,
      durationDays: p.durationDays,
      priceWithFood: p.priceWithFood,
      priceWithoutFood: p.priceWithoutFood,
      minGroupSize: p.minGroupSize,
      maxGroupSize: p.maxGroupSize,
      cancellationCutoffHrs: p.cancellationCutoffHrs,
      downPaymentPercent: p.downPaymentPercent,
      imageUrl: p.imageUrl,
      imageAlt: p.imageAlt,
    };

    await prisma.$transaction(async (tx) => {
      const pkg = await tx.tourPackage.upsert({
        where: { slug: p.slug },
        update: { ...core, status: 'active' },
        create: { slug: p.slug, ...core },
      });
      const id = pkg.tourPackageId;

      await tx.packageDestination.deleteMany({ where: { tourPackageId: id } });
      await tx.packageDestination.createMany({
        data: p.stops.map((s) => {
          const destinationId = destinationIds.get(s.destinationSlug);
          if (destinationId === undefined) {
            throw new Error(`Unknown destination "${s.destinationSlug}" in package ${p.slug}`);
          }
          return { tourPackageId: id, destinationId, stopOrder: s.stopOrder, dayNumber: s.dayNumber };
        }),
      });

      for (const inc of p.inclusions) {
        await tx.packageInclusion.upsert({
          where: { tourPackageId_item: { tourPackageId: id, item: inc.item } },
          update: { isIncluded: inc.isIncluded, notes: inc.notes ?? null },
          create: { tourPackageId: id, item: inc.item, isIncluded: inc.isIncluded, notes: inc.notes ?? null },
        });
      }

      const departureDate = new Date(`${p.schedule.departureDate}T00:00:00.000Z`);
      await tx.tourSchedule.upsert({
        where: { tourPackageId_departureDate: { tourPackageId: id, departureDate } },
        update: { maxSlots: p.schedule.maxSlots, openForJoiners: p.schedule.openForJoiners },
        create: {
          tourPackageId: id,
          departureDate,
          maxSlots: p.schedule.maxSlots,
          openForJoiners: p.schedule.openForJoiners,
        },
      });
    });
  }
  console.log(`  tour packages: ${PACKAGES.length} (with stops, inclusions, 1 departure each)`);
}

async function seedAdmin(roleIds: Map<string, number>): Promise<void> {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@lakbaycaraga.test').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!';
  const roleId = roleIds.get(ADMIN_ROLE);
  if (roleId === undefined) throw new Error('Admin role was not seeded');

  // Argon2id, OWASP-recommended minimum parameters
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  // update does NOT overwrite an existing password, so re-seeding never resets it
  await prisma.user.upsert({
    where: { email },
    update: { roleId, isActive: true },
    create: { email, name: 'Lakbay Admin', passwordHash, roleId, isActive: true },
  });
  console.log(`  admin account: ${email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.warn('  WARNING: SEED_ADMIN_PASSWORD is not set; using the default dev password. Change it before deploying.');
  }
}

async function seedTourist(roleIds: Map<string, number>): Promise<void> {
  const email = (process.env.SEED_TOURIST_EMAIL ?? 'tourist@lakbaycaraga.test').toLowerCase();
  const roleId = roleIds.get('Registered User');
  if (roleId === undefined) throw new Error('Tourist role was not seeded');
  const passwordHash = await argon2.hash(process.env.SEED_TOURIST_PASSWORD ?? 'Tourist123!', {
    type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
  });
  await prisma.user.upsert({
    where: { email },
    update: { roleId, isActive: true }, // never resets an existing password
    create: { email, name: 'Sample Tourist', passwordHash, roleId, isActive: true },
  });
  console.log(`  sample tourist account: ${email}`);
}

async function main(): Promise<void> {
  console.log('Seeding Lakbay Caraga database...');
  const roleIds = await seedRoles();
  const municipalityIds = await seedLocations();
  const categoryIds = await seedCategories();
  const destinationIds = await seedDestinations(municipalityIds, categoryIds);
  await seedTourPackages(destinationIds);
  await seedAdmin(roleIds);
  await seedTourist(roleIds);
  console.log('Seeding complete.');
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
