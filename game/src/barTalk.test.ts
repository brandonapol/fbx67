import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prologueThreads, prologueTown } from '../../text-game/src/ambient/prologueTown.ts'
import { prologueThings } from '../../text-game/src/ambient/prologueThings.ts'
import type { Pan } from './barTalk.ts'
import { HAND, HUSH, airmanHears, barCover, barOffer, cardPlayers, eavesdrop, guitar, hand, overheard, pan, roomLevel, sitAndOrder, speakerAt, wadePlays, watchCards } from './barTalk.ts'
import type { Visit } from './talk.ts'
import { queue, showing, step, visit } from './talk.ts'
import type { Game } from './prologue.ts'
import { focus, interact, onStool, playerMotion, press, start, still, tick } from './prologue.ts'
import type { SongKey } from './jukebox.ts'
import { JUKEBOX_SPOT, reaction, swayOf } from './jukebox.ts'
import { coverGain } from './mixer.ts'
import { cueOf } from './soundscape.ts'
import { talk, walk } from './drive.ts'
import { BOOTH, CARD_TABLE, GUITAR, ORDER_STOOL, POOL_TABLE } from './silverPan.ts'
import type { Vec } from './world.ts'
import { angleTo, vec } from './world.ts'

const atBar = pan(visit(press(start(), 'close')))
const to = (p: Pan, points: readonly (readonly [number, number])[]): Pan => ({ ...p, visit: { ...p.visit, game: walk(p.visit.game, points) } })
const later = (p: Pan, seconds: number): Pan => ({ ...p, visit: { ...p.visit, clock: p.visit.clock + seconds } })
const texts = (p: Pan) => p.visit.talk.log.map((l) => l.text)
const storyLines = new Set(
  [...prologueTown, ...prologueThings].flatMap((a) => Object.values(a.lines).flatMap((bits) => bits!.flatMap((b) => [...b.lines, ...(b.reply?.lines ?? [])].map((l) => l.text)))),
)

test('sitting at the bar puts Owen on the stool and Hank says his piece, with no plot effect', () => {
  const near = to(atBar, [[-0.5, -1.8]])
  const sat = sitAndOrder(near)
  assert.equal(sat.seated, true)
  assert.deepEqual(sat.visit.game.pos, ORDER_STOOL)
  assert.deepEqual(sat.visit.talk.log.map((l) => l.who).slice(0, 2), ['hank', 'hank'])
  assert.ok(texts(sat).every((t) => storyLines.has(t)), 'every line from the story layer')
  assert.equal(sat.visit.talk.offer?.with, 'hank', 'his talk leaves a reply on offer')
  assert.deepEqual(sat.visit.game.story, atBar.visit.game.story)
  assert.deepEqual(sat.visit.game.path, [])
  assert.equal(sitAndOrder(atBar), atBar, 'from the door, nothing')
})

test('the card hands play out on their own clock, the same every time', () => {
  assert.deepEqual(hand(0, 1), { n: 0, phase: 'deal', winner: 1 })
  assert.equal(hand(10, 1).phase, 'play')
  assert.equal(hand(30, 1).phase, 'show')
  assert.equal(hand(34, 1).phase, 'rake')
  assert.equal(hand(HAND + 1, 1).n, 1)
  assert.notEqual(hand(0, 1).winner, hand(HAND, 1).winner, 'the pot changes hands')
  assert.deepEqual(hand(123.4, 5), hand(123.4, 5))
})

test('watching the card game: the players talk over their cards in turn, in their own lines', () => {
  const near = to(atBar, [[-3.2, 3.0]])
  const players = cardPlayers(near.visit.game.story, near.visit.seed)
  assert.ok(players.length >= 2)
  const once = watchCards(near)
  const twice = watchCards(later(once, 8))
  const who = twice.visit.talk.log.map((l) => l.with)
  assert.ok(new Set(who).size >= 2, `two players spoke: ${who}`)
  assert.ok(who.every((w) => players.includes(w)))
  assert.ok(texts(twice).every((t) => storyLines.has(t)))
  assert.deepEqual(twice.visit.game.story, atBar.visit.game.story)
  assert.equal(watchCards(atBar), atBar, 'from the door, nothing')
  assert.ok(Math.hypot(near.visit.game.pos.x - CARD_TABLE.x, near.visit.game.pos.z - CARD_TABLE.z) < 2.2)
})

