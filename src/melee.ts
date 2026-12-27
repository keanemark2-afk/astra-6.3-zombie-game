export const killsToCharge = 5
export const meleeWeapons = [
  {
    name: 'Slugger',
    kind: 'bat',
    color: '#66f7dc',
    damage: 76,
    reach: 2.45,
    interval: 0.49,
    arc: 0.95,
    push: 8,
    targets: 4,
  },
  {
    name: 'Fire Axe',
    kind: 'axe',
    color: '#ff7647',
    damage: 165,
    reach: 2.15,
    interval: 0.79,
    arc: 0.64,
    push: 4.2,
    targets: 2,
  },
] as const
export type Melee = (typeof meleeWeapons)[number]
