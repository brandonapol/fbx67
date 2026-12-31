// Packs several props onto one shared texture set: one page for each of albedo, normal and packed AO/roughness/metal,
// one material, and one named node per prop in a single .glb. Pure but for sharp's resampling; the same props always
// give the same bytes. See docs/art/pipeline.md#shared-atlases.
import { Document } from '@gltf-transform/core'
import type { Accessor, Material, Texture } from '@gltf-transform/core'
import { mergeDocuments, prune, unpartition } from '@gltf-transform/functions'
import sharp from 'sharp'
import { MAX_EDGE } from './textures.ts'

export type Tile = Readonly<{ id: string; cell: number }>
export type Placed = Tile & Readonly<{ x: number; y: number }>
export type Page = Readonly<{ width: number; height: number; tiles: readonly Placed[] }>

const MIN_CELL = 32
// A material with no texture is one flat color, so it takes the smallest cell.
export const FLAT_CELL = MIN_CELL

const isPowerOfTwo = (n: number): boolean => Number.isInteger(Math.log2(n))

// Every second bit of n, from bit 0: the x of a Morton index (the y is the same of n / 2).
const evenBits = (n: number): number => (n === 0 ? 0 : (n % 2) + 2 * evenBits(Math.floor(n / 4)))

// Cells are power-of-two squares laid along a Morton curve, largest first, so each lands on a multiple of its own
// size: none overlap, no space is lost between them, and a cell stays whole down the mip chain. The curve fills the
// top half first, so a page at most half full is cut to half height.
export const pack = (tiles: readonly Tile[], max: number = MAX_EDGE.atlas): Page => {
  tiles.forEach((t) => {
    if (!isPowerOfTwo(t.cell) || t.cell < MIN_CELL || t.cell > max) throw new Error(`${t.id}: cell ${t.cell} is not a power of two from ${MIN_CELL} to ${max}`)
  })
  if (tiles.length === 0) throw new Error('an atlas needs at least one tile')
  if (new Set(tiles.map((t) => t.id)).size !== tiles.length) throw new Error('two atlas tiles share an id')
  const sorted = [...tiles].sort((a, b) => b.cell - a.cell || (a.id < b.id ? -1 : 1))
  const area = sorted.reduce((n, t) => n + t.cell ** 2, 0)
  const size = Math.max(sorted[0].cell, 2 ** Math.ceil(Math.log2(area) / 2))
  if (size > max) throw new Error(`the atlas needs ${(area / max ** 2).toFixed(2)} pages of ${max} px; split it or shrink cells`)
  const starts = sorted.map((_, i) => sorted.slice(0, i).reduce((n, t) => n + (t.cell / MIN_CELL) ** 2, 0))
  return { width: size, height: area <= size ** 2 / 2 ? size / 2 : size, tiles: sorted.map((t, i) => ({ ...t, x: evenBits(starts[i]) * MIN_CELL, y: evenBits(Math.floor(starts[i] / 2)) * MIN_CELL })) }
}

// Edge pixels repeated around each tile, so bilinear filtering and the first mips do not pull in a neighbor.
export const gutter = (cell: number): number => Math.max(4, cell / 64)

const EPSILON = 1e-3

export const placeUv = (t: Placed, page: Page, [u, v]: readonly [number, number]): readonly [number, number] => {
  if ([u, v].some((c) => !(c >= -EPSILON && c <= 1 + EPSILON))) throw new Error(`${t.id}: UV ${u}, ${v} is outside 0 to 1; a tiling material cannot go in an atlas`)
  const g = gutter(t.cell)
  const at = (origin: number, c: number): number => origin + g + Math.min(1, Math.max(0, c)) * (t.cell - 2 * g)
  return [at(t.x, u) / page.width, at(t.y, v) / page.height]
}

type Rgb = readonly [number, number, number]
type Slot = Readonly<{ name: string; of: (m: Material) => Texture | null; flat: (m: Material) => Rgb; empty: Rgb }>