test("eavesdropping: a table's thread fades in as Owen comes close, line by line from the story", () => {
  const s = atBar.visit.game.story
  assert.deepEqual(overheard(s, vec(0, 3), 0), [], 'from the door, nothing carries')
  const booth = overheard(s, vec(BOOTH.x - 1.2, BOOTH.z), 0)
  assert.equal(booth.length, 1)
  assert.equal(booth[0].thread, 'gravelCash')
  assert.equal(booth[0].alpha, 1)
  const half = overheard(s, vec(BOOTH.x - 2.7, BOOTH.z), 0)[0]
  assert.ok(half.alpha > 0 && half.alpha < 1, `faint at a distance: ${half.alpha}`)
  const lines = prologueThreads.find((t) => t.id === 'gravelCash')!.lines
  const heard = new Set(Array.from({ length: 60 }, (_, i) => overheard(s, vec(BOOTH.x - 1.2, BOOTH.z), i)[0].text))
  assert.ok(heard.size > 2, 'the talk moves on')
  for (const t of heard) assert.ok(lines.some((l) => l.text === t))
  assert.equal(overheard(s, vec(POOL_TABLE.x + 1.6, POOL_TABLE.z), 0)[0].thread, 'shortCount', 'the airmen at the pool table')
})

test("Wade plays after the talk and the room quiets; the door says goodnight onto Second Avenue", () => {
  const before = atBar.visit.game
  assert.equal(guitar(before.story), false)
  assert.equal(roomLevel(before.story), 1)
  const after = talk(before, 'texas')
  assert.equal(guitar(after.story), true)
  assert.equal(roomLevel(after.story), HUSH)
  const out = interact(walk(after, [[0, 4.2]]))
  assert.equal(out.space, 'downtown', 'out the door onto the street, not a cut')
  assert.equal(out.panel, undefined)
})

test('new lines in play: a card-game line over the cards, and a record aside for each record the story now has', () => {
  const near = to(atBar, [[-3.2, 3.0]])
  const cardBarks = ['reporter', 'foreman'].flatMap((id) => prologueTown.find((a) => a.id === id)!.lines.bark!.filter((b) => b.id.startsWith('card')))
  assert.ok(cardBarks.length >= 4, 'the deal, a bet, a show, the rake')
  const cardText = new Set(cardBarks.flatMap((b) => b.lines.map((l) => l.text)))
  const watched = watchCards(near)
  assert.ok(cardText.has(texts(watched)[0]), `the first thing overheard is a card line: ${texts(watched)[0]}`)
  assert.deepEqual(watched.visit.game.story, atBar.visit.game.story, 'no plot effect')

  const juke = prologueThings.find((a) => a.id === 'jukebox')!
  for (const id of ['fiddle', 'ballad', 'rockabilly']) {
    const bit = juke.lines.use!.find((b) => b.id === id)
    assert.ok(bit, `${id} has an aside`)
    const t = queue(atBar.visit.talk, juke, bit.lines, atBar.visit.clock)
    assert.equal(t.log.at(-1)!.text, bit.lines[0].text)
    assert.equal(t.log.at(-1)!.with, 'jukebox')
  }
  const guitarBarks = ['hank', 'airmanJukebox', 'pilotGray'].filter((id) => prologueTown.find((a) => a.id === id)!.lines.bark!.some((b) => b.id.startsWith('guitar') || b.id === 'quiet'))
  assert.equal(guitarBarks.length, 3, 'the room reacts to the guitar')
})

