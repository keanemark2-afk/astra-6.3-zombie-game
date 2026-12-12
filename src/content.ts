export const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '−', '=']
export const CODES = [
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
  'Digit9',
  'Digit0',
  'Minus',
  'Equal',
]
export const SHIFT_LENGTH = 6
export const DIFFICULTY = [
  {
    name: 'Sightseer',
    scale: 0.72,
    speed: 0.88,
    damage: 0.54,
    score: 0.7,
    note: 'Slower hordes and lighter hits.',
  },
  { name: 'Survivor', scale: 1, speed: 1, damage: 1, score: 1, note: 'The standard night shift.' },
  {
    name: 'Nightmare',
    scale: 1.25,
    speed: 1.2,
    damage: 1.5,
    score: 1.5,
    note: 'Faster, tougher hordes. 1.5× score.',
  },
]
export type Kind = 'drifter' | 'sprinter' | 'bloater' | 'brute' | 'manager' | 'usher'
export const isBoss = (kind: Kind) => kind === 'manager' || kind === 'usher'
export const INFECTION = {
  drifter: { name: 'Drifter', hp: 94, speed: 1.38, size: 1, damage: 12, points: 100, eye: 0xffbb32 },
  sprinter: { name: 'Runner', hp: 68, speed: 3.55, size: 0.94, damage: 9, points: 140, eye: 0xff5019 },
  bloater: { name: 'Spitter', hp: 125, speed: 1.46, size: 1.02, damage: 14, points: 180, eye: 0xbdff24 },
  brute: { name: 'Bouncer', hp: 380, speed: 1.28, size: 1.28, damage: 21, points: 300, eye: 0xff4700 },
  usher: { name: 'The Usher', hp: 2200, speed: 2.15, size: 1.47, damage: 22, points: 2500, eye: 0xff5a23 },
  manager: { name: 'The Manager', hp: 2400, speed: 1.96, size: 1.58, damage: 25, points: 2500, eye: 0xff3717 },
} as const
export type GunID =
  | 'rattler'
  | 'ace'
  | 'riot'
  | 'buzz'
  | 'trident'
  | 'needle'
  | 'gale'
  | 'arc'
  | 'frost'
  | 'flare'
  | 'nova'
  | 'razor'
