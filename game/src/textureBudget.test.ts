import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseBudgets } from '../smoke/budget.ts'
import type { Asset, Image, Limits } from '../tools/textureBudget.ts'
import { MB, memory, problems, readAsset, readLimits, readShipped, rgbaMemory, totalMemory } from '../tools/textureBudget.ts'
import { MAX_EDGE, TRANSCODER } from '../tools/textures.ts'
import { bodies, coreCastIds } from './cast.ts'
import { spaces } from './levels.ts'
import { basisConfig } from './props.ts'

const text = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8')

const pipeline = text('../../docs/art/pipeline.md')
const perf = parseBudgets(text('../../docs/perf.md'))
const limits: Limits = readLimits(pipeline, Math.min(...Object.values(perf.spaces).map((s) => s.textureMB)))
const buildings = Object.keys(JSON.parse(text('../assets/environment.json')).buildings)
const shipped = readShipped(fileURLToPath(new URL('../public', import.meta.url)))

test('the limits come from the budget docs', () => {
  assert.deepEqual(limits, { textureMB: 512, downloadMB: 30, characterMB: 2.5, clipMB: 0.15, propMB: 1, buildingMB: 1.5 })
  assert.throws(() => readLimits(pipeline.replace('**30 MB**', '30'), 512), /"Assets total" budget row/)
})

const povCasts = Object.values(bodies)
  .map((b) => b.cast)
  .filter((c): c is NonNullable<typeof c> => c !== undefined)

const spaceCastSets: readonly ReadonlySet<string>[] = Object.values(spaces).map(
  (s) => new Set<string>([...coreCastIds, ...povCasts, ...s.figures.flatMap((f) => (f.cast ? [f.cast] : []))]),
)

test('every shipped model and texture is within budget and compressed', () => {
  assert.ok(shipped.assets.length > 50, 'found too few assets under game/public')
  assert.deepEqual(problems(shipped, limits, buildings, spaceCastSets), [])
})

test('shipped model textures are KTX2 and cut GPU memory by at least 60% against RGBA8', () => {
  const glbs = shipped.assets.filter((a) => a.path.endsWith('.glb'))
  const images = glbs.flatMap((a) => a.images)
  assert.ok(images.length > 0, 'found no model textures under game/public')
  assert.ok(images.every((i) => i.mime === 'image/ktx2'), 'expected every shipped model texture to be KTX2')
  assert.ok(totalMemory(glbs) <= 0.4 * rgbaMemory(glbs))
  assert.ok(totalMemory(shipped.assets) <= 0.4 * rgbaMemory(shipped.assets))
})

const image = (over: Partial<Image> = {}): Image => ({ slots: ['baseColorTexture'], mime: 'image/webp', width: 1024, height: 1024, ...over })
const prop = (over: Partial<Asset> = {}): Asset => ({ path: 'props/crate.glb', bytes: 1000, meshopt: true, images: [image()], ...over })
const check = (asset: Asset, files: readonly string[] = []): string => problems({ assets: [asset], files }, limits, buildings).join('\n')

test('texture memory counts every mip: RGBA8 for WebP, a quarter of it for KTX2', () => {
  assert.equal(memory(image({ width: 4, height: 2 })), (8 + 2 + 1) * 4)
  assert.equal(memory(image({ mime: 'image/ktx2' })) * 4, memory(image()))
  assert.equal((memory(image({ width: 2048, height: 2048 })) / MB).toFixed(1), '22.4')
})

test('each rule reports the file that breaks it', () => {
  assert.equal(check(prop()), '')
  assert.match(check(prop({ meshopt: false })), /props\/crate\.glb: not meshopt-compressed/)
  assert.match(check(prop({ bytes: 1.2 * MB })), /over the 1 MB limit for a prop/)
  assert.equal(check(prop({ path: 'props/storefront.glb', bytes: 1.2 * MB })), '')
  assert.match(check(prop({ path: 'characters/anims/owen/walk.glb', bytes: 0.2 * MB, images: [] })), /over the 0\.15 MB limit for a clip/)
  assert.match(check(prop({ images: [image({ mime: 'image/png' })] })), /ships as WebP or KTX2/)
  assert.match(check(prop({ images: [image({ width: 2048 })] })), /over the 1024 px limit/)
  assert.match(check(prop({ images: [image({ height: 1022 })] })), /multiples of 4/)
})