// The live game (main.ts): Owen walks up, looks at a thing, and presses interact on what barOffer puts in front of him.
const DT = 1 / 60
const bar = press(start(), 'close')
const facing = (g: Game, points: readonly (readonly [number, number])[], at: Vec): Visit => {
  const near = walk(g, points)
  return visit({ ...near, view: angleTo(near.pos, at), facing: angleTo(near.pos, at) })
}
const quiet = (v: Visit): Visit => ({ ...v, clock: (v.talk.log.at(-1)?.until ?? v.clock) + 0.1 })
const use = (v: Visit): Visit => barOffer(v)!.act(v)
const untouched = (v: Visit, g: Game = bar): void => {
  assert.deepEqual(v.game.story, g.story, 'the story state is unchanged')
  assert.deepEqual(v.game.path, g.path, 'no note sent')
}

test('live: at the free stool Owen orders, sits, hears Hank, and gets up by walking off', () => {
  const at = facing(bar, [[-0.5, -1.7]], ORDER_STOOL)
  assert.equal(barOffer(at)?.id, 'stool')
  const sat = use(at)
  assert.equal(sat.talk.log[0]!.who, 'hank')
  assert.equal(showing(sat.talk, sat.clock).length, 1, 'on screen at once')
  assert.ok(speakerAt(sat, 'hank'), 'over Hank')
  untouched(sat)
  assert.equal(playerMotion(sat.game).activity, 'sit')
  assert.equal(barOffer(sat), undefined, 'not while Hank is still talking')
  assert.equal(barOffer(quiet(sat))?.id, 'stool', 'another, once he is done')
  const toHank = angleTo(ORDER_STOOL, vec(-1.5, -2.6))
  const looking = { ...quiet(sat), game: { ...sat.game, view: toHank } }
  assert.equal(barOffer(looking), undefined)
  assert.equal(focus(looking.game)?.id, 'hank', 'the round can still be bought from the stool')
  const up = Array.from({ length: 30 }).reduce<Visit>((v) => step(v, { ...still, dir: vec(0, 1) }, DT), sat)
  assert.equal(onStool(up.game), false)
  assert.equal(playerMotion(up.game).activity, 'stand')
})

test('live: buying the round and talking to Wade are still theirs, not taken by the stool or the guitar', () => {
  const hank = facing(bar, [[-1.5, -2.2]], vec(-1.5, -3.3))
  assert.equal(barOffer(hank), undefined)
  assert.equal(focus(hank.game)?.id, 'hank')
  const wade = facing(bar, [[1.6, 3.2]], vec(2.6, 2.3))
  assert.equal(barOffer(wade), undefined)
  assert.equal(focus(wade.game)?.id, 'wade')
})

test('live: at the card table the players speak over their cards, each from their own chair', () => {
  const at = facing(bar, [[-3.2, 3.0]], CARD_TABLE)
  assert.equal(barOffer(at)?.id, 'cards')
  const once = use(at)
  const twice = use(quiet(once))
  const who = twice.talk.log.map((l) => l.who)
  assert.ok(new Set(who).size >= 2, `${who}`)
  who.forEach((w) => assert.ok(speakerAt(twice, w), w))
  untouched(twice)
})

test('live: the booth and the pool table are overheard on the game clock, over whoever is speaking', () => {
  const tables = [
    ['gravelCash', walk(bar, [[3.4, 3.8]])],
    ['shortCount', walk(bar, [[-2.2, 0.4]])],
  ] as const
  tables.forEach(([thread, g]) => {
    const v = visit(g)
    const heard = eavesdrop(v)
    assert.equal(heard?.thread, thread)
    assert.ok(speakerAt(v, heard!.who), heard!.who)
    const later = Array.from({ length: 600 }).reduce<Game>((x) => tick(x, still, DT), g)
    assert.notEqual(eavesdrop(visit(later))?.text, heard!.text, 'the talk moves on')
    untouched(visit(later))
  })
  const booth = visit(tables[0][1])
  assert.equal(eavesdrop({ ...booth, game: { ...booth.game, panel: { kind: 'story', title: '', text: '', buttons: [] } } }), undefined, 'not over a panel')
  assert.equal(eavesdrop({ ...booth, game: { ...booth.game, cutscene: start().cutscene } }), undefined, 'not over a cutscene')
  assert.equal(eavesdrop({ ...booth, game: { ...booth.game, space: 'pan' } }), undefined, 'only in this bar')
  assert.equal(eavesdrop(visit(bar)), undefined, 'not from the door')
})

