import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

/**
 * Original comic-style ambience art. Ink + flat colour + halftone, no characters,
 * no logos, no Marvel assets. Re-run with `npm run art` after tweaking.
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
      <circle cx="2.2" cy="2.2" r="1.25" fill="#f7f0e2" opacity="0.16"/>
    </pattern>
    <pattern id="halftoneBig" width="16" height="16" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="2.4" fill="${accent}" opacity="0.3"/>
    </pattern>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop stop-color="${accent}" stop-opacity="0.38"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#halftone)"/>
  ${content}
  <rect width="${W}" height="${H}" fill="url(#halftoneBig)" opacity="0.45"/>
  <rect x="9" y="9" width="${W - 18}" height="${H - 18}" fill="none" stroke="${INK}" stroke-width="7" opacity="0.5"/>
  <path d="M0 0 L${W} 0 L${W} 90 L0 180 Z" fill="${INK}" opacity="0.18"/>
</svg>`
}

const rain = frame(
  `
  <circle cx="860" cy="180" r="230" fill="url(#glow)"/>
  <g fill="${INK}" opacity="0.92">
    <rect x="0" y="520" width="190" height="280"/>
    <rect x="175" y="440" width="150" height="360"/>
    <rect x="310" y="560" width="210" height="240"/>
    <rect x="500" y="480" width="190" height="320"/>
    <rect x="670" y="400" width="160" height="400"/>
    <rect x="810" y="520" width="210" height="280"/>
    <rect x="1000" y="450" width="200" height="350"/>
  </g>
  <g fill="#ffd166" opacity="0.9">
    <rect x="210" y="490" width="16" height="22"/><rect x="250" y="490" width="16" height="22"/>
    <rect x="700" y="450" width="16" height="22"/><rect x="740" y="450" width="16" height="22"/>
    <rect x="1040" y="500" width="16" height="22"/><rect x="1080" y="500" width="16" height="22"/>
    <rect x="540" y="530" width="16" height="22"/><rect x="580" y="530" width="16" height="22"/>
  </g>
  <g stroke="#bde7ff" stroke-width="3.4" stroke-linecap="round" opacity="0.58">
    ${Array.from({ length: 42 }, (_, i) => {
      const x = 25 + ((i * 137) % 1150)
      const y = 20 + ((i * 83) % 600)
      return `<line x1="${x}" y1="${y}" x2="${x - 26}" y2="${y + 62}"/>`
    }).join('')}
  </g>
  <path d="M820 80 L760 250 L830 238 L780 390 L930 210 L850 222 L900 80 Z" fill="#ffe08a" stroke="${INK}" stroke-width="6" opacity="0.92"/>
  <g fill="#8fd3ff" opacity="0.35">
    <ellipse cx="240" cy="735" rx="180" ry="18"/>
    <ellipse cx="820" cy="755" rx="230" ry="22"/>
  </g>`,
  '#143a63',
  '#07111f',
  '#4fc3ff',
)

const fire = frame(
  `
  <circle cx="590" cy="330" r="380" fill="url(#glow)"/>
  <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
    <path d="M430 780 C360 640 470 590 450 470 C560 540 590 590 590 650 C640 560 700 530 730 430 C820 570 850 690 780 780 Z" fill="#ff6b2c"/>
    <path d="M520 780 C480 700 540 640 545 585 C610 650 640 690 650 740 C680 690 715 665 740 620 C790 705 760 760 735 780 Z" fill="#ffd166"/>
    <path d="M600 780 C575 735 610 700 620 675 C660 715 680 745 670 780 Z" fill="#fff3c4"/>
  </g>
  <g fill="#ffb347">
    ${Array.from({ length: 26 }, (_, i) => {
      const x = 120 + ((i * 167) % 1000)
      const y = 90 + ((i * 97) % 520)
      const r = 3 + (i % 5)
      return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${0.4 + (i % 4) * 0.12}"/>`
    }).join('')}
  </g>
  <g fill="${INK}">
    <path d="M0 760 L120 700 L240 760 L340 715 L450 780 L1200 760 L1200 800 L0 800 Z"/>
    <rect x="0" y="770" width="1200" height="30"/>
  </g>
  <g fill="none" stroke="#ff8a4c" stroke-width="5" opacity="0.5">
    <path d="M180 560 C230 500 260 590 310 530"/>
    <path d="M850 540 C900 470 940 590 1000 520"/>
  </g>`,
  '#40120d',
  '#120604',
  '#ff7a2f',
)

const wind = frame(
  `
  <circle cx="300" cy="190" r="210" fill="url(#glow)"/>
  <path d="M0 630 C180 540 300 610 460 570 C640 525 760 590 920 550 C1040 520 1130 540 1200 520 L1200 800 L0 800 Z" fill="${INK}" opacity="0.85"/>
  <path d="M0 690 C200 620 360 700 520 650 C700 595 840 660 1000 620 C1100 596 1160 610 1200 600 L1200 800 L0 800 Z" fill="#1b6d72" opacity="0.85"/>
  <g fill="none" stroke="#c8fff4" stroke-width="5" stroke-linecap="round" opacity="0.7">
    <path d="M80 220 C300 140 520 250 760 170 C900 124 1030 150 1140 110"/>
    <path d="M120 320 C340 250 540 350 780 280 C940 232 1040 260 1160 220"/>
    <path d="M40 430 C260 340 460 460 700 380 C860 325 1000 360 1120 320"/>
    <path d="M220 520 C420 440 600 540 820 480"/>
  </g>
  <g fill="${INK}" stroke="#c8fff4" stroke-width="2.5" opacity="0.9">
    <path d="M760 260 C820 230 860 270 830 310 C800 350 740 320 760 260 Z"/>
    <path d="M360 470 C410 445 445 480 420 515 C395 550 340 520 360 470 Z"/>
    <path d="M970 430 C1015 405 1050 440 1030 475 C1008 510 950 480 970 430 Z"/>
  </g>
  <g stroke="${INK}" stroke-width="7" opacity="0.45">
    <path d="M0 740 L1200 690"/>
    <path d="M0 700 L1200 650"/>
  </g>`,
  '#0c3d46',
  '#06171c',
  '#5eead4',
)

const forest = frame(
  `
  <circle cx="830" cy="190" r="120" fill="#f6efd8" opacity="0.92"/>
  <circle cx="830" cy="190" r="160" fill="url(#glow)"/>
  <g fill="#0d2e23">
    ${Array.from({ length: 12 }, (_, i) => {
      const x = i * 110 - 40
      const h = 280 + (i % 4) * 60
      return `<path d="M${x} 800 L${x + 90} ${800 - h} L${x + 180} 800 Z"/>`
    }).join('')}
  </g>
  <g fill="#1f5a3f">
    ${Array.from({ length: 11 }, (_, i) => {
      const x = i * 120 - 70
      const h = 200 + (i % 3) * 55
      return `<path d="M${x} 800 L${x + 80} ${800 - h} L${x + 160} 800 Z"/>`
    }).join('')}
  </g>
  <g fill="${INK}" opacity="0.9">
    <rect x="150" y="610" width="18" height="190"/>
    <rect x="230" y="650" width="14" height="150"/>
    <rect x="960" y="620" width="20" height="180"/>
  </g>
  <g fill="#ffd166">
    ${Array.from({ length: 18 }, (_, i) => {
      const x = 120 + ((i * 173) % 980)
      const y = 300 + ((i * 89) % 330)
      return `<circle cx="${x}" cy="${y}" r="${2 + (i % 3)}" opacity="${0.45 + (i % 5) * 0.1}"/>`
    }).join('')}
  </g>
  <g fill="#d8f3e4" opacity="0.12">
    <ellipse cx="300" cy="600" rx="420" ry="40"/>
    <ellipse cx="850" cy="690" rx="380" ry="34"/>
  </g>
  <g stroke="${INK}" stroke-width="6" opacity="0.4">
    <path d="M0 740 L1200 700"/>
  </g>`,
  '#0c2c24',
  '#050f0c',
  '#78e08f',
)

const city = frame(
  `
  <circle cx="950" cy="180" r="150" fill="#ffd166" opacity="0.85"/>
  <circle cx="950" cy="180" r="230" fill="url(#glow)"/>
  <g fill="${INK}">
    <rect x="40" y="430" width="170" height="370"/>
    <rect x="190" y="340" width="130" height="460"/>
    <rect x="330" y="500" width="180" height="300"/>
    <rect x="480" y="380" width="130" height="420"/>
    <rect x="600" y="470" width="170" height="330"/>
    <rect x="760" y="300" width="150" height="500"/>
    <rect x="890" y="520" width="140" height="280"/>
    <rect x="1020" y="420" width="150" height="380"/>
  </g>
  <g fill="#b18cff">
    <rect x="220" y="380" width="18" height="12"/><rect x="260" y="380" width="18" height="12"/>
    <rect x="510" y="410" width="18" height="12"/><rect x="550" y="410" width="18" height="12"/>
    <rect x="800" y="350" width="18" height="12"/><rect x="840" y="350" width="18" height="12"/>
    <rect x="800" y="400" width="18" height="12"/><rect x="840" y="400" width="18" height="12"/>
    <rect x="1060" y="470" width="18" height="12"/><rect x="1100" y="470" width="18" height="12"/>
    <rect x="90" y="490" width="18" height="12"/><rect x="130" y="490" width="18" height="12"/>
  </g>
  <g fill="#ffd166">
    <rect x="370" y="540" width="14" height="10"/><rect x="410" y="540" width="14" height="10"/>
    <rect x="630" y="510" width="14" height="10"/><rect x="670" y="510" width="14" height="10"/>
    <rect x="920" y="560" width="14" height="10"/><rect x="960" y="560" width="14" height="10"/>
  </g>
  <g stroke="${INK}" stroke-width="6">
    <path d="M800 300 L800 200 L840 200"/>
    <path d="M850 200 L850 140"/>
  </g>
  <circle cx="850" cy="132" r="10" fill="#ff6b6b"/>
  <g stroke="#b18cff" stroke-width="4" opacity="0.45">
    <path d="M0 760 L1200 720"/>
  </g>`,
  '#2a1743',
  '#0d0717',
  '#b18cff',
)

const space = frame(
  `
  <circle cx="760" cy="380" r="300" fill="url(#glow)"/>
  <g fill="${INK}" opacity="0.9">
    <circle cx="810" cy="360" r="150" fill="#39245f"/>
  </g>
  <circle cx="810" cy="360" r="150" fill="#4a2c7a" opacity="0.9"/>
  <path d="M610 390 C700 330 900 330 1000 390 C900 450 700 450 610 390 Z" fill="none" stroke="#ff7ad9" stroke-width="12" opacity="0.9" transform="rotate(-16 810 390)"/>
  <circle cx="810" cy="360" r="150" fill="url(#halftoneBig)" opacity="0.6"/>
  <g fill="#f7f0e2">
    ${Array.from({ length: 70 }, (_, i) => {
      const x = 30 + ((i * 149) % 1140)
      const y = 24 + ((i * 103) % 740)
      const r = 1 + (i % 4) * 0.8
      return `<circle cx="${x}" cy="${y}" r="${r}" opacity="${0.35 + (i % 4) * 0.16}"/>`
    }).join('')}
  </g>
  <g fill="#6ef0ff" opacity="0.5">
    <ellipse cx="260" cy="260" rx="170" ry="80" transform="rotate(-24 260 260)"/>
    <ellipse cx="320" cy="610" rx="220" ry="90" transform="rotate(18 320 610)"/>
  </g>
  <g fill="#ff7ad9" opacity="0.28">
    <ellipse cx="980" cy="620" rx="260" ry="100" transform="rotate(-18 980 620)"/>
  </g>
  <path d="M120 660 L200 610 L280 680 L350 640 L420 700 L1200 660 L1200 800 L0 800 Z" fill="${INK}" opacity="0.92"/>
  <g stroke="#6ef0ff" stroke-width="2" opacity="0.45">
    <path d="M80 140 L220 180"/>
    <path d="M100 180 L200 210"/>
  </g>`,
  '#120a2b',
  '#05030c',
  '#ff7ad9',
)

await mkdir(path.resolve('public/images/ambience'), { recursive: true })

const scenes = { rain, fire, wind, forest, city, space }
for (const [name, svg] of Object.entries(scenes)) {
  await sharp(Buffer.from(svg))
    .resize(W, H)
    .webp({ quality: 82 })
    .toFile(path.resolve(`public/images/ambience/${name}.webp`))
}

console.log('Comic ambience art generated in public/images/ambience')