const byte = (c: number): number => Math.round(Math.min(1, Math.max(0, c)) * 255)
const srgb = (c: number): number => byte(c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

const SLOTS: readonly Slot[] = [
  { name: 'diff', of: (m) => m.getBaseColorTexture(), flat: (m) => { const [r, g, b] = m.getBaseColorFactor(); return [srgb(r), srgb(g), srgb(b)] }, empty: [128, 128, 128] },
  { name: 'nor', of: (m) => m.getNormalTexture(), flat: () => [128, 128, 255], empty: [128, 128, 255] },
  { name: 'arm', of: (m) => m.getMetallicRoughnessTexture(), flat: (m) => [255, byte(m.getRoughnessFactor()), byte(m.getMetallicFactor())], empty: [255, 255, 0] },
]

const textured = (m: Material): boolean => SLOTS.some((s) => s.of(m) !== null)

// One material has one set of factors, so whatever a prop's own material adds beyond its maps would be lost.
const checkMaterial = (id: string, m: Material): void => {
  const refuse = (why: string): never => {
    throw new Error(`${id}: material ${m.getName()} ${why}, which a shared atlas material cannot hold`)
  }
  if (m.getAlphaMode() !== 'OPAQUE') refuse('is not opaque')
  if (m.getEmissiveTexture() || m.getEmissiveFactor().some((c) => c > 0)) refuse('is emissive')
  if (m.listExtensions().length > 0) refuse('uses a material extension')
  if (!textured(m)) return
  const occlusion = m.getOcclusionTexture()
  if (occlusion && occlusion !== m.getMetallicRoughnessTexture()) refuse('keeps occlusion outside the packed map')
  if (m.getBaseColorTexture() && m.getBaseColorFactor().some((c) => c !== 1)) refuse('tints its albedo')
  if (m.getMetallicRoughnessTexture() && (m.getRoughnessFactor() !== 1 || m.getMetallicFactor() !== 1)) refuse('scales its packed map')
  if (m.getNormalTexture() && m.getNormalScale() !== 1) refuse('scales its normal map')
  const infos = [m.getBaseColorTextureInfo(), m.getNormalTextureInfo(), m.getMetallicRoughnessTextureInfo()]
  if (infos.some((i) => i && (i.getTexCoord() !== 0 || i.listExtensions().length > 0))) refuse('moves its UVs')
}

const background = ([r, g, b]: Rgb): { r: number; g: number; b: number } => ({ r, g, b })

const tileImage = async (slot: Slot, m: Material, cell: number): Promise<Buffer> => {
  const image = slot.of(m)?.getImage()
  if (!image) return sharp({ create: { width: cell, height: cell, channels: 3, background: background(slot.flat(m)) } }).png().toBuffer()
  const g = gutter(cell)
  const inner = cell - 2 * g
  return sharp(image).removeAlpha().resize(inner, inner, { fit: 'fill' })
    .extend({ top: g, bottom: g, left: g, right: g, extendWith: 'copy' })
    .png().toBuffer()
}

const drawPage = async (slot: Slot, page: Page, materials: ReadonlyMap<string, Material>): Promise<Uint8Array> => {
  const layers = await Promise.all(
    page.tiles.map(async (t) => ({ input: await tileImage(slot, materials.get(t.id) as Material, t.cell), left: t.x, top: t.y })),
  )
  const base = sharp({ create: { width: page.width, height: page.height, channels: 3, background: background(slot.empty) } })
  return new Uint8Array(await base.composite(layers).png().toBuffer())
}

export type KitPart = Readonly<{ id: string; doc: Document; cell: number }>

// Merges the props into one document that shares one lossless (PNG) texture set; the caller compresses it.
export const buildKit = async (name: string, parts: readonly KitPart[]): Promise<Document> => {
  const kit = new Document()
  const scene = kit.createScene(name)
  const materials = new Map<string, Material>()
  const tileOf = new Map<Material, string>()
  const sorted = [...parts].sort((a, b) => (a.id < b.id ? -1 : 1))
  const cells = sorted.flatMap(({ id, doc, cell }) => {
    const copied = mergeDocuments(kit, doc)
    const own = doc.getRoot()
    const root = kit.createNode(id)
    scene.addChild(root)
    own.listScenes().forEach((s) => {
      s.listChildren().forEach((n) => root.addChild(copied.get(n) as typeof n))
      copied.get(s)?.dispose()
    })
    return own.listMaterials().map((m, i) => {
      const tile = `${id}/${i}`
      const mine = copied.get(m) as Material
      checkMaterial(id, mine)
      materials.set(tile, mine)
      tileOf.set(mine, tile)
      return { id: tile, cell: textured(mine) ? cell : FLAT_CELL }
    })
  })
  const page = pack(cells)
  const placed = new Map(page.tiles.map((t) => [t.id, t]))
  const pages = await Promise.all(SLOTS.map(async (s) => kit.createTexture(`${name}_${s.name}`).setMimeType('image/png').setImage(await drawPage(s, page, materials))))
  const shared = kit.createMaterial(name)
    .setBaseColorTexture(pages[0])
    .setNormalTexture(pages[1])
    .setOcclusionTexture(pages[2])
    .setMetallicRoughnessTexture(pages[2])
    .setDoubleSided([...materials.values()].some((m) => m.getDoubleSided()))

  // Two primitives with different materials may share one UV accessor, so every primitive gets its own copy.
  const buffer = kit.getRoot().listBuffers()[0] ?? kit.createBuffer()
  kit.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).forEach((p) => {
    const m = p.getMaterial()
    const tile = m && placed.get(tileOf.get(m) ?? '')
    if (!m || !tile) throw new Error(`${name}: a primitive has no material`)
    const uv = p.getAttribute('TEXCOORD_0')
    const count = p.getAttribute('POSITION')?.getCount() ?? 0
    if (textured(m) && !uv) throw new Error(`${tile.id}: textured but has no UVs`)
    const at = (i: number): readonly [number, number] => (textured(m) ? ((uv as Accessor).getElement(i, [0, 0]) as [number, number]) : [0.5, 0.5])
    const out = new Float32Array(Array.from({ length: count }, (_, i) => placeUv(tile, page, at(i))).flat())
    p.setAttribute('TEXCOORD_0', kit.createAccessor().setType('VEC2').setArray(out).setBuffer(buffer)).setMaterial(shared)
  })
  materials.forEach((m) => m.dispose())
  await kit.transform(prune({ keepAttributes: true }), unpartition())
  return kit
}