test('color maps stay at full resolution while data maps cap at 512 px; an atlas gets 2k for every map', () => {
  const at = (path: string, slot: string, size: number): string =>
    check(prop({ path, images: [image({ slots: [slot], width: size, height: size })] }))
  assert.equal(at('characters/owen.glb', 'baseColorTexture', MAX_EDGE.characterColor), '')
  assert.match(at('characters/owen.glb', 'normalTexture', 1024), /over the 512 px limit/)
  assert.equal(at('characters/owen.glb', 'normalTexture', MAX_EDGE.characterData), '')
  assert.equal(at('props/crate.glb', 'baseColorTexture', MAX_EDGE.propColor), '')
  assert.match(at('props/crate.glb', 'normalTexture', 1024), /over the 512 px limit/)
  assert.equal(at('props/crate.glb', 'normalTexture', MAX_EDGE.propData), '')
  assert.equal(at('props/atlas-dressing.glb', 'normalTexture', MAX_EDGE.atlas), '')
})

test('KTX2 must bring its transcoder, its mipmaps, and UASTC for data maps', () => {
  const ktx2 = (over: Partial<Image>): Asset => prop({ images: [image({ mime: 'image/ktx2', levels: 11, uastc: true, ...over })] })
  const files = TRANSCODER.map((f) => `basis/${f}`)
  assert.equal(check(ktx2({}), files), '')
  assert.match(check(ktx2({})), /without the transcoder file basis\/basis\.wasm\.js/)
  assert.match(check(ktx2({ levels: 1 }), files), /without mipmaps/)
  assert.match(check(ktx2({ slots: ['normalTexture'], width: 512, height: 512, uastc: false }), files), /UASTC, not ETC1S/)
  assert.equal(check(ktx2({ uastc: false }), files), '')
})

test('the totals fail when everything together is over', () => {
  const many = Array.from({ length: 100 }, (_, i) => prop({ path: `props/p${i}.glb`, bytes: 0.5 * MB }))
  const found = problems({ assets: many, files: [] }, limits, buildings).join('\n')
  assert.match(found, /of texture memory is over 512 MB/)
  assert.match(found, /of assets is over 30 MB/)
})

test('per-space cast sets bound lazy-loaded characters per space without exempting an oversized space', () => {
  const char = (id: string): Asset => ({
    path: `characters/${id}.glb`,
    bytes: 2 * MB,
    meshopt: true,
    images: [
      image({ width: 2048, height: 2048 }),
      image({ slots: ['normalTexture'], width: 512, height: 512 }),
      image({ slots: ['metallicRoughnessTexture'], width: 512, height: 512 }),
    ],
  })
  const roster = Array.from({ length: 22 }, (_, i) => `c${i}`)
  const assets = roster.map(char)
  assert.match(problems({ assets, files: [] }, limits, buildings).join('\n'), /of texture memory is over 512 MB/)
  const split = [new Set(roster.slice(0, 11)), new Set(roster.slice(11))]
  assert.deepEqual(problems({ assets, files: [] }, limits, buildings, split), [])
  const crowded = [new Set(roster)]
  assert.match(problems({ assets, files: [] }, limits, buildings, crowded).join('\n'), /of texture memory is over 512 MB/)
})

test('a stray PNG is read and refused; other files are not assets', () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  const asset = readAsset('textures/a.png', png)
  assert.equal(asset?.images[0].width, 1)
  assert.match(check(asset as Asset), /image\/png ships as WebP or KTX2/)
  assert.equal(readAsset('audio/rain.webm', png), undefined)
})

test('the engine looks for the transcoder where the audit does, and only once a KTX2 texture loads', () => {
  const { glueUrl, wasmUrl, lazyInit } = basisConfig('/fbx67/play/')
  assert.deepEqual([glueUrl, wasmUrl], TRANSCODER.map((f) => `/fbx67/play/basis/${f}`))
  assert.equal(lazyInit, true)
})
