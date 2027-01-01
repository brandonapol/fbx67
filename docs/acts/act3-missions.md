# Act 3 mission specs

How Act 3's five playable missions play in the engine build, the survival rules the night and the search share, and
the one note each mission sends the story ([`story-api.md`](../story-api.md), Rules 1 to 4). Issue #97. The scene text
is in [`text-game/src/scenes/act3.ts`](../../text-game/src/scenes/act3.ts); all five menus are in
[`missions.ts`](../../text-game/src/missions.ts). Where this file and
[`design.md`](../../design.md) disagree, the design wins.

**Status: Proposed.** Every section below is a proposal; the owner approves the specs in review. Section 1's menu,
`lucysDig`, section 2's, `theLongNight`, sections 3 and 4's, `theSkiSearch` and `theWreck`, and section 5's,
`theRashPlan`, are in `missions.ts`, and Act 3 plays through them as panels over `story` in its own smoke run
(`make test/game/smoke/act3`, `game/smoke/act3.test.ts`). Lucy's dig (section 1), the long night (section 2) and
the ski search (section 3) are played in the engine, and the crash and the night play in the `wreck` space (section 2),
as do Wade's fall and the splint (section 4). Of the rash plans (section 5), the safe and staying out of it are played
in the engine; the cabin and gunpoint, and the choice at the engine (section 4), are still their menus.

**Ground rules for all five.** The ones in [`act1-missions.md`](act1-missions.md) and
[`act2-missions.md`](act2-missions.md) hold, plus:

- **Two players.** Lucy plays the dig and the night (`pov(state)` is `'lucy'` from `a3_camp` through
  `a3_survive_jake`); Wade plays from the search on. Lucy is the one who knows what she is doing. The player sees it in
  what she reaches for and how fast, never in a line that says so.
