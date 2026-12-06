import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

/**
 * Original comic-style preset covers, one bespoke scene per included preset.
 * Same visual language as generate-ambience-art.mjs (ink, flat shapes,
 * halftone, 1px frame feel). No characters, no logos, no Marvel assets.
 * Re-run with `npm run art:presets` after tweaking.
 */

const W = 1200
const H = 800
const INK = '#0b0910'

function frame(content, top, bottom, accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.7" y2="1">
      <stop stop-color="${top}"/>
      <stop offset="1" stop-color="${bottom}"/>
    </linearGradient>
    <pattern id="halftone" width="9" height="9" patternUnits="userSpaceOnUse">
      <circle cx="2.2" cy="2.2" r="1.25" fill="#f7f0e2" opacity="0.14"/>
    </pattern>
    <pattern id="halftoneBig" width="16" height="16" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="2.4" fill="${accent}" opacity="0.28"/>
    </pattern>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop stop-color="${accent}" stop-opacity="0.34"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#halftone)"/>
  ${content}
  <rect width="${W}" height="${H}" fill="url(#halftoneBig)" opacity="0.4"/>
  <rect x="9" y="9" width="${W - 18}" height="${H - 18}" fill="none" stroke="${INK}" stroke-width="7" opacity="0.5"/>
  <path d="M0 0 L${W} 0 L${W} 90 L0 180 Z" fill="${INK}" opacity="0.18"/>
</svg>`
}

/** Consejo de mundos — drama, espacio exterior y viento. */
const council = frame(
  `
  <circle cx="420" cy="330" r="330" fill="url(#glow)"/>
  <circle cx="420" cy="330" r="150" fill="#4a2c7a"/>
  <circle cx="420" cy="330" r="150" fill="url(#halftoneBig)" opacity="0.55"/>
  <path d="M170 380 C300 300 540 300 670 380 C540 460 300 460 170 380 Z" fill="none" stroke="#ff7ad9" stroke-width="13" opacity="0.9" transform="rotate(-12 420 380)"/>
  <circle cx="890" cy="170" r="62" fill="#39245f"/>
  <path d="M790 190 C840 160 940 160 990 190 C940 220 840 220 790 190 Z" fill="none" stroke="#6ef0ff" stroke-width="7" opacity="0.8" transform="rotate(-8 890 190)"/>
  <g fill="#f7f0e2">
    ${Array.from({ length: 60 }, (_, i) => {
      const x = 30 + ((i * 149) % 1140)
      const y = 24 + ((i * 103) % 700)
      const r = 1 + (i % 4) * 0.7
      return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${0.3 + (i % 4) * 0.15}"/>`
    }).join('')}
  </g>
  <g fill="#6ef0ff" opacity="0.4">
    <ellipse cx="950" cy="540" rx="230" ry="70" transform="rotate(-14 950 540)"/>
    <ellipse cx="250" cy="620" rx="200" ry="60" transform="rotate(10 250 620)"/>
  </g>
  <g fill="none" stroke="#c8fff4" stroke-width="4.5" stroke-linecap="round" opacity="0.55">
    <path d="M60 640 C260 580 420 640 620 590 C780 550 900 590 1060 545"/>
    <path d="M120 700 C320 650 480 700 660 660 C820 626 940 660 1100 620"/>
  </g>
  <path d="M60 800 L240 700 L400 760 L560 690 L720 770 L1200 710 L1200 800 Z" fill="${INK}" opacity="0.92"/>`,
  '#120a2b',
  '#05030c',
  '#ff7ad9',
)

/** Tormenta en el confín — tensión, lluvia y viento lejano. */
const storm = frame(
  `
  <circle cx="980" cy="200" r="240" fill="url(#glow)"/>
  <g fill="${INK}">
    <path d="M0 800 L0 560 L150 470 L230 560 L330 430 L430 580 L520 500 L640 620 L720 800 Z"/>
    <path d="M520 800 L640 560 L720 640 L820 500 L920 640 L1020 580 L1120 680 L1200 640 L1200 800 Z" opacity="0.92"/>
  </g>
  <path d="M925 130 L900 240 L945 232 L915 330 L990 205 L940 214 L968 130 Z" fill="#ffe08a" stroke="${INK}" stroke-width="5" opacity="0.85"/>
  <g stroke="#bde7ff" stroke-width="3.2" stroke-linecap="round" opacity="0.55">
    ${Array.from({ length: 48 }, (_, i) => {
      const x = 25 + ((i * 131) % 1150)
      const y = 15 + ((i * 79) % 620)
      return `<line x1="${x}" y1="${y}" x2="${x - 24}" y2="${y + 58}"/>`
    }).join('')}
  </g>
  <g fill="none" stroke="#c8fff4" stroke-width="4" stroke-linecap="round" opacity="0.45">
    <path d="M80 180 C300 110 520 210 760 140"/>
    <path d="M140 260 C360 200 580 290 820 220"/>
  </g>
  <g fill="#8fd3ff" opacity="0.32">
    <ellipse cx="300" cy="760" rx="200" ry="16"/>
    <ellipse cx="900" cy="780" rx="260" ry="18"/>
  </g>`,
  '#0e2440',
  '#050d18',
  '#4fc3ff',
)

/** Interludio junto al fuego — fuego cálido entre árboles. */
const campfire = frame(
  `
  <circle cx="600" cy="420" r="360" fill="url(#glow)"/>
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
    <path d="M460 800 C400 700 500 660 490 570 C580 630 610 670 610 720 C660 650 715 620 740 540 C815 660 840 740 780 800 Z" fill="#ff6b2c"/>
    <path d="M545 800 C510 740 560 700 565 660 C620 715 645 740 650 780 C675 735 705 715 725 680 C770 745 745 785 725 800 Z" fill="#ffd166"/>
    <path d="M615 800 C595 765 625 740 632 720 C665 750 680 770 672 800 Z" fill="#fff3c4"/>
  </g>
  <g fill="#ffb347">
    ${Array.from({ length: 22 }, (_, i) => {
      const x = 420 + ((i * 97) % 380)
      const y = 120 + ((i * 83) % 420)
      const r = 2.5 + (i % 4)
      return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${0.35 + (i % 4) * 0.13}"/>`
    }).join('')}
  </g>
  <g fill="#0d2e23">
    ${Array.from({ length: 7 }, (_, i) => {
      const x = -40 + i * 210
      const h = 330 + (i % 3) * 70
      return `<path d="M${x} 800 L${x + 105} ${800 - h} L${x + 210} 800 Z"/>`
    }).join('')}
  </g>
  <g fill="#1f5a3f" opacity="0.85">
    ${Array.from({ length: 6 }, (_, i) => {
      const x = 70 + i * 220
      const h = 210 + (i % 2) * 60
      return `<path d="M${x} 800 L${x + 80} ${800 - h} L${x + 160} 800 Z"/>`
    }).join('')}
  </g>
  <g fill="${INK}">
    <rect x="560" y="740" width="80" height="14" rx="7" transform="rotate(-8 600 747)"/>
    <rect x="575" y="752" width="70" height="12" rx="6" transform="rotate(7 610 758)"/>
  </g>`,
  '#3a140c',
  '#120604',
  '#ff7a2f',
)

/** Ascensión — épico, viento y espacio. */
const ascent = frame(
  `
  <circle cx="1020" cy="240" r="260" fill="url(#glow)"/>
  <g fill="#f7f0e2">
    ${Array.from({ length: 50 }, (_, i) => {
      const x = 40 + ((i * 157) % 1120)
      const y = 20 + ((i * 107) % 460)
      const r = 1 + (i % 3) * 0.8
      return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${0.32 + (i % 4) * 0.14}"/>`
    }).join('')}
  </g>
  <g fill="#6ef0ff" opacity="0.45">
    <path d="M780 120 C880 60 1010 80 1080 40 L1080 150 C1000 180 880 150 800 190 Z"/>
    <path d="M880 220 C950 180 1040 200 1100 170 L1100 250 C1030 270 950 240 890 260 Z"/>
  </g>
  <g fill="${INK}">
    <path d="M0 800 L0 640 L180 560 L300 640 L430 500 L560 620 L700 460 L830 600 L960 380 L1080 560 L1200 480 L1200 800 Z" opacity="0.94"/>
    <path d="M960 380 L1010 420 L1050 380 L1090 430 L1200 480 L1200 560 L1080 560 Z" fill="#1b1f3f"/>
  </g>
  <circle cx="1075" cy="350" r="7" fill="#ffd166"/>
  <circle cx="1075" cy="350" r="16" fill="#ffd166" opacity="0.3"/>
  <g fill="none" stroke="#c8fff4" stroke-width="4.5" stroke-linecap="round" opacity="0.6">
    <path d="M100 340 C320 270 540 360 760 290 C880 252 980 270 1090 230"/>
    <path d="M160 430 C380 360 600 450 820 380 C940 342 1040 360 1150 320"/>
  </g>
  <g fill="#d8f3ff" opacity="0.16">
    <ellipse cx="360" cy="720" rx="330" ry="36"/>
  </g>`,
  '#0c2438',
  '#050a14',
  '#6ef0ff',
)

/** La investigación silenciosa — misterio, ciudad y lluvia. */
const investigation = frame(
  `
  <circle cx="240" cy="180" r="130" fill="#f6efd8" opacity="0.7"/>
  <circle cx="240" cy="180" r="180" fill="url(#glow)"/>
  <g fill="${INK}">
    <rect x="60" y="360" width="130" height="440"/>
    <rect x="170" y="300" width="120" height="500"/>
    <rect x="280" y="430" width="160" height="370"/>
    <rect x="430" y="340" width="130" height="460"/>
    <rect x="550" y="480" width="150" height="320"/>
    <rect x="690" y="380" width="140" height="420"/>
    <rect x="820" y="520" width="130" height="280"/>
    <rect x="940" y="420" width="140" height="380"/>
    <rect x="1070" y="330" width="130" height="470"/>
  </g>
  <rect x="615" y="440" width="17" height="12" fill="#ffd166"/>
  <rect x="615" y="440" width="17" height="12" fill="#ffd166" opacity="0" />
  <circle cx="623" cy="446" r="46" fill="#ffd166" opacity="0.16"/>
  <g stroke="#bde7ff" stroke-width="3" stroke-linecap="round" opacity="0.42">
    ${Array.from({ length: 34 }, (_, i) => {
      const x = 30 + ((i * 137) % 1140)
      const y = 40 + ((i * 71) % 640)
      return `<line x1="${x}" y1="${y}" x2="${x - 18}" y2="${y + 44}"/>`
    }).join('')}
  </g>
  <g fill="#b18cff" opacity="0.55">
    <rect x="205" y="330" width="14" height="10"/>
    <rect x="1085" y="380" width="14" height="10"/>
    <rect x="465" y="370" width="14" height="10"/>
  </g>
  <g stroke="#b18cff" stroke-width="4" opacity="0.4">
    <path d="M0 770 L1200 730"/>
  </g>`,
  '#241540',
  '#0a0616',
  '#b18cff',
)

/** Frontera lejana — aventura, bosque y viento. */
const frontier = frame(
  `
  <circle cx="980" cy="250" r="90" fill="#f6efd8" opacity="0.8"/>
  <circle cx="980" cy="250" r="140" fill="url(#glow)"/>
  <circle cx="980" cy="250" r="150" fill="none" stroke="#f6efd8" stroke-width="2" opacity="0.3"/>
  <path d="M0 800 L0 620 C160 590 300 610 460 595 C640 578 780 600 940 585 C1050 575 1130 585 1200 578 L1200 800 Z" fill="${INK}" opacity="0.9"/>
  <g fill="#0d2e23">
    ${Array.from({ length: 9 }, (_, i) => {
      const x = 640 + i * 70
      const h = 60 + (i % 3) * 26
      return `<path d="M${x} 640 L${x + 26} ${640 - h} L${x + 52} 640 Z" opacity="0.95"/>`
    }).join('')}
  </g>
  <g fill="none" stroke="#c8fff4" stroke-width="4.5" stroke-linecap="round" opacity="0.62">
    <path d="M60 220 C300 150 520 250 760 180 C900 140 1020 160 1150 120"/>
    <path d="M120 320 C360 250 580 350 820 280"/>
    <path d="M200 430 C420 360 640 460 880 390 C1000 356 1080 380 1170 340"/>
  </g>
  <g stroke="#1f5a3f" stroke-width="5" stroke-linecap="round" opacity="0.9">
    ${Array.from({ length: 14 }, (_, i) => {
      const x = 90 + i * 80
      const y = 730 + (i % 3) * 18
      const lean = i % 2 === 0 ? -18 : -26
      return `<path d="M${x} ${y + 34} C${x + lean} ${y + 10} ${x + lean - 6} ${y - 6} ${x + lean - 12} ${y - 16}"/>`
    }).join('')}
  </g>
  <g stroke="#78e08f" stroke-width="4" opacity="0.5">
    <path d="M0 620 C300 600 600 615 900 592"/>
  </g>`,
  '#0a2e26',
  '#04100c',
  '#78e08f',
)

await mkdir(path.resolve('public/images/presets'), { recursive: true })

const scenes = { council, storm, campfire, ascent, investigation, frontier }
for (const [name, svg] of Object.entries(scenes)) {
  await sharp(Buffer.from(svg))
    .resize(W, H)
    .webp({ quality: 82 })
    .toFile(path.resolve(`public/images/presets/${name}.webp`))
}

/**
 * Square tiles for the two-per-row preset grid. The source scenes are 3:2, so
 * these are centre crops (campfire keeps the bottom, where the fire lives).
 * 640 px is enough for the largest tile and keeps each file small.
 */
const tilePositions = {
  council: 'centre',
  storm: 'centre',
  campfire: 'bottom',
  ascent: 'centre',
  investigation: 'centre',
  frontier: 'centre',
}
for (const name of Object.keys(scenes)) {
  await sharp(path.resolve(`public/images/presets/${name}.webp`))
    .resize(640, 640, { fit: 'cover', position: tilePositions[name] })
    .webp({ quality: 80 })
    .toFile(path.resolve(`public/images/presets/${name}-tile.webp`))
}

console.log('Preset covers and square tiles generated in public/images/presets')
