// Loads viewer.html in headless Chromium (software GL, as CI) and prints what the generated assets cost in engine:
// load time per asset, bytes fetched, draw calls, triangles and texture memory. Also prints each
// shipped file's texture memory, today and as KTX2. `make test/assets`; SHOT=<file.png> saves the frame.
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { readShipped, table } from './textureBudget.ts'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright') as typeof import('playwright')

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const mb = (n: number): string => `${(n / 1e6).toFixed(2)} MB`

type Stats = Readonly<{ loads: readonly { id: string; ms: number }[]; drawCalls: number; triangles: number; textureBytes: number }>

const inEngine = async (): Promise<void> => {
  const server = await createServer({ configFile: join(root, 'vite.config.ts'), logLevel: 'error', server: { port: 0 } })
  await server.listen()
  const url = `${server.resolvedUrls?.local[0]}viewer.html`
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
    const errors: string[] = []
    const fetched: { url: string; bytes: number }[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('requestfinished', async (r) => {
      if (!r.url().endsWith('.glb')) return
      fetched.push({ url: r.url(), bytes: (await r.sizes()).responseBodySize })
    })
    await page.goto(url)
    await page.waitForFunction('window.__viewer !== undefined', undefined, { timeout: 120_000 })
    const stats = (await page.evaluate('window.__viewer')) as Stats
    if (errors.length > 0) throw new Error(errors.join('\n'))
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
    stats.loads.forEach((l) => console.log(`load ${l.id}: ${l.ms} ms`))
    const props = fetched.filter((f) => f.url.includes('/props/'))
    const chars = fetched.filter((f) => f.url.includes('/characters/'))
    console.log(`fetched props: ${props.length} files, ${mb(props.reduce((n, f) => n + f.bytes, 0))}`)
    console.log(`fetched cast: ${chars.length} files, ${mb(chars.reduce((n, f) => n + f.bytes, 0))}`)
    console.log(`draw calls ${stats.drawCalls}, triangles ${stats.triangles.toLocaleString('en-US')}, texture memory ${mb(stats.textureBytes)}`)
  } finally {
    await browser.close()
    await server.close()
  }
}

console.log(table(readShipped(join(root, 'public')).assets))
await inEngine()
