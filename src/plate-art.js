import { publicPlate } from './nameplates.js'

export const frameNames = {
  mint: 'Sóng ngọc',
  coral: 'Anh đào',
  frost: 'Băng tinh',
  royal: 'Hoàng kim',
  nova: 'Ngân hà',
}
export const titleNames = { new: 'Mới', vip: 'VIP', veteran: 'Lão luyện', admin: 'Admin' }

const svg = (body, className = '') =>
  `<svg aria-hidden="true" class="${className}" viewBox="0 0 40 40" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
const star = (x, y, r, c) =>
  `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10" fill="${c}"/>`
const repeat = (count, body) =>
  Array.from(
    { length: count },
    (_, i) => `<g transform="rotate(${(360 * i) / count} 20 20)">${body}</g>`
  ).join('')
const crown = `<path d="M4 11l9 6 7-13 7 13 9-6-4 19H8Z" fill="#ffca32" stroke="#89450b" stroke-width="2.2"/>
 <path d="M7 15l7 5 6-11 6 11 7-5-4 11H11Z" fill="#fff184"/>
 <path d="M10 29h20v4H10Z" fill="#ffa01c" stroke="#944005" stroke-width="1.6"/>
 <path d="M20 15l4 6-4 5-4-5Z" fill="#fe514a"/><path d="M20 17v5l-2-1Z" fill="#fff"/>`
const shield = `<path d="M20 2L35 9v10q0 10-15 19Q5 29 5 19V9Z" fill="#f3a64a" stroke="#412542" stroke-width="2"/>
 <path d="M20 5l12 6v8q0 8-12 15Q8 27 8 19v-8Z" fill="#fff2ab"/>
 <path d="M20 8l9 5v6q0 6-9 11-9-5-9-11v-6Z" fill="#1cb9ea"/><path d="M20 8l9 5v6q0 6-9 11Z" fill="#3054a6"/>
 ${star(20, 18, 8, 'white')}`
const sprout = `<path d="M19 34q-2-9 6-18" stroke="#0b573f" stroke-width="4"/>
 <path d="M20 23Q17 6 36 6Q38 22 20 23Z" fill="#32c65f" stroke="#0b573f" stroke-width="2.8"/>
 <path d="M19 29Q2 30 3 14q17-1 16 15Z" fill="#bdf95d" stroke="#0b573f" stroke-width="2.8"/>
 <path d="M24 18l6-6" stroke="#b6ff97" stroke-width="2.5"/>`
const motifs = {
  mint: `<path d="M20 2Q37 21 32 29a14 14 0 01-24 0Q3 21 20 2Z" fill="#39e4be" stroke="#126171" stroke-width="2"/>
 <path d="M8 24q4 3 12-1t12 1a12 12 0 01-24 0" fill="#1896cf"/><path d="M11 23q5 3 12-2t9 1" stroke="#dcffff" stroke-width="2.4"/><ellipse cx="17" cy="15" rx="2.4" ry="4" transform="rotate(28 17 15)" fill="white"/>`,
  coral: `${repeat(5, '<path d="M20 22C10 16 11 6 16 3Q18 2 20 6Q22 2 24 3C29 6 30 16 20 22Z" fill="#ffc0c9" stroke="#bb3362" stroke-width="1.5"/><path d="M20 17Q14 12 16 7Q19 8 20 17" fill="#fff1dc"/>')}<circle cx="20" cy="20" r="6" fill="#ff8a44"/><circle cx="20" cy="19" r="4" fill="#ffe977"/>`,
  frost: `${repeat(6, '<path d="M20 22L15.5 9 20 1l4.5 8Z" fill="#76e9ff" stroke="#2559ab" stroke-width="1.3"/><path d="M20 4v12l-3-7Z" fill="white"/>')}<path d="M20 12l7 8-7 8-7-8Z" fill="#216ae8" stroke="#edffff" stroke-width="2"/>${star(20, 20, 5, 'white')}`,
  royal: crown,
  nova: `<path d="M28 5A17 17 0 1029 35 16 16 0 0128 5Z" stroke="#582986" stroke-width="2.5" fill="#ffd66c"/><path d="M17 8Q-2 20 19 34Q4 21 17 8" fill="#fff7cc"/>${star(26, 19, 11, '#ee8bff')}${star(26, 19, 6, 'white')}${star(36, 9, 4, '#fff1b8')}`,
}
export const frameIcon = (id) => svg(motifs[id])
const crest = svg(
  `<path d="M2 8l11 9L20 1l7 16 11-9-6 23H8Z" fill="#ff9520" stroke="#5e1326" stroke-width="2"/>
 <path d="M6 13l9 8 5-17 5 17 9-8-4 14H10Z" fill="#fff59e"/>
 <path d="M20 12l8 11-8 12-8-12Z" fill="#e8252c" stroke="#ffc43d" stroke-width="2"/>
 <path d="M20 15v10l-5-2Z" fill="#fff"/><path d="M20 32V22l5 1Z" fill="#9d102e"/>`,
  'bbCrest'
)
const wing = svg(
  `<path d="M39 13Q16 14 2 2q0 9 11 16l-7-2q4 8 13 10l-5 1q9 10 24 9Z" fill="#d86e10" stroke="#6b2034" stroke-width="2"/>
 <path d="M37 15Q18 16 5 6q8 15 32 15ZM36 23l-24-4q8 8 24 9ZM35 30l-16-2q9 6 17 6" fill="#ffc747"/>
 <path d="M6 6Q17 15 37 14L36 17Q17 16 6 6ZM12 19L36 22V24Z" fill="#fff2b8"/>`,
  'bbWing'
)
const medal = { new: svg(sprout), vip: svg(crown), veteran: svg(shield), admin: '' }
const badges = Object.fromEntries(
  Object.keys(titleNames).map((key) => {
    const wings = key === 'admin' ? wing : ''
    const jewels = key === 'admin' ? crest + '<i></i><i></i><i></i>' : ''
    return [
      key,
      `<span class="bbRank rank-${key}">${wings}<span class="bbRibbon">${medal[key]}${titleNames[key]}</span>${wings}${jewels}</span>`,
    ]
  })
)
export const titleIcon = (id) => badges[id]

const edges = Object.fromEntries(
  Object.keys(motifs).map((key) => {
    const jewel = key === 'mint' ? star(20, 20, 10, '#a2ffeb') : motifs[key]
    return [key, svg(jewel, 'bbFinial')]
  })
)
const escapeText = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// Only names are free text. Both the picker and all maps use this artwork.
export function plateArt(plate) {
  const { name, frame, title } = publicPlate({ name: plate.name, plate }, true)
  const side = edges[frame]
  return `<span class="bayPlate frame-${frame}">${badges[title]}<span class="bbPlaque">${side}<b dir="auto">${escapeText(name)}</b>${side}</span></span>`
}