test("live: after the talk Wade plays, the jukebox is off, the room hushes, and at his corner the room remarks on it", () => {
  assert.equal(wadePlays(bar), false)
  assert.equal(cueOf(bar).song, undefined)
  assert.equal(barCover(bar), 0)
  const after = talk(bar, 'munitions')
  assert.equal(cueOf(after).song, after.t)
  assert.equal(cueOf(after).jukeboxOff, true)
  assert.ok(Math.abs(coverGain(barCover(after)) - HUSH) < 1e-9)
  const at = facing(after, [[1.6, 3.2], [3.4, 3.4]], GUITAR)
  assert.equal(barOffer(at)?.id, 'guitar')
  const heard = [1, 2, 3].reduce<Visit>((v) => quiet(use(v)), at)
  assert.deepEqual(heard.talk.log.map((l) => l.who), ['airmanJukebox', 'hank', 'pilotGray'])
  assert.ok(heard.talk.log.every((l) => storyLines.has(l.text)))
  untouched(heard, after)
  assert.equal(barOffer(facing(bar, [[1.6, 3.2], [3.4, 3.4]], GUITAR))?.id, undefined, 'not before he plays')
})

const putOn = (g: Game, key: SongKey): Readonly<{ reading: Game; back: Game }> => {
  const at = facing(g, [[0, 1.5], [0, -2.0], [4.6, -2.2], [4.6, -1.4]], JUKEBOX_SPOT).game
  const reading = press(interact(at), `song:${key}`)
  return { reading, back: press(reading, 'close') }
}

test('live: the airman groans at the polka and says so as Owen steps back; to the rest he dances', () => {
  const polka = putOn(bar, 'C3')
  const heard = airmanHears(polka.reading, visit(polka.back))
  assert.deepEqual(heard.talk.log.map((l) => [l.who, l.text]), [['airmanJukebox', "Who keeps playing the polka? That's my dime next."]])
  assert.ok(speakerAt(heard, 'airmanJukebox'))
  untouched(heard)
  assert.deepEqual(airmanHears(polka.back, heard), heard, 'once, not every frame')
  const fiddle = putOn(bar, 'A1')
  assert.deepEqual(airmanHears(fiddle.reading, visit(fiddle.back)).talk.log, [])
  const at = (g: Game, s: number): Game => ({ ...g, t: g.record!.from + s })
  assert.equal(reaction(fiddle.back), 'dance')
  assert.ok(swayOf(at(fiddle.back, 0.25), 'airmanJukebox').lift > 0)
  assert.ok(swayOf(at(polka.back, 1), 'airmanJukebox').head < 0, 'head back')
  const none = { lift: 0, yaw: 0, head: 0 }
  assert.deepEqual(swayOf(at(fiddle.back, 0.25), 'miner'), none, 'nobody else')
  assert.deepEqual(swayOf(at(fiddle.back, 60), 'airmanJukebox'), none, 'the dancing stops')
})

test('live: a record put on over Wade stops him, and the talk runs out a record put on before it', () => {
  const over = putOn(talk(bar, 'texas'), 'B7').back
  assert.equal(wadePlays(over), false)
  assert.deepEqual([cueOf(over).record, cueOf(over).song, cueOf(over).jukeboxOff], ['steel', undefined, undefined])
  const early = putOn(bar, 'B7').back
  assert.equal(cueOf(early).record, 'steel')
  const after = interact(facing(early, [[4.6, -2.2], [0, -2.0], [0, 1.5], [1.6, 3.2]], vec(2.6, 2.3)).game)
  assert.equal(after.story.scene, 'p_talk_texas')
  assert.equal(wadePlays(after), true)
})
