// Genera los iconos PNG de la PWA a partir de un SVG (báscula).
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'public/icons')
await mkdir(outDir, { recursive: true })

const BG = '#111418'
const FG = '#a8c7fa'

// Báscula: cuerpo redondeado, esfera y aguja.
const bascula = (s) => `
  <g transform="translate(${256 - 160 * s} ${256 - 150 * s}) scale(${s})">
    <rect x="0" y="0" width="320" height="300" rx="70" fill="${FG}"/>
    <path d="M80 110a80 80 0 0 1 160 0z" fill="${BG}"/>
    <path d="M160 110l34-40" stroke="${FG}" stroke-width="16" stroke-linecap="round"/>
    <rect x="70" y="200" width="180" height="26" rx="13" fill="${BG}" opacity=".35"/>
  </g>`

const svgNormal = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="${BG}"/>${bascula(1)}</svg>`
const svgMaskable = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BG}"/>${bascula(0.78)}</svg>`

async function png(svg, size, name) {
  const buf = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer()
  await writeFile(resolve(outDir, name), buf)
  console.log('  ✓', name)
}

console.log('Generando iconos en public/icons/ …')
await png(svgNormal, 192, 'icon-192.png')
await png(svgNormal, 512, 'icon-512.png')
await png(svgNormal, 180, 'apple-touch-icon.png')
await png(svgMaskable, 192, 'icon-maskable-192.png')
await png(svgMaskable, 512, 'icon-maskable-512.png')
console.log('Hecho.')
