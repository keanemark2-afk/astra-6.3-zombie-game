import { GUNS, STARTER, SHIFT_LENGTH, type GunID, type Kind } from './content'

export const startingCredits = 100
const bounties: Record<Kind, number> = {
  drifter: 4,
  sprinter: 5,
  skater: 6,
  leaper: 7,
  bloater: 7,
  shade: 7,
  cinder: 8,
  siren: 9,
  medic: 10,
  siphon: 10,
  shell: 11,
  brute: 13,
  keeper: 35,
  headliner: 35,
  warden: 45,
  conductor: 45,
  manager: 55,
  usher: 55,
}
export const killReward = (kind: Kind, crit: boolean) => bounties[kind] + (crit ? 2 : 0)
export const streakBonus = (chain: number) => (chain > 0 && chain % 4 === 0 ? 4 : 0)
export const waveBonus = (wave: number) => 30 + 4 * (Math.min(wave, SHIFT_LENGTH) - 1)

export const prices: Record<GunID, number> = {
  rattler: 100,
  ace: 80,
  riot: 100,
  buzz: 125,
  trident: 175,
  needle: 250,
  gale: 325,
  arc: 460,
  frost: 350,
  flare: 275,
  nova: 560,
  razor: 450,
  service: 0,
  twin: 150,
  drum: 375,
  ember: 300,
  rocket: 450,
  swarm: 740,
  leech: 340,
  echo: 250,
  comet: 425,
  storm: 600,
  void: 660,
  prism: 820,
  pump: 120,
  eagle: 165,
  magnum: 210,
  whiteout: 390,
  coyote: 240,
  breach: 340,
  volta: 525,
  swift: 100,
  glacier: 280,
  halo: 390,
  lance: 465,
}
export const resale = (id: GunID) => Math.floor(prices[id] / 2)

// The shop sits between the starting area and the south street in both arenas.
export const STORE = { halfWidth: 3, front: 14, counter: 17, back: 19 }
export const SUPPLIES = [
  {
    id: 'med',
    name: 'First aid',
    price: 45,
    icon: 'plus',
    color: '#91f8b4',
    description: 'Restore up to 50 health immediately.',
  },
  {
    id: 'ammo',
    name: 'Ammo crate',
    price: 65,
    icon: 'arsenal',
    color: '#ffca65',
    description: 'Fully replenish every owned weapon, including reserves.',
  },
  {
    id: 'armor',
    name: 'Body armor',
    price: 90,
    icon: 'pulse',
    color: '#89dfff',
    description: 'Restore your armor to 50. It absorbs damage before you lose health.',
  },
] as const
// Survival keeps a shift wallet. Open World shares a balance with the motor club.
export class Shop {
  constructor(private wallet = { credits: startingCredits }) {}
  get credits() {
    return this.wallet.credits
  }
  set credits(n: number) {
    this.wallet.credits = n
  }
  private owned = new Set<GunID>([GUNS[STARTER].id])
  owns(slot: number) {
    return this.owned.has(GUNS[slot]?.id)
  }
  grant(slot: number) {
    this.owned.add(GUNS[slot].id)
  }
  buy(slot: number) {
    const gun = GUNS[slot]
    if (!gun || this.owns(slot) || this.credits < prices[gun.id]) return false
    this.credits -= prices[gun.id]
    this.owned.add(gun.id)
    return true
  }
  sell(slot: number) {
    if (slot === STARTER || !this.owns(slot)) return false
    const id = GUNS[slot].id
    this.owned.delete(id)
    this.credits += resale(id)
    return true
  }
}
