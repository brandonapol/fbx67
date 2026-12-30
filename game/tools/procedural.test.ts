import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import type { BrickBlock, CurbBay, FalseFront, MaterialId, PowerPole, Surface, Vehicle } from './procedural.ts'
import { box, brickBlockPieces, buildDocument, curbBayPieces, falseFrontPieces, geometry, powerPolePieces, ridgeHeight, vehiclePieces } from './procedural.ts'

const manifest = JSON.parse(readFileSync(new URL('../assets/environment.json', import.meta.url), 'utf8'))
const storefront = manifest.buildings.storefront as FalseFront & { surfaces: Partial<Record<MaterialId, Surface>> }
const brickBlock = manifest.buildings.brickBlock as BrickBlock & { surfaces: Partial<Record<MaterialId, Surface>> }
const powerPole = manifest.buildings.powerPole as PowerPole & { surfaces: Partial<Record<MaterialId, Surface>> }
const curbBay = manifest.buildings.curbBay as CurbBay & { surfaces: Partial<Record<MaterialId, Surface>> }
const sedan50s = manifest.buildings.sedan50s as Vehicle & { surfaces: Partial<Record<MaterialId, Surface>> }
const pickup50s = manifest.buildings.pickup50s as Vehicle & { surfaces: Partial<Record<MaterialId, Surface>> }
const wagon50s = manifest.buildings.wagon50s as Vehicle & { surfaces: Partial<Record<MaterialId, Surface>> }

