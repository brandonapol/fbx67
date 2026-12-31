import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { PocketMap } from './frontEndMap.ts'
import type { Chart } from './pocketMapCharts.ts'
import { baseChart, townChart } from './pocketMapCharts.ts'
import { layoutMapLabels, rectsOverlap, wrapLabel } from './frontEndMapView.ts'

const allKnownMap = (c: Chart): PocketMap => ({
  title: c.title,
  spots: c.spots.map((s) => ({ id: s.id, name: s.name, rect: s.rect, known: true, here: false, next: false })),
  margin: [],
  streets: c.ways.map((w) => ({ name: w.name, rect: w.road })),
  play: c.play,
  ...(c.water === undefined ? {} : { water: c.water }),
})

const assertNoOverlaps = (chart: Chart): void => {
  const m = allKnownMap(chart)
  const layout = layoutMapLabels(m)
  const all = [...(layout.river ? [layout.river] : []), ...layout.streets, ...layout.spots]
  assert.equal(layout.streets.length, m.streets.length)
  assert.equal(layout.spots.length, m.spots.length)
  for (const l of all) {
    assert.ok(
      l.box[0] >= m.play[0] && l.box[1] <= m.play[1] && l.box[2] >= m.play[2] && l.box[3] <= m.play[3],
      `${chart.title}: label ${l.id} escapes play bounds: ${JSON.stringify(l.box)} vs ${JSON.stringify(m.play)}`,
    )
  }
  layout.streets.forEach((l, i) => {
    const r = m.streets[i]!.rect
    assert.ok(
      l.rotate ? l.box[2] >= r[2] - 1 && l.box[3] <= r[3] + 1 : l.box[0] >= r[0] - 1 && l.box[1] <= r[1] + 1,
      `${chart.title}: street label ${l.id} escapes its road: ${JSON.stringify(l.box)} vs ${JSON.stringify(r)}`,
    )
  })
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!
      const b = all[j]!
      assert.equal(
        rectsOverlap(a.box, b.box, 0),
        false,
        `${chart.title}: labels ${a.id} (${JSON.stringify(a.box)}) and ${b.id} (${JSON.stringify(b.box)}) overlap`,
      )
    }
  }
}

test('downtown pocket map has zero overlapping street, river, or building labels when all spots are known', () => {
  assertNoOverlaps(townChart)
})

test('Eielson pocket map has zero overlapping street or building labels when all spots are known', () => {
  assertNoOverlaps(baseChart)
})

test('Lacey Street label sits outside Second Avenue and nearby Second Ave bar labels never collide', () => {
  const m = allKnownMap(townChart)
  const layout = layoutMapLabels(m)
  const lacey = layout.streets.find((s) => s.id === 'street:Lacey Street')!
  const second = m.streets.find((s) => s.name === 'Second Avenue')!
  assert.equal(rectsOverlap(lacey.box, second.rect, 0), false, 'Lacey Street label should not cross Second Avenue')

  const pan = layout.spots.find((s) => s.id === 'silverPan')!
  const sluice = layout.spots.find((s) => s.id === 'sluiceBox')!
  const nordale = layout.spots.find((s) => s.id === 'nordale')!
  const coop = layout.spots.find((s) => s.id === 'coop')!
  assert.equal(rectsOverlap(pan.box, sluice.box, 0), false)
  assert.equal(rectsOverlap(nordale.box, coop.box, 0), false)
})

test('wrapLabel breaks long building names into compact lines without splitting words', () => {
  assert.deepEqual(wrapLabel('The Silver Pan', 11), ['The Silver', 'Pan'])
  assert.deepEqual(wrapLabel("Owen's boarding house", 11), ["Owen's", 'boarding', 'house'])
  assert.deepEqual(wrapLabel('Co-op Drug', 11), ['Co-op Drug'])
})
