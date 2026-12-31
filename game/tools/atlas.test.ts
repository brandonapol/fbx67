import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Document } from '@gltf-transform/core'
import type { Material } from '@gltf-transform/core'
import sharp from 'sharp'
import type { Placed, Tile } from './atlas.ts'
import { FLAT_CELL, buildKit, gutter, pack, placeUv } from './atlas.ts'

const overlap = (a: Placed, b: Placed): boolean => a.x < b.x + b.cell && b.x < a.x + a.cell && a.y < b.y + b.cell && b.y < a.y + a.cell

const mixed: readonly Tile[] = [512, 64, 1024, 256, 32, 512, 128, 1024, 32, 256, 512].map((cell, i) => ({ id: `t${i}`, cell }))

test('packed tiles stay on the page, on their own grid, and never overlap', () => {
  const { width, height, tiles } = pack(mixed)
  assert.deepEqual([width, height], [2048, 2048])
  assert.equal(tiles.length, mixed.length)
  tiles.forEach((t, i) => {
    assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.cell <= width && t.y + t.cell <= height, `${t.id} leaves the page`)
    assert.ok(t.x % t.cell === 0 && t.y % t.cell === 0, `${t.id} is off its grid`)
    tiles.slice(i + 1).forEach((u) => assert.ok(!overlap(t, u), `${t.id} overlaps ${u.id}`))
  })
})

test('packing does not depend on the order the tiles arrive in', () => {
  assert.deepEqual(pack([...mixed].reverse()), pack(mixed))
})

test('a full page packs with no waste, and the page is no larger than it needs to be', () => {
  const quarters = Array.from({ length: 16 }, (_, i) => ({ id: `q${i}`, cell: 512 }))
  const size = (n: number): readonly number[] => [pack(quarters.slice(0, n)).width, pack(quarters.slice(0, n)).height]
  assert.deepEqual(size(16), [2048, 2048])
  assert.equal(new Set(pack(quarters).tiles.map((t) => `${t.x},${t.y}`)).size, 16)
  assert.deepEqual(size(8), [2048, 1024])
  assert.deepEqual(size(4), [1024, 1024])
  assert.deepEqual(size(2), [1024, 512])
  assert.deepEqual(size(1), [512, 512])
  assert.ok(pack(quarters.slice(0, 8)).tiles.every((t) => t.y + t.cell <= 1024), 'a tile falls off the half-height page')
  assert.throws(() => pack([...quarters, { id: 'one more', cell: 32 }]), /split it or shrink cells/)
})

test('pack refuses cells it cannot place on the grid, and repeated ids', () => {
  assert.throws(() => pack([{ id: 'a', cell: 300 }]), /not a power of two/)
  assert.throws(() => pack([{ id: 'a', cell: 4096 }]), /not a power of two from/)
  assert.throws(() => pack([{ id: 'a', cell: 64 }, { id: 'a', cell: 64 }]), /share an id/)
  assert.throws(() => pack([]), /at least one/)
})

test('UVs land inside the gutter of their own cell; a tiling UV is refused', () => {
  const t: Placed = { id: 'crate/0', cell: 512, x: 1024, y: 512 }
  const page = { width: 2048, height: 1024, tiles: [t] }
  const g = gutter(512)
  assert.deepEqual(placeUv(t, page, [0, 0]), [(1024 + g) / 2048, (512 + g) / 1024])
  assert.deepEqual(placeUv(t, page, [1, 1]), [(1536 - g) / 2048, (1024 - g) / 1024])
  assert.throws(() => placeUv(t, page, [2, 0]), /crate\/0: UV 2, 0 is outside/)
  assert.throws(() => placeUv(t, page, [Number.NaN, 0]), /outside/)
})

const solid = async (r: number, g: number, b: number): Promise<Uint8Array> =>
  new Uint8Array(await sharp({ create: { width: 64, height: 64, channels: 3, background: { r, g, b } } }).png().toBuffer())

