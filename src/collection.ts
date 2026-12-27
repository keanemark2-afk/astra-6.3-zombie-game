// All specifications and prices are tuned for the game's roads and economy.
export const models = {
  car: { name: 'Comet GT', speed: 25, thrust: 11, turn: 1.98, mass: 1 },
  cab: { name: 'City Cab', speed: 21, thrust: 9.6, turn: 2.14, mass: 1.1 },
  wagon: { name: 'Vista Wagon', speed: 22, thrust: 9, turn: 1.78, mass: 1.2 },
  van: { name: 'Cargo Van', speed: 18, thrust: 7.4, turn: 1.62, mass: 1.48 },
}
export const fleetModels = {
  ...models,
  pickup: { name: 'Bison 4x4', speed: 24, thrust: 12, turn: 1.76, mass: 1.68 },
  patrol: { name: 'Interceptor', speed: 31, thrust: 13, turn: 1.86, mass: 1.24 },
  rally: { name: 'Falcon RS', speed: 28, thrust: 14, turn: 2.34, mass: 0.98 },
}
export const showroom = {
  gtr: {
    name: 'Nissan GT-R Nismo',
    speed: 32,
    thrust: 16.7,
    turn: 2.28,
    mass: 1.32,
    price: 245,
    note: 'Twin turbo',
    color: 0xf3f0df,
    pitch: 0.93,
    size: [2.05, 4.72, 1.34],
  },
  hellcat: {
    name: 'Dodge Challenger SRT',
    speed: 33,
    thrust: 18.8,
    turn: 1.95,
    mass: 1.69,
    price: 315,
    note: 'Supercharged V8',
    color: 0x962ef5,
    pitch: 0.78,
    size: [2.13, 4.96, 1.44],
  },
  countach: {
    name: 'Lamborghini Countach',
    speed: 34,
    thrust: 16.6,
    turn: 2.25,
    mass: 1.07,
    price: 420,
    note: 'Classic wedge',
    color: 0xffcb11,
    pitch: 1.02,
    size: [2.09, 4.28, 1.09],
  },
  porsche: {
    name: 'Porsche 911 GT3 RS',
    speed: 35,
    thrust: 17.9,
    turn: 2.7,
    mass: 1.05,
    price: 535,
    note: 'Track special',
    color: 0x72ed46,
    pitch: 1.08,
    size: [2.02, 4.55, 1.28],
  },
  f40: {
    name: 'Ferrari F40',
    speed: 36,
    thrust: 18.2,
    turn: 2.42,
    mass: 1.02,
    price: 625,
    note: 'Twin turbo V8',
    color: 0xf32116,
    pitch: 0.98,
    size: [2.08, 4.43, 1.16],
  },
  italia: {
    name: 'Ferrari 458 Italia',
    speed: 37,
    thrust: 19.2,
    turn: 2.55,
    mass: 1.08,
    price: 780,
    note: 'Mid-engine V8',
    color: 0xf41923,
    pitch: 1.14,
    size: [2.02, 4.53, 1.2],
  },
  mclaren: {
    name: 'McLaren 720S',
    speed: 38,
    thrust: 20.2,
    turn: 2.57,
    mass: 1.09,
    price: 910,
    note: 'Carbon monocoque',
    color: 0xff6b0a,
    pitch: 1.06,
    size: [2.06, 4.58, 1.18],
  },
  aventador: {
    name: 'Lamborghini Aventador SVJ',
    speed: 39,
    thrust: 21,
    turn: 2.49,
    mass: 1.24,
    price: 1080,
    note: 'V12 all-wheel drive',
    color: 0x91f014,
    pitch: 1.01,
    size: [2.12, 4.88, 1.14],
  },
  jesko: {
    name: 'Koenigsegg Jesko',
    speed: 42,
    thrust: 22.6,
    turn: 2.63,
    mass: 1.08,
    price: 1460,
    note: 'Attack aero',
    color: 0x39dce4,
    pitch: 1.1,
    size: [2.11, 4.62, 1.2],
  },
  chiron: {
    name: 'Bugatti Chiron',
    speed: 44.5,
    thrust: 23.4,
    turn: 2.28,
    mass: 1.57,
    price: 1750,
    note: 'Quad turbo W16',
    color: 0x1871ed,
    pitch: 0.84,
    size: [2.1, 4.6, 1.2],
  },
} as const
export const catalog = { ...fleetModels, ...showroom }
export type Make = keyof typeof catalog
export type Exotic = keyof typeof showroom
export const isExotic = (id: Make): id is Exotic => Object.hasOwn(showroom, id)
export const premium = Object.keys(showroom) as Exotic[]
export const makes = Object.keys(catalog) as Make[]
export const dimensions = (id: Make): readonly number[] =>
  isExotic(id)
    ? showroom[id].size
    : {
        car: [2.12, 4.65, 1.34],
        cab: [2.1, 4.72, 1.45],
        van: [2.15, 5.25, 2.5],
        wagon: [2.14, 4.98, 1.53],
        pickup: [2.24, 5.4, 1.89],
        patrol: [2.12, 4.65, 1.55],
        rally: [2.12, 4.65, 1.36],
      }[id]
export const paintOptions = [
  ['Factory', 0],
  ['Racing red', 0xed1919],
  ['Solar', 0xffab13],
  ['Acid', 0x85f122],
  ['Lagoon', 0x10d2bf],
  ['Cobalt', 0x265ef3],
  ['Orchid', 0xba39fc],
  ['Pearl', 0xf6f3ed],
  ['Carbon', 0x222937],
] as const
export function bodyColor(id: Make, paint: number, index: number) {
  const custom = paintOptions[paint][1]
  if (custom) return custom
  if (isExotic(id)) return showroom[id].color
  switch (id) {
    case 'patrol':
      return 0x152236
    case 'pickup':
      return 0xd35a22
    case 'rally':
      return 0x1ecfc3
    case 'cab':
      return 0xffb423
    case 'van':
      return [0xe3d9c5, 0x76aabe, 0xbac5cb][index % 3]
    case 'wagon':
      return [0x209f92, 0x3562ad, 0x317765][index % 3]
    case 'car':
      return [0xf33a21, 0x186fd5, 0xb83169, 0xf77c19][index % 4]
  }
}
export const upgrades = [
  { id: 'engine', name: 'Engine', info: 'Top speed +6% · thrust +12%', base: 65 },
  { id: 'tires', name: 'Street tires', info: 'Grip, steering & brakes +10%', base: 50 },
  { id: 'nitro', name: 'Turbo', info: 'Longer boost · faster recharge', base: 60 },
  { id: 'armor', name: 'Ram kit', info: 'Impact +30% · less damage', base: 45 },
] as const
export type Part = (typeof upgrades)[number]['id']
export const newTune = () => ({ engine: 0, tires: 0, nitro: 0, armor: 0, paint: 0 })
export type Tune = ReturnType<typeof newTune>
export function stats(make: Make, tune: Tune) {
  const model = catalog[make]
  return {
    speed: model.speed * (1 + 0.06 * tune.engine),
    thrust: model.thrust * (1 + 0.12 * tune.engine),
    turn: model.turn * (1 + 0.1 * tune.tires),
    grip: 1 + 0.1 * tune.tires,
    mass: model.mass * (1 + 0.3 * tune.armor),
    duration: 1 + 0.25 * tune.nitro,
    recharge: 1 + 0.25 * tune.nitro,
  }
}
