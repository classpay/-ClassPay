// Genera los tamaños técnicos (iOS, Android, PWA) a partir de public/favicon.png.
// Salen en public/icons/ (ignorado por git): el repo solo contiene logo-web.png y favicon.png.
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const src = 'public/favicon.png'
mkdirSync('public/icons', { recursive: true })
for (const s of [32, 180, 192, 512]) {
  await sharp(src).resize(s, s).png().toFile(`public/icons/icon-${s}.png`)
}
// Maskable (Android): el símbolo ocupa el 80 % central sobre el beige del favicon.
await sharp(src).resize(410, 410)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: '#F7E7D3' })
  .png().toFile('public/icons/maskable-512.png')
console.log('Iconos generados')