const hsvSaturation = ([r, g, b]: readonly [number, number, number]): number => {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

test('a box is 12 triangles with outward unit normals', () => {
  const g = geometry([box('trim', [0, 0, 0], [1, 2, 3])], 1)
  assert.equal(g.indices.length / 3, 12)
  for (let i = 0; i < g.positions.length; i += 3) {
    const n = [g.normals[i], g.normals[i + 1], g.normals[i + 2]]
    assert.ok(Math.abs(Math.hypot(n[0], n[1], n[2]) - 1) < 1e-6)
    const p = [g.positions[i], g.positions[i + 1], g.positions[i + 2]]
    const centre = [0.5, 1, 1.5]
    const out = p.reduce((s, v, k) => s + (v - centre[k]) * n[k], 0)
    assert.ok(out > 0, `normal at ${p} points inward`)
  }
})

test('triangle winding agrees with the normals', () => {
  const g = geometry(falseFrontPieces(storefront), 1.57)
  for (let t = 0; t < g.indices.length; t += 3) {
    const [a, b, c] = [g.indices[t], g.indices[t + 1], g.indices[t + 2]].map((i) => [0, 1, 2].map((k) => g.positions[i * 3 + k]))
    const u = b.map((v, k) => v - a[k])
    const w = c.map((v, k) => v - a[k])
    const face = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    const n = [0, 1, 2].map((k) => g.normals[g.indices[t] * 3 + k])
    assert.ok(face[0] * n[0] + face[1] * n[1] + face[2] * n[2] > 0)
  }
})

test('the storefront stays inside its lot and its false front hides the roof', () => {
  const g = geometry(falseFrontPieces(storefront), 1.57)
  const xs = g.positions.filter((_, i) => i % 3 === 0)
  const ys = g.positions.filter((_, i) => i % 3 === 1)
  assert.ok(Math.min(...xs) >= -0.31 && Math.max(...xs) <= storefront.width + 0.31)
  assert.ok(Math.min(...ys) >= 0)
  assert.ok(ridgeHeight(storefront) + 0.12 < storefront.frontHeight)
})

test('a false front lower than the ridge is refused', () => {
  assert.throws(() => falseFrontPieces({ ...storefront, frontHeight: 4 }), /must hide the ridge/)
})

test('an opening past the corner board is refused', () => {
  const wide = { ...storefront, openings: [{ kind: 'window' as const, x: 6, width: 2, sill: 0.7, height: 1.8 }] }
  assert.throws(() => falseFrontPieces(wide), /does not fit/)
})

test('the same parameters give the same bytes', async () => {
  const io = new NodeIO()
  const once = () => io.writeBinary(buildDocument('storefront', falseFrontPieces(storefront), storefront.surfaces))
  assert.deepEqual(await once(), await once())
})

test('each material in use is one primitive', () => {
  const doc = buildDocument('storefront', falseFrontPieces(storefront), storefront.surfaces)
  const materials = doc.getRoot().listMeshes()[0].listPrimitives().map((p) => p.getMaterial()?.getName())
  assert.deepEqual(materials.sort(), ['glass', 'roof', 'siding', 'trim'])
})

test('downtown brick block, power pole, and curb bay have outward winding and deterministic bytes', async () => {
  const io = new NodeIO()
  for (const [name, pieces, surfaces] of [
    ['brickBlock', brickBlockPieces(brickBlock), brickBlock.surfaces],
    ['powerPole', powerPolePieces(powerPole), powerPole.surfaces],
    ['curbBay', curbBayPieces(curbBay), curbBay.surfaces],
  ] as const) {
    const g = geometry(pieces, 1.5)
    for (let t = 0; t < g.indices.length; t += 3) {
      const [a, b, c] = [g.indices[t], g.indices[t + 1], g.indices[t + 2]].map((i) => [0, 1, 2].map((k) => g.positions[i * 3 + k]))
      const u = b.map((v, k) => v - a[k])
      const w = c.map((v, k) => v - a[k])
      const face = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      const n = [0, 1, 2].map((k) => g.normals[g.indices[t] * 3 + k])
      assert.ok(face[0] * n[0] + face[1] * n[1] + face[2] * n[2] > 0, `${name} triangle ${t / 3} winding inverted`)
    }
    const once = () => io.writeBinary(buildDocument(name, pieces, surfaces))
    assert.deepEqual(await once(), await once())
  }
})

test('downtown kit rejects invalid parameters', () => {
  assert.throws(() => brickBlockPieces({ ...brickBlock, parapetHeight: 0.1 }), /parapet/)
  assert.throws(() => powerPolePieces({ ...powerPole, height: 3 }), /at least 5 m/)
  assert.throws(() => curbBayPieces({ ...curbBay, width: 0 }), /positive/)
  assert.throws(() => vehiclePieces({ ...sedan50s, length: 2.0 }), /length/)
  assert.throws(() => vehiclePieces({ ...pickup50s, width: 3.0 }), /width/)
  assert.throws(() => vehiclePieces({ ...wagon50s, wheelRadius: 0.1 }), /wheelRadius/)
})

test('1950s-60s parked vehicle variants have outward winding, deterministic bytes, PBR bounds, and modest triangle count', async () => {
  const io = new NodeIO()
  const variants = [
    ['sedan50s', sedan50s],
    ['pickup50s', pickup50s],
    ['wagon50s', wagon50s],
  ] as const

  for (const [name, spec] of variants) {
    const pieces = vehiclePieces(spec)
    const g = geometry(pieces, 1)
    const tris = g.indices.length / 3
    assert.ok(tris > 100 && tris <= 500, `${name} triangle count ${tris} outside modest budget (101..500)`)
    const ys = g.positions.filter((_, i) => i % 3 === 1)
    assert.ok(Math.min(...ys) >= -1e-6 && Math.min(...ys) <= 1e-6, `${name} must rest on y = 0`)
    for (let t = 0; t < g.indices.length; t += 3) {
      const [a, b, c] = [g.indices[t], g.indices[t + 1], g.indices[t + 2]].map((i) => [0, 1, 2].map((k) => g.positions[i * 3 + k]))
      const u = b.map((v, k) => v - a[k])
      const w = c.map((v, k) => v - a[k])
      const face = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      const n = [0, 1, 2].map((k) => g.normals[g.indices[t] * 3 + k])
      assert.ok(face[0] * n[0] + face[1] * n[1] + face[2] * n[2] > 0, `${name} triangle ${t / 3} winding inverted`)
    }
    for (const [mat, s] of Object.entries(spec.surfaces) as [MaterialId, Surface][]) {
      assert.ok(hsvSaturation(s.baseColor) < 0.65, `${name}.${mat} saturation >= 65%`)
      if (mat !== 'glass') assert.ok(s.roughness >= 0.45, `${name}.${mat} roughness ${s.roughness} < 0.45`)
    }
    const once = () => io.writeBinary(buildDocument(name, pieces, spec.surfaces))
    assert.deepEqual(await once(), await once())
    const glb = new URL(`../public/props/${name}.glb`, import.meta.url)
    assert.ok(existsSync(glb), `missing built vehicle asset ${name}.glb`)
    assert.ok(statSync(glb).size < 64 * 1024, `${name}.glb exceeds 64 KB budget`)
  }
})
