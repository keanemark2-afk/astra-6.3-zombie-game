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
// Dimensions, power and prices are gameplay values. The armored truck
// shares utility running gear, while the six coupes use coachwork profiles.
export const additions = {
  rx7: {
    name: 'Mazda RX-7 Spirit R',
    speed: 29,
    thrust: 15.8,
    turn: 2.65,
    mass: 0.88,
    price: 95,
    note: 'Twin rotor',
    color: 0xffb20c,
    pitch: 1.23,
    size: [1.94, 4.28, 1.22],
  },
  e30: {
    name: 'BMW M3 E30',
    speed: 30,
    thrust: 15.4,
    turn: 2.77,
    mass: 0.96,
    price: 165,
    note: 'Touring car',
    color: 0xeeefe9,
    pitch: 1.09,
    size: [1.93, 4.37, 1.38],
  },
  supra: {
    name: 'Toyota Supra RZ',
    speed: 33.5,
    thrust: 17.3,
    turn: 2.4,
    mass: 1.18,
    price: 295,
    note: 'Turbo straight six',
    color: 0x168580,
    pitch: 0.95,
    size: [2.01, 4.52, 1.28],
  },
  mach1: {
    name: 'Ford Mustang Mach 1',
    speed: 31,
    thrust: 19.3,
    turn: 1.88,
    mass: 1.61,
    price: 365,
    note: 'Fastback V8',
    color: 0xdf4915,
    pitch: 0.74,
    size: [2.06, 4.79, 1.29],
  },
  marauder: {
    name: 'Marauder 6×6',
    speed: 26,
    thrust: 14.5,
    turn: 1.77,
    mass: 2.26,
    price: 510,
    note: 'Armored hauler',
    color: 0x727c54,
    pitch: 0.68,
    size: [2.28, 5.52, 2.01],
  },
  corvette: {
    name: 'Chevrolet Corvette Z06',
    speed: 37.5,
    thrust: 19.8,
    turn: 2.51,
    mass: 1.2,
    price: 720,
    note: 'Flat-plane V8',
    color: 0x25b8ff,
    pitch: 1.03,
    size: [2.12, 4.69, 1.22],
  },
  fordgt: {
    name: 'Ford GT',
    speed: 40,
    thrust: 21.6,
    turn: 2.52,
    mass: 1.09,
    price: 1220,
    note: 'Le Mans aero',
    color: 0x104cd7,
    pitch: 1.07,
    size: [2.13, 4.75, 1.12],
  },
} as const
export const showroom = {
  ...additions,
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
export const premium = (Object.keys(showroom) as Exotic[]).sort((a, b) => showroom[a].price - showroom[b].price)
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
  { id: 'engine', name: 'Engine', info: 'Speed +6% · thrust +12%', base: 65 },
  { id: 'tires', name: 'Street tires', info: 'Grip, steering & brakes +10%', base: 50 },
  { id: 'nitro', name: 'Boost tank', info: 'Boost time & refill rate +25%', base: 60 },
  { id: 'armor', name: 'Ram kit', info: 'Impact +30% · less damage', base: 45 },
  { id: 'gears', name: 'Gearbox', info: 'Speed +10% · faster shifts', base: 55 },
  { id: 'turbo', name: 'Turbocharger', info: 'Thrust +16% · speed +4%', base: 70 },
  { id: 'flywheel', name: 'Flywheel', info: 'Thrust +9% · faster shifts', base: 35 },
  { id: 'brakes', name: 'Brake kit', info: 'Braking force +18%', base: 30 },
  { id: 'aero', name: 'Aero kit', info: 'Speed +7% · grip +5%', base: 40 },
] as const
export type Part = (typeof upgrades)[number]['id']
export const setups = [
  { name: 'Street', info: 'Balanced handling and standard gearing.' },
  { name: 'Track', info: 'Faster launch, tighter grip and stronger brakes. Speed rating −4%.' },
  { name: 'Drift', info: 'Quick steering with a loose rear axle for longer slides.' },
  { name: 'Combat', info: 'Auto turret fires ahead while moving. Harder hits. Speed rating −7%.' },
] as const
export const ratios = [
  { name: 'Standard', speed: 1, thrust: 1, info: 'Factory gearing' },
  { name: 'Short', speed: 0.89, thrust: 1.21, info: 'Faster launch · earlier shifts' },
  { name: 'Tall', speed: 1.17, thrust: 0.89, info: 'Longer gears · more speed' },
] as const
export const adjusters = [
  { id: 'final', name: 'Gear length', left: 'Launch', right: 'Top end' },
  { id: 'wing', name: 'Downforce', left: 'Speed', right: 'Grip' },
  { id: 'rack', name: 'Steering', left: 'Steady', right: 'Quick' },
  { id: 'bias', name: 'Brake force', left: 'Gentle', right: 'Firm' },
  { id: 'jet', name: 'Boost mix', left: 'Duration', right: 'Power' },
] as const
export const mounts = [
  {
    id: 'pod',
    name: 'Rocket pod',
    gun: 'rocket',
    base: 95,
    damage: 310,
    range: 64,
    delay: 0.93,
    heat: 0.49,
    info: 'Explosive rockets with a 6 m blast radius.',
  },
  {
    id: 'torch',
    name: 'Flamethrower',
    gun: 'flare',
    base: 70,
    damage: 23,
    range: 13,
    delay: 0.095,
    heat: 0.057,
    info: 'Sweeps a cone of fire. Targets keep burning.',
  },
  {
    id: 'scatter',
    name: 'Twin shotgun',
    gun: 'pump',
    base: 55,
    damage: 175,
    range: 22,
    delay: 0.52,
    heat: 0.235,
    info: 'Wide blasts hit groups harder at close range.',
  },
] as const
export const newTune = () => ({
  final: 10,
  wing: 10,
  rack: 10,
  bias: 10,
  jet: 10,
  mount: 0,
  fitted: 0,
  pod: 0,
  torch: 0,
  scatter: 0,
  engine: 0,
  tires: 0,
  nitro: 0,
  armor: 0,
  gears: 0,
  turbo: 0,
  flywheel: 0,
  brakes: 0,
  aero: 0,
  ratio: 0,
  paint: 0,
  setup: 0,
})
export type Tune = ReturnType<typeof newTune>
// Slot numbers follow the garage rows and the 1–3 driving shortcuts.
export const slotBit = (slot: number) => (slot > 0 ? 1 << (slot - 1) : 0)
export const hasMount = (t: Tune, slot: number) => !!(t.fitted & slotBit(slot))
export const fittedSlots = (t: Tune) => mounts.map((_, i) => i + 1).filter((i) => hasMount(t, i))
export function stats(make: Make, tune: Tune) {
  const model = catalog[make]
  const track = tune.setup === 1,
    drift = tune.setup === 2,
    combat = tune.setup === 3
  const ratio = ratios[tune.ratio]
  const grip = (1 + (tune.wing - 10) * 0.024) * (1 + 0.1 * tune.tires + 0.05 * tune.aero) * (track ? 1.21 : 1)
  const power = 1 + 0.12 * tune.engine + 0.16 * tune.turbo + 0.09 * tune.flywheel
  const gearing = 1 + 0.06 * tune.engine + 0.1 * tune.gears + 0.07 * tune.aero + 0.04 * tune.turbo
  return {
    speed:
      model.speed *
      (1 + (tune.final - 10) * 0.012) *
      (1 - (tune.wing - 10) * 0.007) *
      gearing *
      ratio.speed *
      (track ? 0.96 : combat ? 0.93 : 1),
    thrust:
      model.thrust *
      (1 - (tune.final - 10) * 0.015) *
      power *
      ratio.thrust *
      (track ? 1.135 : drift ? 1.07 : 1),
    shiftRate: 1 + 0.25 * tune.gears + 0.15 * tune.flywheel,
    turn:
      model.turn * (1 + (tune.rack - 10) * 0.035) * (1 + 0.1 * tune.tires) * (track ? 1.075 : drift ? 1.19 : 1),
    grip,
    braking: grip * (1 + (tune.bias - 10) * 0.034) * (1 + 0.18 * tune.brakes),
    mass: model.mass * (1 + 0.3 * tune.armor) * (combat ? 1.14 : 1),
    duration: (1 + 0.25 * tune.nitro) * (1 - (tune.jet - 10) * 0.032),
    recharge: 1 + 0.25 * tune.nitro,
  }
}