- **The arm.** From the fall in `a3_arm`, `oneHanded(state)` is true and the upper arm is in a sling (#88). From then
  on nothing in Act 3 asks Wade to climb, drive a stick shift or shoot a rifle: those verbs don't exist for him. Where
  the story has him try anyway (the rash plans), the attempt is staged, not played, and it reads as hopeless. Skiing,
  looking at an engine, and lock or fine work are unchanged.
- **Failure is a retry.** Freezing, the light running out, or busted: a fade, then the last checkpoint. Nobody dies in
  a way the story hears about (see [Survival](#survival)).
- **The oil rule.** Owen's cache is field notebooks, claim maps and tapes about land along a future road north. Nothing
  in Act 3 says oil money or anything bigger; that waits for Prudhoe in Act 4.

## Survival

**Status: Proposed.**

The rules for Lucy's dig, the long night and Wade's ski search. As few numbers as possible: two things to watch, and
both are things in the world, not bars on the screen.

The rules exist as pure code in `game/src/survival.ts` (the sky's light from the clock, the four warmth steps, the fire,
the meal, hands and feet) with unit tests, and the arm's rules in `game/src/oneHand.ts` (every engine interaction
declares whether it works one-handed; climbing, driving a stick shift and shooting a rifle are ruled out). The long
night's play over them is `game/src/survivalPlay.ts` (section 2): where Lucy is, the tasks and how long they take, the
order's gate, sweat that makes her wet, the fire, the checkpoints, and what the cold looks like (breath, white fingers,
a slower walk, frost at the edge of the screen; reduced motion stills the breath and the shiver, high contrast trades
the frost haze for words). The game loop plays it (`prologue.ts`, the `night` field), and `game/src/coldView.ts` draws
the tells over the dig, the night and the ski search. The numbers in `survival.ts` and `survivalPlay.ts`
other than the clock rate are their own tuning. Hands held to a burning fire warm back: the bare-handed count starts
again there, which is how *fire first* keeps Lucy's fingers and *Jake first* does not.

- **Light.** The sky is the clock. In a survival mission the game clock runs at about twenty times real time, so the
  dig's three hours of grey light are about nine minutes of play, and the engine lights each moment from the date and
  hour as it does everywhere else (`timeOf`, after fact-check 54: sun up about 09:40 to 13:50 on 12 December, civil
  twilight until about 15:10). That is the only rate in this section. The night itself is not played hour by hour: it
  plays as a few tasks, then a fade to first light.
- **Warmth.** One hidden value with four named steps: *warm*, *chilled*, *cold*, *freezing*. The player reads it from
  Lucy's or Wade's breath, posture and hands, and from the sound of the wind, not from a meter. It falls in the open, in
  the wind, standing still, with mitts off, and fastest when wet (sweat counts). It rises by a fire and after food.
- **Fire.** A thing in the world with a reach and a fuel load. Inside its reach warmth climbs; outside it, warmth falls.
  It burns down unless fed: spruce boughs and deadfall cut with the kit's axe. Lighting it takes bare hands, which costs
  warmth. Fire is the only way back to *warm* at night.
- **Calories.** Not a number. Eating from the survival kit (fact-check 55: the law requires a week's food, an axe, a
  first-aid kit and, in winter, a sleeping bag) stops warmth from falling for a while. A cold body that hasn't eaten
  falls a step faster. That is the whole rule.
- **Frostbite.** What *freezing* does to whatever is exposed. Bare hands go white and fumble: the axe, matches, a knot,
  the dig all take longer. Numb feet slow walking and skiing. It is a slowdown, never a fail, and it clears at the next
  checkpoint. It reaches the story only where a deliberate prompt already put it there: the night's order (section 2).
- **Fail and retry.** Staying at *freezing* too long whites out the screen: a fade, then the last checkpoint, with what
  Lucy or Wade carried then. The light running out in the dig is the same. The story never hears about either (Rule 4).
  No one dies of cold in a way that reaches the story; the cost the story keeps is what the player chose, not how well
  they managed a fire.

## 1. Lucy's dig

**Status: Proposed.**

From Jake's landing at `a3_camp` until Lucy has the bundle inside her parka and the plane takes off: `a3_found`'s
`home`, which lands on `a3_crash`.
12 December, thirty-eight below, Owen's survey camp. Playing Lucy.

- **Objective.** Find what Owen hid before the light goes. The `goal` line says only that. There is no marker.
- **The camp.** Torn apart: the tent slashed, crates emptied, the stove kicked over. Somebody searched it and didn't
  find what Lucy came for. The three places from the prologue are there to be dug: the floorboards behind the cook-tent
  stove, the old meat cache up on stilts, and the survey marker. The meat cache is reached by its own pole ladder.
- **The memory test.** The player hid the notes as Owen in the prologue (`owenCache`). A player who remembers digs in
  the right place at once. A player who doesn't can *Read* Owen's second letter: the line is buried halfway down a page
  about the weather, and reading it means mitts off.
- **Verbs.** *Read*: the second letter, mitts off. *Dig*: frozen ground with the camp's shovel or the axe, slow, or
  pry up boards. *Climb*: the meat cache's ladder (Lucy). *Look*: what the searchers turned over.
- **The wrong spot.** Digging in the wrong place costs time and fingers: light the player doesn't get back, and bare
  hands that go white (see [Survival](#survival)). After a wrong dig the letter is the honest way out; the text build's
  `a3_wrong_spot` is that beat, twenty minutes of light for the line.
- **Fail and retry.** The light running out, or *freezing* too long: a fade, then the last checkpoint. Jake keeps the
  engine warm and never leaves without her.
- **Checkpoints.** Stepping off the plane; the first spot dug, whichever it was.
- **The note.**

  > Lucy's dig. First dig: stove / cache / marker

  Each label is the place Lucy dug first, `stove`, `cache` or `marker`, applying that choice at `a3_camp`. The story
  compares it with `owenCache`: the right spot goes on to `a3_found`, a wrong one through `a3_wrong_spot` and its
  single `dig`. Further wrong digs in the engine cost light, not story. The menu is `lucysDig`; every note lands on
  `a3_crash` with the `tapes` evidence, and `owenCache` cleared.
- **What shades heat or trust.** Nothing.
- **New state.** None. Lucy's fingers stay inside the mission.
- **In the engine.** Built (#139): `game/src/owensCamp.ts`, the space `owensCamp` that `a3_camp`, `a3_wrong_spot` and
  `a3_found` route to. It is the prologue's camp (`camp.ts`, drawn by `campView.ts`) with the winter as data: a season
  palette (snow, creek ice, no fireweed or mosquitoes) and props for the slashed tent, the emptied crates, the kicked
  stove and Jake's plane on the ice. The first spot dug (held, mitts off) is sent as `a3_camp`'s note, so the story picks
  `a3_found` or `a3_wrong_spot`; the wrong spot's own text comes up with the letter's line, and costs twenty minutes and
  white hands. After that only the spot `cacheIsAt` names (in `logic.ts`, over `owenCache`) sends the scene's `dig`;
  other spots cost light. Holding interact with nothing in front reads the letter. Jake's panel is `a3_found`'s, and
  `home` leaves for the crash. The light and the cold are `survival.ts`'s with the two checkpoints above. The
  sky, the sun and the haze darken as the daylight is spent (`lightSpent`, drawn by `dusk` in `lighting.ts`): the only
  sign of the time left, and it goes back with a retry to its checkpoint's light. Its headless
  test is `owensCampPlay.test.ts`, its steady player `digBot.ts`.

## 2. The crash and the long night

**Status: Proposed.**

From the engine's cough in `a3_crash` until first light, when the night ends and the search sets out (`a3_search`). A
hillside of black spruce forty minutes out from the camp. Playing Lucy.

- **The crash.** A cutscene: the cough, Jake on the primer, "Fuel's icing," the engine quits and he puts the plane into
  the spruce. Nothing in it is played. Built (`game/src/engineOut.ts`, issue #186): from the engine's first cough, Lucy
  in the right seat, the plane loses height after each cough and goes down into the stand with a wing dropping; the
  impact, black, and Lucy comes to at the cabin door over Jake, where the order prompt opens as the story's own menu.
  The coughs and the impact are the crash's sound beats (`soundscape.ts`, `cues`). Interact skips it. A path start at
  `a3_crash` plays it; the story hears nothing of it.
- **The space.** `wreck` (`levels.ts`, from `engineOut.ts`): the hillside of black spruce, the fuselage on its side
  with its wing torn off across the slope, the fire ring in its lee, and the open slope below. It routes every scene at
  the crash site there: Lucy's (`a3_crash`, `a3_survive_*`) and Wade's morning after (section 4). During the night Lucy
  stands at the night's place (the cabin door, a meter from the fire, the edge of the spruce, out on the slope) and
  walks between them as its walks run; the fire's glow, its flickering light and its embers (`game/src/fireGlow.ts`,
  still under reduced motion) show while it burns, and the X once it is stamped.
- **Way in.** When Lucy comes to, Jake is pinned and bleeding, the cabin is on its side, and the light is going. The
  prompt is *Build a fire first* or *Get Jake free first* (`fire`, `jake`). It is a deliberate two-way prompt with no
  timer (Rule 3): neither choice can kill Jake, and neither is read off where the player walks.
- **Objective.** Get through the night, and get seen.
- **Verbs.** *Cut*: boughs and deadfall with the kit's axe. *Light*: the fire, bare hands. *Work free*: the bent seat
  frame off Jake's leg. *Tie off*: the bleeding with her scarf. *Carry*: boughs under Jake, the sleeping bag over him.
  *Feed*: the fire. *Eat*: from the kit. The order the player chose decides which comes first; both happen.
- **The order.** *Fire first*: Lucy gets the fire going in the lee of the fuselage, then warms her hands and works the
  frame off Jake's leg; Jake has waited in the cold, lips blue. *Jake first*: Lucy works the frame and ties off the
  bleeding with bare hands, and by the time the fire is lit she can't feel her fingers, so the fire is slow to start.
- **The signal.** Once the fire is going and Jake is under the bag, the second prompt: *Smoke* (oil-soaked rags in a
  cowling panel, kept for first light), *Stamp an X* (a big X on the open slope, out of the fire's reach, at the cost of
  warmth), or *Save it all for the fire* (`smoke`, `stampX`, `saveFire`). Deliberate, no timer.
- **The night.** After the signal, the night plays as tasks: keep the fire fed, keep Jake warm, eat. Then a fade to
  first light.
- **Fail and retry.** *Freezing* too long, or the fire out with Lucy away from it: a fade, then the last checkpoint.
- **Checkpoints.** Lucy coming to in the cabin, before the prompt; the order done, before the signal prompt.
- **The note.**

  > The long night. Order: fire first / Jake first. Signal: smoke / X / saved the fire

  Each pair is a note, `fire.smoke` and so on, applying `fire` or `jake`, then `smoke`, `stampX` or `saveFire`. The
  menu is `theLongNight`; all six notes land on `a3_search`, each on its own state, since both choices carry (below).
- **What shades heat or trust.** Nothing about how it is played.
- **New state.** `design.md` adopts the survival-night order and signal as state: Jake's frostbite carries into Act 4,
  and the signal changes how long the search takes. Built: `nightOrder` (`fire` or `jake`), read by `jakeFrostbitten`
  (fire first leaves Jake frostbitten), and `nightSignal` (`smoke`, `stampX` or `saveFire`), read by `searchHours`
  (3, 5 or 7 hours until the rest of the team reaches the wreck), both covered by the sweep and in `liveness.ts`. The
  menu adds none: how well the night is played (warmth, the fire, frostbite on Lucy's hands) stays inside the mission.
- **Wiring (built).** `survivalPlay.ts` is the whole mission as pure functions, and the game loop plays it as a live
  panel over the wreck's hillside (`prologue.ts`):
  1. `Game` carries `night?: Night`.
  2. `press`: the order prompt's `note:fire` or `note:jake` at `a3_crash` sets `night` from `begins` instead of sending
     the note. `night:*` buttons go to `survivalPlay.press`; an `undefined` result clears `night` and reopens the story's
     menu (the first checkpoint is before the prompt), Lucy back where she came to; the crash does not play again.
  3. `tick`: before the open-panel early return, `night` steps with `survivalPlay.step` and the panel comes from
     `panelOf`, the old panel object kept while its title and buttons are unchanged so `main.ts` does not rebuild them
     every frame; `panelText` reads the text live. At `dawned`, `sceneNotes(story, noteOf(night))` go one note at a
     time, as the barfight's `report` does, and the search sets out on its slope.
  4. `smoke/act3Plan.ts`: while `g.night` is set, the next step is `nextPress(g.night)` as that button's key, or a wait
     to the end of the task under way. The run takes every first choice (fire first, smoke). The browser run waits on
     the night through the probe's `advance`, since under a panel the page draws one tick a frame. The steady player
     banks the fire before it signals, so the signal prompt keeps the night's tasks under the three signals.
  5. The view (`coldView.ts`, issue #185) draws `tells(body, wet, access)`: `access.reduced` is `frontEnd.ts`'s
     `reduced`, `access.contrast` the settings panel's high contrast. So far high contrast changes only the cold;
     whether it grows into a game-wide option is the owner's call.
- **Tests.** `game/src/act3Play.test.ts` plays the crash from a path start at `a3_crash` and from `a3_found`'s note,
  then every order with every signal through the wired game, and checks the story lands where `sendMission` and the
  `--choices` path do, with the same notes one per menu; `game/src/engineOut.test.ts` covers the crash's beats, fade,
  sound cues and glide, and where Lucy stands; the parity ratchet sends the six notes
  (`notesRatchet.ts`, the night's sender).

## 3. The ski search

**Status: Proposed.**

From the ground team splitting up at `a3_search` until Wade reaches the wreck, `a3_arm`. 13 December, first light,
near the last known heading. Playing Wade, two-handed.

- **The team.** The Rescue Coordination Center at Elmendorf calls Eielson for a ground team; Wade goes as the munitions
  man, carrying flares and signal charges (fact-check 10). Proposed: a soldier from Fort Wainwright is on the team, and
  the skis are army-surplus with cable bindings (fact-checks 10 and 56). The team splits up to cover ground and Wade is
  on his own.
- **Way in.** The prompt is *The ridge* or *The creek* (`downhill`, `climb`).
- **Objective.** Find Lucy's plane. Once there is smoke, follow it.
- **Verbs.** *Ski*: downhill is a water-skier's balance and Wade is good at it; on the flats kick-and-glide is hopeless
  and he falls every few yards. *Climb*: sidestep or herringbone up the drainage, slow, and sweat that freezes. *Look*:
  scan for smoke, an X, a spotter plane. *Smell*: smoke, once close.
- **The routes.** *The ridge*: a fast, fun downhill, then the flats, where he falls on his face. *The creek*: the
  climb, sweat through his layers, toes numb. Both reach the same slope above the wreck.
- **Follow the smoke.** The wreck always has its fire, so there is always smoke to follow at the end. How early the
  player can find it comes from the night's signal (section 2): a smoke signal stands up over the trees from the start,
  an X is found by a spotter plane circling it, and a saved fire is only a smell, late and close. This is the search
  getting longer or shorter; the magnitudes belong to the implementing ticket.
- **Fail and retry.** *Freezing* too long, or lost in the flats when the light goes: a fade, then the last checkpoint.
  There is no way to miss the wreck for good.
- **Checkpoints.** The team splitting up; the top of the slope above the wreck.
- **The note.**

  > The ski search. Route: ridge / creek

  `ridge` applies `downhill`; `creek` applies `climb`; both follow `follow`. The menu is `theSkiSearch`; both notes
  land on `a3_arm`.
- **What shades heat or trust.** Nothing. The route is color (`design.md`, choices that carry state).
- **New state.** None.
- **Built (#141).** The ski mode is pure code in `game/src/skiing.ts` with tests in `skiing.test.ts`: the slope's
  ground (`heightAt`, the two routes and the drop to the wreck), the rules (downhill under gravity with a snowplow and
  no falls; on the flats a held push shuffles safely, a kick in its window glides, one kick too soon staggers him and a
  second while he staggers falls him; the climb is slow, holds where he stops and soaks him in sweat that the survival
  rules count as wet), and the space's props (`searchSpace`). `game/src/skiView.ts` draws the slope. The headless
  test skis both routes and checks the story lands where `sendMission` and the `--choices` path do.
- **Wired.** The search has its own space, `search` (`levels.ts`, `searchSpace`), its bed is `slope`
  (`soundscape.ts`) and `render.ts` draws its ground with `buildSlope` and its distant horizon with `buildSkyline`
  (`skyline.ts`, `skiView.ts`, two-pass layer order per `docs/art/README.md` "Beyond the play area"). The `a3_search` prompt plays as its menu on the
  slope; picking a route puts Wade on skis where the team split (`Game.ski`, `setOff`), and a link straight to a route
  scene starts him there (`routeOf`). Each frame `skiFrame` moves him by the walk's input against the space's solids,
  `footY` is the slope's height, and the top of the slope sends `ARRIVE_NOTE`; the story then puts him on
  foot in the `wreck` space (section 4). Freezing puts him back where the team split, which the story never hears. The
  Act 3 smoke run skis the ridge (`skiBot.ts`), `act3Play.test.ts` skis both routes through the wired game, and the parity ratchet sends both
  notes. When Lucy stamped an X (`nightSignal === 'stampX'`), `spotterPlane.ts` and `skiView.ts` draw a high-wing bush
  spotter plane banking in a slow circle high above the wreck clearing (holding a steady glide pose under reduced
  motion), and hide it on `smoke` and `saveFire`.
- **The smoke (#189).** `game/src/searchSmoke.ts` places it and `skiView.ts` (`buildPlume`) draws it. The wreck's fire
  always burns: 60 m out (`SMELL`), on the last leg of either route, Wade smells it. He stops once for the route scene's
  own text, which is worded for Lucy's signal, and from there the thread of its smoke shows over the edge ahead, then
  the wreck. Reading it sends nothing; the top of the slope still sends `follow`. If she burned her rags (`nightSignal`
  is `smoke`), the black column stands over the haze from where the team splits. Smoke frames of the thread from both
  routes, in each band, are in the Act 3 smoke run.

## 4. The wreck

**Status: Proposed.**

From the top of the slope at `a3_arm` until Wade decides what to do with what he found, `a3_wreck`. The wreck in its
stand of black spruce, late morning. Playing Wade, one-handed from the fall on.

- **The fall.** Lucy, alive, waves Wade off the slope. The player can't wave back or wait: the only way on is down to the
  fuselage, and the only verb at the cabin door is *Reach*, to haul her up by the arm. The snow under his skis gives way
  and he goes down against the fuselage with his right arm under him. It always happens and it is not a fail: a short
  cutscene, the crack, then the sling. From here `oneHanded(state)` is true (#88).
- **Lucy's turn.** A cutscene: she climbs out on her own, splints the arm with a strip of aluminum off the wing strut,
  works the feeling back into his toes and makes him eat. She was doing fine before he got there.
- **Objective.** None from the story until Wade wanders to the engine to get away from her look. Then: find out why it
  quit.
- **Verbs.** *Look*, one-handed: the fuel cap, the sump bowl, the drain. Each look is a close camera and a notebook line:
  the cap's gasket has been cut; the sump bowl is solid ice; the drain is jammed with a sliver of wood, wired so it looks
  clean, so a preflight drain gave only the little gas above the plug (fact-check 8). All three are required, because
  both endings give the `wreckProof` evidence. Looking is fine work, which the arm doesn't limit. Proposed, after
  fact-check 8: Jake mutters that the plane sat in a heated hangar the night before.
- **The choice.** Once all three are found, the prompt is *Wake Jake and show him* or *Keep it to yourself*
  (`wakeJake`, `keepIt`). Jake drifts by the fire saying he drained those sumps; nothing about how the player looked
  decides it.
- **Fail and retry.** None. The fire is close and Lucy is in charge.
- **Checkpoints.** After the splint, by the fire.
- **The note.**

  > The wreck. Jake: shown / not shown

  `shown` applies `wakeJake` (the `wreckProof` evidence and `sharedWreck`, which `councilmanFlips` reads); `notShown`
  applies `keepIt` (the evidence only). Both follow `yell` on the way. The menu is `theWreck`; both notes land on
  `a3_home`.
- **What shades heat or trust.** Only the choice.
- **New state.** None.
- **Built.** The fall and Lucy's turn (`game/src/brokenArm.ts`, issue #221). A path start at `a3_arm`, or the top of the
  ski slope, puts Wade on foot below the wreck with Lucy at the hatch, and *Reach* is the only verb. The screen is black
  before he lands: the break is a sound, never a picture. `a3_arm`'s menu comes up over him sitting against the
  fuselage; `yell` starts the splint, and `a3_wreck`'s menu follows it. Interact skips either beat. The sling
  (`slingView.ts`) stays on Wade wherever `oneHanded(state)` holds; the rest of the one-handed animations are #220. The
  looks at the engine are #144: until then the choice is `a3_wreck`'s menu.

  ![The reach, the snow giving, the menu after the black, Lucy at the wing, the splint and the sling](img/a3-arm.jpg)

## 5. The rash plans

**Status: Proposed.**

From the decision at `a3_rash` until Lucy steps out of the dark, `a3_confession_<plan>`. Thursday night into Friday, 28
and 29 December. Playing Wade, one-handed. Lucy always intercepts.

- **Way in.** The prompt at `a3_rash` is *Blow the safe*, *Burn his cabin*, *At gunpoint*, or *Stay out of it*
  (`safe`, `burn`, `gunpoint`, `none`). A visit to the café first (`a3_rash_gossip`) is Dottie's read on the heat, not
  part of the note. *Stay out of it* is not a mission: the barracks, Lucy's call from the pay phone
  outside the main gate (`a3_rash_none`).
- **Objective.** The plan's `goal` line: the safe, the cabin, or Tolliver. The player never reaches it.
- **The lead-ins.** Each is short, playable on foot, and visibly doomed before Lucy is there. Where the plan needs a
  verb the arm rules out, Wade tries it in a staged beat the player watches, not a verb the player gets.
  - **The safe.** A night shift: Wade lifts a demolition kit from the munitions bunker and builds the charge on his bunk
    with his teeth and his good hand (fine work; played as a few clumsy steps). Then the walk down Cushman Street at
    eleven with it in a lunchbox, keeping out of headlights. The office is on the ground floor; nothing to climb.
  - **The cabin.** The borrowed truck is a stick shift. The drive out is a staged beat: Wade grinds the gears with his
    one hand, the truck lurches and stalls on the cabin road, and he gets out. The player takes over on foot in the dark
    with the kerosene, one can at a time in the good hand, so the second can is left by the truck.
  - **Gunpoint.** The borrowed rifle is slung. Waiting in the dark outside Tolliver's house for the car from the council
    meeting, Wade tries to bring it up and can't get it to his shoulder: a staged beat. The player keeps out of sight
    of the street until the headlights turn in. There is no aim verb and no fire verb.
- **Lucy's interception.** She has followed him. Nothing the player does can get past her (acceptance criterion):
  - **No verb finishes a plan.** The mission has no *place the charge*, no *pour*, no *aim*, no *fire*. Tolliver's
    office door, the cabin's walls and Tolliver himself are never in reach.
  - **Every route is covered.** The interception fires at a line before the target that every way to it crosses, on the
    lead-in's own timer (the headlights turning in, the cabin coming into sight), and on turning back past the start,
    because she is behind him. Whichever comes first.
  - **No other ending.** Busted (a patrol car's lights on Wade, a neighbor at a window) is a retry from the last
    checkpoint, not an ending. There is no seen ending to accept and no way to quit the plan from inside it: the
    decision was the prompt at `a3_rash`.
  - **The note is sent only at the interception.** Every note on the menu lands on its plan's `a3_confession_*`, so
    the story has no ending where a plan was carried out.
- **Checkpoints.** The start of the lead-in; the staged beat (the charge built, the truck stalled, the rifle that
  won't come up).
- **The note.**

  > The rash plan. Plan: safe / burn / gunpoint; or stayed out

  `safe`, `burn` and `gunpoint` apply that choice (`rashPlan`, +1 heat on `go`); `stayedOut` applies `none` and
  follows `letHerIn`. The menu is `theRashPlan`; every note lands on its plan's `a3_confession_*`. `rashPlan` is read
  by the middle ending's flavor (`burn`).
- **In the engine.** The safe and staying out of it are built (`game/src/rashNight.ts`, played by the scripted
  `rashBot.ts`). The safe runs from the munitions bunker (`igloo`) to Wade's bunk (`barracks`) to Cushman Street
  (`cushman`), where he looks over Tolliver's office from the street before the walk; the walk is the last checkpoint.
  Lucy stops him within 8 m of either office door, 210 seconds into the walk, or 7 m back past its start. Staying out of
  it is his bunk, the CQ runner at his door and the walk out to the car at the gate, whose spot sends `letHerIn`.
  `burn` and `gunpoint` still play as their menus.
- **What shades heat or trust.** Only the plan: +1 heat for any of the three, as today. How well Wade sneaks shades
  nothing.
- **New state.** None.

### Lucy's confession, as built (`game/src/confession.ts`, `folder.ts`, #148)

- **Where.** Each `a3_confession_*` plays where the plan left Wade: short of Tolliver's office, on the cabin road by the
  stalled truck, or outside his house (`tollivers`), or in her kitchen if he stayed out of it (`winterKitchen`). Outside
  and in his room it is the middle of the night, so the clean band is the blue hour (`afterDark` in `lighting.ts`). The
  spaces route those scenes only; the lead-ins at the same places (`a3_rash_*`, #147) still play as menus.
- **The folder.** Lucy holds it out, and it opens from her menu as a close-up: October's sign-outs with the one forged
  signature on every line, the summer's igloo counts, and typed copies of the letters Wade wrote on this path. Reading
  it sends nothing.
- **Decision 5.** Her spot opens the scene's own text and its three notes, `stay`, `walk` and `turn`, with no clock and
  no way to step back. Whether she was let go is read by the story's text, not by the engine.
- **After.** `a3_walk` is his room on the base (`barracks`) and `a3_turn` is Barnette's desk (`post`); each sends
  `continue`, and all three answers go on to `a3_joan`.
