import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import { createSling } from './slingView.ts'

// Stub draw: creates a child entity without needing a WebGL graphics device.
const draw = (parent: pc.Entity, type: 'box', _hex: string, pos: readonly [number, number, number], size: readonly [number, number, number]): pc.Entity => {
  const e = new pc.Entity(type)
  e.setLocalPosition(pos[0], pos[1], pos[2])
  e.setLocalScale(size[0], size[1], size[2])
  parent.addChild(e)
  return e
}

const sceneRoot = (): pc.Entity => {
  const root = new pc.Entity('root')
  // PlayCanvas marks Application.root enabled in the hierarchy; mirror that without a WebGL context.
  ;(root as unknown as { _enabledInHierarchy: boolean })._enabledInHierarchy = true
  return root
}

const riggedPlayer = (root: pc.Entity): pc.Entity => {
  const player = new pc.Entity('wade')
  for (const name of ['RightArm', 'RightForeArm', 'RightHand', 'neck']) {
    const b = new pc.Entity(name)
    b.setLocalPosition(0, 1, 0)
    player.addChild(b)
  }
  root.addChild(player)
  return player
}

test('the sling starts hidden and stays hidden when there is no cast player', () => {
  const root = sceneRoot()
  const sling = createSling(root, draw)
  const holder = root.findByName('sling') as pc.Entity
  assert.ok(holder, 'sling holder is attached to root')
  assert.equal(holder.enabled, false, 'hidden before the first sync so origin boxes never show for a non-cast POV')

  const player = riggedPlayer(root)
  sling.sync(player, { limbs: [], splint: true, sling: true })
  assert.equal(holder.enabled, true, 'shown when Wade is enabled and hurt')

  sling.sync(undefined, undefined)
  assert.equal(holder.enabled, false, 'hidden again when switching to a non-cast POV')
})
