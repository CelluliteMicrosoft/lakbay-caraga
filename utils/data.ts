
export type Category = 'Beach' | 'Falls' | 'Nature' | 'Cultural'

export interface Destination {
  id: string; name: string; municipality: string; province: string; category: Category
  rating: number; fee: number; basePrice: number; hours: string; bestTime: string; stay: string
  meetUp: string; tip: string; summary: string; long: string; activities: string[]
  nearby: string[]; islandStops?: string[]; mapX: number; mapY: number
}

export const CATEGORIES: Category[] = ['Beach', 'Falls', 'Nature', 'Cultural']

export const PROVINCES = [
  'Agusan del Norte',
  'Agusan del Sur',
  'Surigao del Norte',
  'Surigao del Sur'
]

export const CAT_COLOR: Record<Category, string> = {
  Beach: '#198fb0',
  Falls: '#5577cf',
  Nature: '#0b7263',
  Cultural: '#c37a2c'
}

const ACTS: Record<Category, string[]> = {
  Beach: ['Swimming', 'Island hopping', 'Sunset watching', 'Local seafood'],
  Falls: ['Swimming', 'Photography', 'Short trek', 'Picnic'],
  Nature: ['Guided tour', 'Photography', 'Boat ride', 'Birdwatching'],
  Cultural: ['Museum visit', 'Local history', 'Photography', 'Souvenir shopping']
}

const base = {
  hours: '8:00 AM – 4:00 PM',
  bestTime: 'March to May, early morning',
  stay: 'Half to full day',
  tip: 'Bring refillable water, follow guide instructions, and keep soaps and sunscreen away from natural freshwater pools.',
  nearby: ['Local food stop', 'Scenic viewpoint']
}

const d = (
  id: string,
  name: string,
  municipality: string,
  province: string,
  category: Category,
  rating: number,
  fee: number,
  basePrice: number,
  summary: string,
  mapX: number,
  mapY: number,
  extra: Partial<Destination> = {}
): Destination => ({
  ...base,
  id,
  name,
  municipality,
  province,
  category,
  rating,
  fee,
  basePrice,
  summary,
  mapX,
  mapY,
  meetUp: municipality,
  activities: ACTS[category],
  long: `${summary} It sits in ${municipality}, ${province}, and is one of Caraga’s ${category.toLowerCase()} highlights. Go with a local guide when you can, follow posted rules, and ask the tourism desk about current conditions before you travel.`,
  ...extra
})

