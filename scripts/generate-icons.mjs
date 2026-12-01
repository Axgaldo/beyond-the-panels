import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const publicDir = path.resolve('public')
const iconsDir = path.join(publicDir, 'icons')

function iconSvg({ maskable = false } = {}) {
  const padding = maskable ? 96 : 48
  const scale = maskable ? 0.82 : 1
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="30%" cy="20%" r="90%">
      <stop offset="0%" stop-color="#241650"/>
      <stop offset="48%" stop-color="#0b0620"/>
      <stop offset="100%" stop-color="#05030f"/>
    </radialGradient>
    <radialGradient id="nebulaA" cx="75%" cy="22%" r="55%">
      <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="nebulaB" cx="18%" cy="82%" r="55%">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sigil" x1="120" y1="100" x2="400" y2="420" gradientUnits="userSpaceOnUse">
      <stop stop-color="#6EE7F9"/>
      <stop offset="0.55" stop-color="#9A7DFF"/>
      <stop offset="1" stop-color="#E879F9"/>
    </linearGradient>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="7" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <rect width="512" height="512" fill="url(#nebulaA)"/>
  <rect width="512" height="512" fill="url(#nebulaB)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <circle cx="256" cy="256" r="188" fill="none" stroke="url(#sigil)" stroke-opacity="0.35" stroke-width="2.4"/>
    <circle cx="256" cy="256" r="150" fill="none" stroke="url(#sigil)" stroke-opacity="0.25" stroke-width="2" stroke-dasharray="3 12" stroke-linecap="round"/>
    <path d="M96 256c42-62 95-94 160-94s118 32 160 94c-42 62-95 94-160 94S138 318 96 256Z" fill="none" stroke="url(#sigil)" stroke-width="10" stroke-linejoin="round" filter="url(#glow)"/>
    <circle cx="256" cy="256" r="52" fill="none" stroke="url(#sigil)" stroke-width="7"/>
    <circle cx="256" cy="256" r="26" fill="url(#sigil)" filter="url(#glow)"/>
    <circle cx="268" cy="246" r="8" fill="#05030f"/>
    <path d="M256 30v26M256 456v26M30 256h26M456 256h26" stroke="url(#sigil)" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <g fill="#EEEAFF">
      <circle cx="128" cy="118" r="4" opacity="0.9"/>
      <circle cx="398" cy="146" r="3" opacity="0.75"/>
      <circle cx="352" cy="402" r="4" opacity="0.8"/>
      <circle cx="92" cy="356" r="3" opacity="0.6"/>
      <circle cx="436" cy="308" r="2.5" opacity="0.7"/>
      <circle cx="188" cy="436" r="2.5" opacity="0.55"/>
    </g>
  </g>
  <rect x="${padding / 2}" y="${padding / 2}" width="${512 - padding}" height="${512 - padding}" rx="${maskable ? 0 : 0}" fill="none"/>
</svg>`
}

await mkdir(iconsDir, { recursive: true })

const standardSvg = iconSvg()
await writeFile(path.join(publicDir, 'favicon.svg'), standardSvg, 'utf8')
await sharp(Buffer.from(standardSvg)).resize(192, 192).png().toFile(path.join(iconsDir, 'icon-192.png'))
await sharp(Buffer.from(standardSvg)).resize(512, 512).png().toFile(path.join(iconsDir, 'icon-512.png'))
await sharp(Buffer.from(standardSvg)).resize(180, 180).png().toFile(path.join(iconsDir, 'apple-touch-icon.png'))
await sharp(Buffer.from(iconSvg({ maskable: true }))).resize(512, 512).png().toFile(path.join(iconsDir, 'maskable-512.png'))

console.log('PWA icons generated in public/icons')