const quad = (name: string, dress: (doc: Document, m: Material) => void): Document => {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const m = doc.createMaterial(name)
  dress(doc, m)
  const acc = (type: 'VEC2' | 'VEC3', a: number[]) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buffer)
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]))
    .setAttribute('TEXCOORD_0', acc('VEC2', [0, 0, 1, 0, 1, 1, 0, 1]))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array([0, 1, 2, 0, 2, 3])).setBuffer(buffer))
    .setMaterial(m)
  doc.createScene().addChild(doc.createNode(`${name}_mesh`).setMesh(doc.createMesh().addPrimitive(prim)))
  return doc
}

const red = await solid(200, 10, 10)
const redCrate = (): Document => quad('crate', (doc, m) => m.setBaseColorTexture(doc.createTexture().setMimeType('image/png').setImage(red)))
const greenCan = (): Document => quad('can', (_, m) => m.setBaseColorFactor([0, 1, 0, 1]).setRoughnessFactor(0.5).setMetallicFactor(0))

test('a kit is one material and one texture set, with a named node per prop whose UVs hit its own colors', async () => {
  const kit = await buildKit('dressing', [{ id: 'crate', doc: redCrate(), cell: 128 }, { id: 'can', doc: greenCan(), cell: 128 }])
  const root = kit.getRoot()
  assert.equal(root.listMaterials().length, 1)
  // Neither prop has a normal map, so prune drops the page that would be all flat.
  assert.equal(root.listTextures().length, 2)
  assert.equal(root.listBuffers().length, 1)
  assert.equal(root.listScenes().length, 1)
  assert.deepEqual(root.listScenes()[0].listChildren().map((n) => n.getName()), ['can', 'crate'])

  const [m] = root.listMaterials()
  const sample = async (image: Uint8Array | undefined, uv: readonly number[]): Promise<readonly number[]> => {
    const { data, info } = await sharp(image).raw().toBuffer({ resolveWithObject: true })
    const at = (Math.floor(uv[1] * info.height) * info.width + Math.floor(uv[0] * info.width)) * info.channels
    return [...data.subarray(at, at + 3)]
  }
  const uvsOf = (id: string): readonly number[][] => {
    const uv = root.listNodes().find((n) => n.getName() === `${id}_mesh`)?.getMesh()?.listPrimitives()[0].getAttribute('TEXCOORD_0')
    return Array.from({ length: 4 }, (_, i) => uv?.getElement(i, [0, 0]) ?? [])
  }
  for (const uv of uvsOf('crate')) assert.deepEqual(await sample(m.getBaseColorTexture()?.getImage() ?? undefined, uv), [200, 10, 10])
  for (const uv of uvsOf('can')) {
    assert.deepEqual(await sample(m.getBaseColorTexture()?.getImage() ?? undefined, uv), [0, 255, 0])
    assert.deepEqual(await sample(m.getMetallicRoughnessTexture()?.getImage() ?? undefined, uv), [255, 128, 0])
  }
  const { width } = await sharp(m.getBaseColorTexture()?.getImage() ?? undefined).metadata()
  assert.equal(width, pack([{ id: 'crate/0', cell: 128 }, { id: 'can/0', cell: FLAT_CELL }]).width)
})

test('the same props give the same pages in any order', async () => {
  const pages = async (flip: boolean): Promise<readonly (Uint8Array | null)[]> => {
    const parts = [{ id: 'crate', doc: redCrate(), cell: 128 }, { id: 'can', doc: greenCan(), cell: 128 }]
    return (await buildKit('dressing', flip ? parts.reverse() : parts)).getRoot().listTextures().map((t) => t.getImage())
  }
  assert.deepEqual(await pages(true), await pages(false))
})

test('a material the shared one cannot hold is refused by name', async () => {
  const kit = (dress: (doc: Document, m: Material) => void) => buildKit('k', [{ id: 'lamp', doc: quad('lamp', dress), cell: 64 }])
  await assert.rejects(kit((_, m) => m.setAlphaMode('BLEND')), /lamp: material lamp is not opaque/)
  await assert.rejects(kit((_, m) => m.setEmissiveFactor([1, 1, 0])), /is emissive/)
  await assert.rejects(kit((doc, m) => m.setBaseColorTexture(doc.createTexture().setImage(red)).setBaseColorFactor([1, 0, 0, 1])), /tints its albedo/)
})
