import type { Career } from './career'
import { missions, missionKey, type Ride } from './challenges'
import { catalog, setups } from './collection'
import { ARENAS } from './arena'
import { icon } from './identity'
import './challenges.css'

// Each stamp is drawn on a 64-unit plate. Keep the silhouette intact on
// small screens and leave the rows themselves as native, focusable buttons.
const stamps = {
  arsenal:
    '<g transform="rotate(29 32 32)"><path d="M14 17 18 9 22 17V45H14ZM28 12 32 4 36 12V45H28ZM42 17 46 9 50 17V45H42Z"/><path d="M14 49H22M28 49H36M42 49H50M15 24H22M29 20H35M43 24H50"/></g>',
  boss: '<path d="M15 41 11 32 13 20 20 13 32 9 44 13 51 20 53 32 49 41 43 43 41 52 36 55H28L23 52 21 43Z"/><path fill="currentColor" d="M18 28 28 32 25 37H21L18 34ZM46 28 36 32 39 37H43L46 34ZM30 42 32 38 34 42Z"/><path d="M28 54V49M36 54V49M16 19 24 21 22 16 28 14"/>',
  signal:
    '<circle cx="32" cy="20" r="4" fill="currentColor"/><path d="M23 12Q15 20 23 28M41 12Q49 20 41 28M16 6Q2 20 16 34M48 6Q62 20 48 34M18 56H46M21 56 32 24 43 56M26 43 40 51M24 51 38 43M27 37H37"/>',
  rally:
    '<path d="M7 44V34L14 28 20 17Q32 14 44 17L50 28 57 34V44ZM9 45V50H16V45M55 45V50H48V45M13 28H51M8 23H12L14 28M56 23H52L50 28M26 38H38M12 43H52"/><circle cx="17" cy="36" r="3" fill="currentColor"/><circle cx="47" cy="36" r="3" fill="currentColor"/><path d="M28 9V5M36 9V5"/>',
}
export function challengeMenu(career: Career, location: number, ride: Ride) {
  const arena = ARENAS[location],
    cinema = arena.theme === 'cinema'
  const rows = missions
    .map((m, i) => {
      const best = career.bestRun(missionKey(m.id, cinema))
      const tag = best ? 'Best ' + best.toLocaleString('en-US') : '+' + m.prize + ' CR'
      return `<button class="event-row" style="--accent:${m.color}" data-action="mission" data-index="${i}" aria-label="Play ${m.name}">
      <svg viewBox="0 0 64 64" class="event-emblem" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${stamps[m.id]}</svg>
      <span class="event-body"><strong>${m.name}</strong> <small>${m.seconds} SEC</small><span>${m.objective}</span></span>
      <span class="event-prize">${best ? icon('trophy') : ''}${tag}</span>${icon('play')}
    </button>`
    })
    .join('')
  return `<section class="events-page"><nav aria-label="Challenges">
    <header><h1>Challenges</h1><button data-action="event-map" aria-label="Change location">${icon('swap')}${arena.name}</button><button data-action="home" aria-label="Main menu">${icon('cross')}</button></header>
    <div class="event-summary"><span>${icon('trophy')} Earn credits on your first win at each location.</span><strong>${career.credits.toLocaleString('en-US')} CR</strong></div>
    ${rows}
    <div class="event-car"><div>Rally car <small>Free to try</small></div>
    <button data-action="ride-prev" aria-label="Previous car">${icon('left')}</button>
    <button data-action="ride-shop" title="Choose a car and paint for the rally" aria-label="Browse rally cars">${catalog[ride.make].name}</button>
    <button data-action="ride-next" aria-label="Next car">${icon('right')}</button>
    <button data-action="ride-tune" title="Change drive setup">${setups[ride.tune.setup].name}${icon('swap')}</button></div>
  </nav></section>`
}