export interface Gun {
  id: GunID
  name: string
  type: string
  description: string
  color: string
  damage: number
  interval: number
  capacity: number
  stock: number
  reload: number
  spread: number
  recoil: number
  zoom: number
  reach: number
  tags: [string, string]
}
export const GUNS: Gun[] = [
  {
    id: 'rattler',
    name: 'Rattler',
    type: 'Auto rifle',
    description: 'Steady automatic fire. A versatile choice for the motel courtyard.',
    color: '#ff6838',
    damage: 33,
    interval: 0.113,
    capacity: 32,
    stock: 160,
    reload: 1.38,
    spread: 0.012,
    recoil: 0.29,
    zoom: 1.44,
    reach: 64,
    tags: ['Automatic', 'All-rounder'],
  },
  {
    id: 'ace',
    name: 'High Ace',
    type: 'Hand cannon',
    description: 'Unlimited reserve ammo. Precision hits deal triple damage.',
    color: '#ffc257',
    damage: 72,
    interval: 0.325,
    capacity: 8,
    stock: Infinity,
    reload: 1.12,
    spread: 0.004,
    recoil: 0.69,
    zoom: 1.48,
    reach: 62,
    tags: ['Infinite reserve', 'Precision'],
  },
  {
    id: 'riot',
    name: 'Roadkill',
    type: 'Scattergun',
    description: 'Ten pellets per blast. Hits shove nearby zombies back.',
    color: '#ff4734',
    damage: 19,
    interval: 0.66,
    capacity: 7,
    stock: 42,
    reload: 1.74,
    spread: 0.129,
    recoil: 1,
    zoom: 1.2,
    reach: 25,
    tags: ['10 pellets', 'Knockback'],
  },
  {
    id: 'buzz',
    name: 'Hornet',
    type: 'Machine pistol',
    description: 'High-speed spray. The light frame keeps you moving fast.',
    color: '#f5d240',
    damage: 19,
    interval: 0.058,
    capacity: 44,
    stock: 220,
    reload: 1.1,
    spread: 0.032,
    recoil: 0.19,
    zoom: 1.23,
    reach: 40,
    tags: ['Rapid fire', 'Lightweight'],
  },
  {
    id: 'trident',
    name: 'Trident',
    type: 'Burst carbine',
    description: 'Three shots per burst. A hit with the third deals double damage.',
    color: '#40dfc5',
    damage: 38,
    interval: 0.405,
    capacity: 27,
    stock: 135,
    reload: 1.4,
    spread: 0.008,
    recoil: 0.21,
    zoom: 1.65,
    reach: 64,
    tags: ['Triple burst', 'Finisher'],
  },
  {
    id: 'needle',
    name: 'Deadeye',
    type: 'Rail rifle',
    description: 'A focused beam cuts through a whole line of zombies. Aim for a magnified view.',
    color: '#53c9ff',
    damage: 205,
    interval: 0.94,
    capacity: 5,
    stock: 30,
    reload: 1.9,
    spread: 0.001,
    recoil: 0.85,
    zoom: 3.25,
    reach: 85,
    tags: ['Piercing', 'Scoped'],
  },
  {
    id: 'gale',
    name: 'Cyclone',
    type: 'Rotary cannon',
    description: 'Keep firing to spin up. A massive magazine for dense crowds.',
    color: '#fda048',
    damage: 23,
    interval: 0.052,
    capacity: 115,
    stock: 345,
    reload: 2.8,
    spread: 0.039,
    recoil: 0.21,
    zoom: 1.18,
    reach: 52,
    tags: ['Spin-up', 'Heavy'],
  },
  {
    id: 'arc',
    name: 'Live Wire',
    type: 'Arc caster',
    description: 'Lightning jumps from the first target to up to four nearby zombies.',
    color: '#6ff8ff',
    damage: 67,
    interval: 0.38,
    capacity: 14,
    stock: 56,
    reload: 1.85,
    spread: 0.008,
    recoil: 0.32,
    zoom: 1.3,
    reach: 29,
    tags: ['Chain lightning', '5 targets'],
  },
  {
    id: 'frost',
    name: 'Cold Snap',
    type: 'Cryo launcher',
    description: 'Detonates a burst of ice that slows a group for three seconds.',
    color: '#88beff',
    damage: 85,
    interval: 0.57,
    capacity: 9,
    stock: 45,
    reload: 1.64,
    spread: 0.01,
    recoil: 0.39,
    zoom: 1.34,
    reach: 45,
    tags: ['Area damage', 'Freeze'],
  },
  {
    id: 'flare',
    name: 'Sunburn',
    type: 'Flame projector',
    description: 'Sweeps a short cone of fire. Ignited zombies keep burning after you move on.',
    color: '#ff8439',
    damage: 11,
    interval: 0.075,
    capacity: 80,
    stock: 320,
    reload: 1.8,
    spread: 0.256,
    recoil: 0.1,
    zoom: 1.14,
    reach: 8.5,
    tags: ['Burn', 'Wide cone'],
  },
  {
    id: 'nova',
    name: 'Starfall',
    type: 'Plasma launcher',
    description: 'Slow, explosive orbs burst on impact. The blast throws back an entire pack.',
    color: '#ff5797',
    damage: 265,
    interval: 0.91,
    capacity: 4,
    stock: 16,
    reload: 2.08,
    spread: 0.003,
    recoil: 1,
    zoom: 1.26,
    reach: 70,
    tags: ['Explosive', 'Heavy'],
  },
  {
    id: 'razor',
    name: 'Ricochet',
    type: 'Saw launcher',
    description: 'Spinning discs slice through crowds and bounce twice off cover.',
    color: '#b5f665',
    damage: 102,
    interval: 0.48,
    capacity: 10,
    stock: 40,
    reload: 1.68,
    spread: 0.005,
    recoil: 0.52,
    zoom: 1.32,
    reach: 68,
    tags: ['Bouncing disc', 'Piercing'],
  },
]
export const PERKS = [
  { id: 'power', name: 'Overdrive', effect: '+22% weapon damage', icon: 'bolt' },
  { id: 'speed', name: 'Road runner', effect: '+15% movement speed', icon: 'fast' },
  { id: 'vitality', name: 'Second wind', effect: '+35 max health and a full heal', icon: 'plus' },
  { id: 'reload', name: 'Quick hands', effect: 'Reload 30% faster', icon: 'reload' },
  { id: 'heart', name: 'Blood bank', effect: 'Heal 2 HP per kill', icon: 'heart' },
  { id: 'haste', name: 'Redline', effect: '+18% firing speed', icon: 'burst' },
  { id: 'dash', name: 'Hot wheels', effect: 'Dash twice as often', icon: 'dash' },
  { id: 'crit', name: 'Bullseye', effect: '+65% headshot damage', icon: 'aim' },
  { id: 'pulse', name: 'Aftershock', effect: 'Dashes damage nearby zombies', icon: 'pulse' },
] as const
export type Perk = (typeof PERKS)[number]['id']
export interface Options {
  volume: number
  music: number
  sensitivity: number
  fov: number
  invert: boolean
  motion: boolean
  gore: boolean
  quality: number
  location: number
  difficulty: number
  gun: number
  muted: boolean
  assist: boolean
}
export const DEFAULTS: Options = {
  volume: 0.62,
  music: 0.32,
  sensitivity: 1,
  fov: 74,
  invert: false,
  motion: true,
  gore: true,
  quality: 1,
  location: 0,
  difficulty: 1,
  gun: 0,
  muted: false,
  assist: true,
}