export const destinations: Destination[] = [
  d('hinatuan-enchanted-river', 'Enchanted River', 'Hinatuan', 'Surigao del Sur', 'Nature', 4.9, 100, 600, 'A deep sapphire-blue spring that flows into the sea, set in a quiet forest.', 78, 70),

  d('tinuy-an-falls', 'Tinuy-an Falls', 'Bislig', 'Surigao del Sur', 'Falls', 4.8, 50, 500, 'A wide, multi-tiered curtain of water in the forests of Bislig.', 70, 82),

  d('lake-mainit', 'Lake Mainit', 'Mainit', 'Surigao del Norte', 'Nature', 4.7, 0, 700, 'A large, calm lake with small fishing communities along its shores.', 46, 24),

  d('siargao-island', 'Siargao Island', 'General Luna', 'Surigao del Norte', 'Beach', 4.9, 0, 900, 'An island known for surf breaks, palm-lined roads and lagoon swims.', 90, 18, {
    islandStops: ['Naked Island', 'Guyam Island', 'Daku Island']
  }),

  d('britania-group-of-islands', 'Britania Group of Islands', 'San Agustin', 'Surigao del Sur', 'Beach', 4.8, 100, 1000, 'A cluster of small islets with white sand and clear water.', 82, 58, {
    islandStops: ['Main islet', 'Sandbar stop', 'Rock formation viewpoint']
  }),

  d('mount-hilong-hilong', 'Mount Hilong-hilong', 'Cabadbaran', 'Agusan del Norte', 'Nature', 4.6, 50, 800, 'A forested mountain range for hikers who want cool air and wide views.', 40, 38),

  d('laswitan-lagoon', 'Laswitan Lagoon', 'Cortes', 'Surigao del Sur', 'Nature', 4.7, 100, 850, 'A lagoon with rock formations and clear water, reached by boat.', 72, 62, {
    islandStops: ['Lagoon', 'Rock formations', 'Sandbar stop']
  }),

  d('balangay-shrine-museum', 'Balangay Shrine', 'Butuan City', 'Agusan del Norte', 'Cultural', 4.6, 50, 400, 'A heritage site that tells the story of ancient boats found in Butuan.', 34, 46),

  d('sohoton-cove', 'Sohoton Cove', 'Socorro', 'Surigao del Norte', 'Nature', 4.8, 150, 1100, 'Caves, lagoons and limestone islets, explored by boat.', 82, 9, {
    islandStops: ['Sohoton Cove', 'Jellyfish lagoon', 'Cave stop']
  }),

  d('sugba-lagoon', 'Sugba Lagoon', 'Del Carmen', 'Surigao del Norte', 'Nature', 4.8, 100, 900, 'Clear green water in a mangrove-ringed lagoon for paddling and swimming.', 74, 15, {
    islandStops: ['Sugba Lagoon', 'Lagoon viewing deck', 'Nearby islet stop']
  }),

  d('naked-island', 'Naked Island', 'General Luna', 'Surigao del Norte', 'Beach', 4.7, 0, 700, 'A bare white sandbar island, a popular island-hopping stop.', 87, 24, {
    islandStops: ['Naked Island', 'Sandbar stop']
  }),

  d('magpupungko-rock-pools', 'Magpupungko Rock Pools', 'Pilar', 'Surigao del Norte', 'Nature', 4.8, 50, 600, 'Natural rock pools that fill and drain with the tide.', 86, 13),

  d('cloud-9-boardwalk', 'Cloud 9 Boardwalk', 'General Luna', 'Surigao del Norte', 'Beach', 4.7, 0, 500, 'A surfing boardwalk with sunrise views and a lively island atmosphere.', 92, 21),

  d('guyam-island', 'Guyam Island', 'General Luna', 'Surigao del Norte', 'Beach', 4.6, 0, 650, 'A tiny palm-covered islet with white sand, easy to reach by boat.', 89, 28, {
    islandStops: ['Guyam Island', 'Nearby sandbar']
  }),

  d('dayasan-floating-village', 'Day-asan Floating Village', 'Surigao City', 'Surigao del Norte', 'Cultural', 4.5, 0, 450, 'A village built on stilts over the water, with a close view of local life.', 60, 12),

  d('mabua-pebble-beach', 'Mabua Pebble Beach', 'Tandag', 'Surigao del Sur', 'Beach', 4.5, 0, 400, 'A beach covered in smooth pebbles instead of sand.', 66, 56),

  d('cagwait-white-beach', 'Cagwait White Beach', 'Cagwait', 'Surigao del Sur', 'Beach', 4.6, 0, 450, 'A long white-sand beach with calm water.', 74, 67),

  d('agusan-marsh-wildlife-sanctuary', 'Agusan Marsh Wildlife Sanctuary', 'Bunawan', 'Agusan del Sur', 'Nature', 4.7, 50, 750, 'A vast wetland with floating islands and rich birdlife.', 30, 62),

  d('butuan-national-museum', 'Butuan National Museum', 'Butuan City', 'Agusan del Norte', 'Cultural', 4.5, 50, 350, 'A museum that keeps artifacts and stories from Butuan’s past.', 36, 50),

  d('magallanes-marker', 'Magallanes Marker', 'Butuan City', 'Agusan del Norte', 'Cultural', 4.4, 0, 300, 'A historical marker that recalls an early chapter of Butuan’s story.', 38, 53)
]

export const photoStyle = (x: Destination) => ({
  backgroundImage: `url(/images/destinations/${x.id}.jpg), linear-gradient(135deg, ${CAT_COLOR[x.category]}, #073e44)`,
  backgroundSize: 'cover',
  backgroundPosition: 'center'
})

export const getDest = (id: string) => destinations.find(x => x.id === id)

export type TourType = 'set-place' | 'land-tour' | 'island-hopping'

export interface Tour {
  id: string; destId: string; type: TourType; label: string; title: string; hours: string
  price: number; stops: string[]; allStops: string[]; available: boolean; blurb: string
}

export function getTours(x: Destination): Tour[] {
  const r = (n: number) => Math.round(n / 50) * 50
  const mk = (t: Omit<Tour, 'destId'>): Tour => ({
    ...t,
    destId: x.id
  })

  return [
    mk({
      id: `${x.id}:set`,
      type: 'set-place',
      label: 'Set place',
      title: `Day at ${x.name}`,
      hours: '4 hours',
      price: x.basePrice,
      stops: [x.name],
      allStops: [x.name, ...x.nearby],
      available: true,
      blurb: 'One specific place, with a guide.'
    }),

    mk({
      id: `${x.id}:land`,
      type: 'land-tour',
      label: 'Land tour',
      title: `${x.province} land tour`,
      hours: '8 hours',
      price: r(x.basePrice * 1.6),
      stops: [x.name, x.nearby[0] ?? ''].filter(Boolean),
      allStops: [x.name, ...x.nearby],
      available: true,
      blurb: 'This place and nearby stops, by road.'
    }),

    mk({
      id: `${x.id}:island`,
      type: 'island-hopping',
      label: 'Island hopping',
      title: `${x.name} island hopping`,
      hours: '6 hours',
      price: r(x.basePrice * 2.2),
      stops: x.islandStops?.slice(0, 2) ?? [],
      allStops: x.islandStops ?? [],
      available: !!x.islandStops,
      blurb: x.islandStops
        ? 'Hop between islands by boat.'
        : 'Not available for this place.'
    })
  ]
}

export const getTour = (tourId: string) => {
  const dest = getDest(tourId.split(':')[0])
  return dest
    ? getTours(dest).find(t => t.id === tourId)
    : undefined
}

