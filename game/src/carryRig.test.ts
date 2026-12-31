import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Node } from '@gltf-transform/core'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import * as pc from 'playcanvas'
import { modelUrl } from './cast.ts'
import { LEDGER, createCarry } from './carryRig.ts'
import { headless } from './headless.ts'
import { inFrame } from './slingRig.ts'

// The wet ledger in Wade's hands (#550), on his own rig: no canvas, only the bones.

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const model = await io.read(fileURLToPath(new URL(`../public${modelUrl('/', 'wade')}`, import.meta.url)))

const nodeOf = (n: Node): pc.Entity => {
  const e = new pc.Entity(n.getName())
  e.setLocalPosition(...n.getTranslation())
  e.setLocalRotation(...n.getRotation())
  e.setLocalScale(...n.getScale())
  n.listChildren().forEach((c) => e.addChild(nodeOf(c)))
  return e
}

const { app } = headless()
after(() => app.destroy())

const setUp = () => {
  const rig = new pc.Entity('wade')
  app.root.addChild(rig)
  model.getRoot().listScenes()[0]!.listChildren().forEach((n) => rig.addChild(nodeOf(n)))
  const atRest = inFrame(rig, 'LeftHand')
  const carry = createCarry(rig, (parent, _type, _hex, pos, size) => {
    const e = new pc.Entity('box')
    e.setLocalPosition(...pos)
    e.setLocalScale(...size)
    parent.addChild(e)
    return e
  })
  return { rig, carry, atRest, book: rig.findByName('ledger') as pc.Entity }
}

test('empty-handed there is no ledger and his arms are the clip\u2019s; carrying, it shows', () => {
  const { rig, carry, atRest, book } = setUp()
  assert.equal(book.enabled, false)
  carry.hold()
  assert.ok(inFrame(rig, 'LeftHand').distance(atRest) < 1e-4)
  carry.set(true)
  assert.equal(book.enabled, true)
  carry.set(false)
  assert.equal(book.enabled, false)
})

test('the ledger lies in both his hands, up at his chest where the camera sees it', () => {
  const { rig, carry, book } = setUp()
  carry.set(true)
  carry.hold()
  const [left, right] = [inFrame(rig, 'LeftHand'), inFrame(rig, 'RightHand')]
  const board = rig.getWorldTransform().clone().invert().transformPoint((book.children[0] as pc.Entity).getPosition())
  ;[left, right].forEach((h) => {
    assert.ok(Math.abs(h.x - board.x) < LEDGER.w / 2 + 0.03, `under it: ${h}`)
    assert.ok(Math.abs(h.y - board.y) < 0.08 && Math.abs(h.z - board.z) < LEDGER.d / 2, `at it: ${h} ${board}`)
  })
  assert.ok(board.z - LEDGER.d / 2 > 0.08, `ahead of his shirt: ${board}`)
  assert.ok(board.y > 1.2 && board.y < 1.5, `at the chest: ${board.y}`)
})
