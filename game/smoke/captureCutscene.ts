import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import type { OverlayOptions } from 'sharp'
import { getCutscene, hasCutscene, listCutscenes, storyboardTimestamps } from '../src/cutscene.ts'
import { waitLoaded } from './loaded.ts'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright') as typeof import('playwright')

const root = fileURLToPath(new URL('..', import.meta.url))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type GridLayout = Readonly<{
  cols: number
  rows: number
  tileW: number
  tileH: number
  width: number
  height: number
}>

export const sheetLayout = (count: number, tileW = 480, tileH = 300, maxCols = 3): GridLayout => {
  const n = Math.max(1, count)
  const cols = Math.min(maxCols, n)
  const rows = Math.ceil(n / cols)
  return { cols, rows, tileW, tileH, width: cols * tileW, height: rows * tileH }
}

const labelSvg = (text: string, width: number): Buffer =>
  Buffer.from(
    `<svg width="${width}" height="28" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${width}" height="28" fill="rgba(20,18,16,0.82)"/>` +
      `<text x="10" y="19" fill="#f4ead6" font-family="monospace" font-size="14">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>` +
      `</svg>`,
  )

const captureStoryboard = async (id: string, outPath: string): Promise<void> => {
  if (!hasCutscene(id)) {
    const known = listCutscenes()
    throw new Error(`unknown cutscene "${id}". Registered: ${known.length ? known.join(', ') : '(none)'}`)
  }
  const spec = getCutscene(id)
  const times = storyboardTimestamps(spec)
  const port = Number(process.env.SMOKE_PORT ?? 4189)
  const baseUrl = `http://localhost:${port}/fbx67/play/`
  const index = readFileSync(join(root, 'dist', 'index.html'), 'utf8')

  let exited = false
  const server: ChildProcess = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
    stdio: 'ignore',
    detached: true,
    cwd: root,
  })
  server.on('exit', () => {
    exited = true
  })

  const waitForServer = async (tries = 120): Promise<void> => {
    await sleep(250)
    if (exited) throw new Error(`vite preview exited; is port ${port} taken? Set SMOKE_PORT.`)
    const body = await fetch(`${baseUrl}?test=1`).then(
      (r) => (r.ok ? r.text() : undefined),
      () => undefined,
    )
    if (body === index && !exited) return
    if (tries > 0) return waitForServer(tries - 1)
    throw new Error(`preview server never answered on ${baseUrl}`)
  }

  let browser: import('playwright').Browser | undefined
  try {
    await waitForServer()
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    const context = await browser.newContext({ viewport: { width: 960, height: 600 } })
    const page = await context.newPage()

    const layout = sheetLayout(times.length)
    const composites: OverlayOptions[] = []

    for (let i = 0; i < times.length; i++) {
      const t = times[i]!
      const url = `${baseUrl}?test=1&cutscene=${encodeURIComponent(id)}&t=${t}`
      await page.goto(url)
      await waitLoaded(page)
      await page.evaluate(([cid, sec]) => (window as any).__prologue.cutscene(cid, sec), [id, t] as const)
      const raw = await page.screenshot({ timeout: 120000 })
      const thumb = await sharp(raw).resize(layout.tileW, layout.tileH).png().toBuffer()
      const left = (i % layout.cols) * layout.tileW
      const top = Math.floor(i / layout.cols) * layout.tileH
      composites.push({ input: thumb, left, top })
      composites.push({ input: labelSvg(`${id} @ t=${t.toFixed(2)}s`, layout.tileW), left, top })
    }

    mkdirSync(dirname(outPath), { recursive: true })
    await sharp({
      create: { width: layout.width, height: layout.height, channels: 4, background: { r: 20, g: 18, b: 16, alpha: 1 } },
    })
      .composite(composites)
      .png()
      .toFile(outPath)
    await context.close()
    console.log(`Captured ${times.length} frames for "${id}" -> ${outPath}`)
  } finally {
    await browser?.close()
    if (server.pid !== undefined) {
      try {
        process.kill(-server.pid)
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ESRCH') throw e
      }
    }
  }
}

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const [, , id, out] = process.argv
  if (!id) {
    console.error('Usage: node smoke/captureCutscene.ts <cutscene-id> [out.png]')
    process.exit(1)
  }
  const dest = out ? resolve(out) : join(root, 'smoke-report', `cutscene-${id}.png`)
  await captureStoryboard(id, dest)
}
