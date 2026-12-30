# Lyria spike: diegetic music and soundscape prototypes

Issue [#465](https://github.com/brandonapol/fbx67/issues/465). **Status: evaluated on paper, owner decision pending.**

**Recommendation:** ship no Lyria audio now. Wire the synthesized guitar and jukebox to the play that already exists,
use Lyria at most as an unshipped reference for those two, and get weather and ice from CC0 field recordings. Bytes
do not decide this: a full set of stems fits. Interactivity, indemnity and provenance do.

**What was not done:** no audio was generated or listened to. That takes a paid Gemini API key, which this spike did
not have. Every statement about quality below is a prediction, and [the listening pass](#listening-pass) is how to
test it. Google's models, prices and terms were read on 2026-12-30 and will move. This is an engineering reading of
the terms, not legal advice.

## Where the build stands

The issue describes the build as 100% procedural with no audio files. That was true until #407. On `main` today
([sources.md](sources.md)):

| Part              | State                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Recordings        | Nine CC0 clips, 1,652,407 bytes, Opus in WebM. Loaded on entering a space, so **0 bytes of the initial download**             |
| Fallbacks         | Every recording has a procedural version that plays until it loads, or for good if it fails                                   |
| Music             | **100% procedural, 0 bytes**: `jukeboxVoice` and `guitarVoice` in [`synth.ts`](../../game/src/synth.ts)                       |
| Rain, floodwater  | Recorded (`rain`, `flood`)                                                                                                    |
| Winter wind, snow | Procedural: `wind()` in [`soundscape.ts`](../../game/src/soundscape.ts), and `snowAt()` grains whose pitch follows the season |
| Breakup ice       | Nothing yet. Act 4 has no space of its own ([perf.md](../perf.md)) and `synth.ts` has no ice voice                            |

Three gaps in the wiring matter more to how the music lands than where its sound comes from:

- **The hotel bar plays no guitar.** The `guitar` layer is only in `act2Soundscapes.hotel`, which no space uses.
  `soundscapes.hotelBar` is the `bar` bed, so Wade's set runs over the jukebox tune.
- **The guitar would not follow the player.** [`hotelBar.ts`](../../game/src/hotelBar.ts) runs a chord every 0.8 s
  (75 BPM), 16 to a song, with a clam for each miss. `guitarVoice` free-runs at 84 BPM and hears none of it.
- **The jukebox has one tune.** [`barTalk.ts`](../../game/src/barTalk.ts) defines five records with a style each;
  `jukeboxVoice` always plays the same I-vi-IV-V, and `pickSong` has no caller outside its tests.

## What Lyria offers

| Model                  | Status                         | Length         | Output                      | Price             |
| ---------------------- | ------------------------------ | -------------- | --------------------------- | ----------------- |
| `lyria-4`              | Generally available, paid only | ~45 s to 5 min | 48 kHz stereo, MP3 or WAV   | $0.10 per request |
| `lyria-3.5`            | Available                      | up to ~3 min   | 44.1 kHz stereo, MP3 or WAV | $0.08 per song    |
| `lyria-3-clip-preview` | Preview                        | 30 s           | 44.1 kHz stereo, MP3        | $0.04 per clip    |
| Lyria RealTime         | Shut down 2026-12-15           |                |                             |                   |

Sources: [music generation][music], [pricing][pricing], [deprecations][deprecations].

- **`lyria-4` is the one to test.** WAV output avoids encoding to Opus from an MP3, and it can isolate, remove or
  swap one stem per request. Every edit is another $0.10.
- **Live generation is out.** The real-time model is gone, and a call at play time would put a key, a network
  dependency and Google's API terms into a static GitHub Pages game. Only files made ahead of time are considered.
- **It is a music model.** Its documentation covers songs, instruments and lyrics, not field recording or foley.

## Candidate uses

### A. Wade's guitar

Short folk and country fingerpicking for the hotel bar set and for quiet moments on his bunk.

**Fit: poor as a stem, fair as a reference.** Better tone is likely, since `guitarVoice` is a filtered sawtooth. But
the hotel set is a rhythm game, and a finished stem cannot drop a chord, clam or stop dead when the player does. It
could only be faked by ducking the stem under synthesized mistakes, and the two timbres would not match. A stem
would also need to hold exactly 75 BPM for 14.4 s (`SONG_TIME`), and generated tempo has to be measured, not assumed.

- **Bunk.** Nothing plays there today: the barracks has no space. A non-interactive bunk motif is the only guitar
  use where a stem would work as it is.
- **After the fall.** From `a3_arm` Wade's upper arm is out of use through Act 4. Any guitar cue, synthesized or
  recorded, must be gated on the story's `oneHanded(state)`, with a test at `a3_arm` and after. No cue may leak
  through a bed shared with an earlier act, and the silence is worth hearing.
- **Skill.** The bar's own verdict is that he knows three songs and "nobody's had the heart to tell him." Polished
  session playing is wrong for him.
- **Real songs.** The prologue says he plays "a slow Hank Williams song." The prose can name it. The audio must not
  play it, or anything recognizable as it.

### B. The Silver Pan jukebox

Honky-tonk and country instrumentals from the 1950s and 60s, heard through a cabinet and a room of talk.

**Fit: the strongest case for shipping.** Nothing here has to follow the player, the `sources.md` search found no
usable CC0 record, and the `cabinet` low-pass at 3 kHz hides artifacts. The five fictional records in
[`prologueThings.ts`](../../text-game/src/ambient/prologueThings.ts) set the brief:

| Key | Style      | Brief                                                                       |
| --- | ---------- | --------------------------------------------------------------------------- |
| A1  | Fiddle     | Reel for fiddle and guitar. See the caution below                           |
| B7  | Steel      | Mid-tempo shuffle, pedal steel lead, walking bass, brushed snare            |
| C3  | Polka      | Accordion and tuba two-beat, cheerful and a little too fast                 |
| D5  | Ballad     | Slow waltz, piano and steel. Sung in the story, so an instrumental cut only |
| E2  | Rockabilly | Slapped bass, hollow-body electric with slapback echo                       |

- **No real melodies or lyrics.** Prompt by genre, era, instruments and tempo, never by artist, song or label, and
  ask for "instrumental only, no vocals." Google's filters block some imitation, but passing them does not prove a
  melody is original. Each kept take needs a melody search and a listen by someone who knows the period.
- **Caution on A1.** "Tanana Breakdown" by the Birch Creek Boys can be read as Athabascan fiddling, a living Interior
  tradition. Do not generate an imitation of it. Ask the consultant ([brief](../consultant-review.md)), and prefer a
  hired player.

### C. Seasonal ambience

**Fit: poor.** These are recordings of weather, and Lyria makes music. The nine-clip pass already proved the better
route.

| Reference                     | Today                                  | Better source than Lyria                                          |
| ----------------------------- | -------------------------------------- | ----------------------------------------------------------------- |
| August rain, floodwater       | Recorded: `rain`, `flood`              | Already done. Rain on canvas is a possible extra CC0 clip         |
| Dry snow at −40 °F            | Procedural grains, keyed to `SEASON_F` | CC0 cold-snow steps as a set of takes                             |
| Winter wind                   | Procedural `wind()`                    | CC0 winter wind. Ice fog means still air: `icefog` stays windless |
| River ice groaning at breakup | Nothing                                | CC0 river or lake ice, when Act 4 has a space (#5)                |

## Byte budget

### Which limits apply

- **Initial download: 40 MB** ([perf.md](../perf.md)), where 1 MB is 10^6 bytes. Audio loads per space, so stems wired
  like today's recordings add **0**.
- **Assets: 30 MB of that 40** ([pipeline.md](../art/pipeline.md)). This is art. Audio is not inside it: code, audio
  and UI share the other 10 MB.
- **Audio: 15 MB** ([sources.md](sources.md)), held by `game/src/recordings.test.ts` as 15 × 1,048,576 = 15,728,640
  bytes. This is the limit stems would actually meet.

### Cost of one stem

`bytes = kbps × 1000 ÷ 8 × seconds`. The bitrate is the whole stream's, so mono and stereo cost the same at the same
kbps; mono spends all of it on one channel.

| Stem |       64 kbps |       96 kbps |
| ---- | ------------: | ------------: |
| 30 s | 240,000 bytes | 360,000 bytes |
| 60 s | 480,000 bytes | 720,000 bytes |

libopus is variable-rate and the container adds a little. The `creek` recording, looped to length and encoded with
ffmpeg to Opus in WebM, measured:

| Stem | Mono 64 | Mono 96 | Stereo 64 | Stereo 96 |
| ---- | ------: | ------: | --------: | --------: |
| 30 s | 255,443 | 381,713 |   243,654 |   349,549 |
| 60 s | 508,270 | 762,363 |   485,432 |   698,285 |

The worst case ran 6.4% over nominal, so the plans below allow 7%. Opus in Ogg carries the same audio packets; stems
should use WebM anyway, because the pipeline, the loader and its test already do.

### Cost of a set

Mono for the guitar and jukebox, which are point sources in the room. Stereo for ambience.

| Set                              | Stems        | Nominal bytes |   With 7% | Share of 40 MB if loaded up front |
| -------------------------------- | ------------ | ------------: | --------: | --------------------------------: |
| Guitar motifs                    | 3 × 30 s, 64 |       720,000 |   770,400 |                              1.9% |
| Jukebox records                  | 5 × 60 s, 64 |     2,400,000 | 2,568,000 |                              6.4% |
| Ambience                         | 3 × 60 s, 96 |     2,160,000 | 2,311,200 |                              5.8% |
| **All three**                    | 11 stems     |     5,280,000 | 5,649,600 |                             14.1% |
| Ceiling: all 11 at 60 s, 96 kbps | 11 stems     |     7,920,000 | 8,474,400 |                             21.2% |
| **Keep procedural**              | 0            |             0 |         0 |                                0% |

With the 1,652,407 bytes shipped today, all three come to 7.3 MB and the ceiling to 10.1 MB, both inside the 15 MB
audio budget. Loaded up front, the ceiling would also take 85% of the 10 MB that code, audio and UI share, so stems
must stay lazy.

### Decoded memory

This cost is easy to miss. `library()` in [`recordings.ts`](../../game/src/recordings.ts) keeps every decoded clip for
the session, as 32-bit floats: `seconds × 48,000 × 4 × channels`.

| Decoded                                       |   Memory |
| --------------------------------------------- | -------: |
| One 60 s mono stem                            |  11.5 MB |
| One 60 s stereo stem                          |  23.0 MB |
| The five beds shipped today (216 s, stereo)   |  82.9 MB |
| All three proposed sets, once each has played | 144.0 MB |

A full set would take audio from about 83 MB to 227 MB over a session, a real risk on phones. Shipping one would
need eviction on leaving a space. The synth's cost is three shared 6 s mono noise buffers, 3.5 MB.

## Licensing and provenance

| Question             | What the terms say                                                                                                                                                                              | What it means here                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Who owns the output? | Google does not claim it, and may generate the same or similar for others ([Gemini API terms][terms], effective 2026-03-23)                                                                     | Usable, but not exclusive                                                                                  |
| Commercial use?      | No ban on commercial use of output was found in those terms. Responsibility for the use is ours                                                                                                 | Looks permitted. Confirm before a paid release                                                             |
| Can we copyright it? | The US Copyright Office says prompts alone are not enough; human selection and changes can be ([2025 report][usco])                                                                             | Someone could lift a raw stem from the game and we may have no claim                                       |
| Are we indemnified?  | Google Cloud's [indemnified list][indemnified] (modified 2026-12-11) names Codey, Gemini, Imagen, PaLM and Veo. **Lyria is not on it.** Its output cover also applies only to unmodified output | An infringing melody would be our problem. Trimming a loop is itself a change                              |
| Is our input kept?   | Free use can train Google's products; paid use does not                                                                                                                                         | Paid tier only, and never upload unreleased work or audio we lack rights to                                |
| Age limits?          | The API may not be used as part of a site or app directed at, or likely to be accessed by, under-18s                                                                                            | Seems aimed at live API clients, but it is a question for the owner before shipping                        |
| Marking?             | Output carries a SynthID watermark and, from `lyria-4`, C2PA metadata. Google says to keep the metadata and tell users ([music docs][music])                                                    | Credits and any store listing must disclose it. Our encoder runs `-map_metadata -1`, which strips metadata |

**Shipped and reference-only differ.** A shipped stem takes on every row above. A reference that never leaves a local
machine takes on few of them, provided it stays a reference:

- Take tempo, decay, brightness, swing and arrangement density from it, as numbers for `synth.ts`.
- Do not transcribe its melody or chord sequence. That ships the generated work by another route. Notes in `TUNE`,
  `CHANGES` and any new pattern stay hand-written.
- Do not commit the audio. Log the model, date and prompt in `sources.md` if a reference shapes a sound.

**What shipping would change in the repo.** `recordings.test.ts` requires every clip to be CC0 with a freesound URL,
so a Lyria stem fails CI by design. `game/tools/audio.ts` rebuilds each clip from a public URL pinned by MD5, and a
prompt cannot be re-run to the same bytes. Shipping therefore needs a stored WAV master, a second license class in
the test and in `sources.md`, a disclosure in the credits, and a way to keep or restate the C2PA record.

## Options for sign-off

| Option                               | Shipped bytes | For                                                                      | Against                                                                     | Verdict                        |
| ------------------------------------ | ------------: | ------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------ |
| **1. Procedural music, CC0 beds**    |             0 | Follows the player, seeded, clear provenance, no credits owed            | Music sounds synthetic. Takes hand work in `synth.ts`                       | **Recommended**                |
| **2. Option 1 + Lyria as reference** |             0 | A concrete target to tune toward, for a few dollars                      | Needs a paid key, a person to listen, and discipline about melodies         | Good, if a target helps        |
| **3. Ship jukebox stems only**       |       ~2.6 MB | Largest likely gain in period feel, no interactivity lost                | No indemnity, disclosure, new license class, melody checks, 57.6 MB decoded | Only after a listening pass    |
| **4. Ship all three sets**           |       ~5.6 MB | Fits the byte budget                                                     | Breaks the guitar's rhythm play, wrong tool for weather, 144 MB decoded     | Not recommended                |
| **5. Hire a player for the music**   |       ~2.6 MB | Real performance, clear contract, can do A1 properly and play Wade badly | Costs money and time. Not priced here                                       | Best route if stems are wanted |

Option 1 comes first because the three wiring gaps above need fixing whichever sound is chosen, and none of them
needs new audio.

### Owner decision

Not yet made. #465 stays open until this is filled in.

- [ ] Option chosen (1 to 5):
- [ ] If 2 or 3: who listens, and the spending cap:
- [ ] If 3 or 4: license class, credits wording and the age-limit question settled:
- [ ] Date:

## Listening pass

Only if the owner picks option 2 or 3. Use `lyria-4`, WAV, on the paid tier. Eight briefs (three guitar, five jukebox;
A1 waits on the consultant) at four takes each is at most 32 requests, or **$3.20** before edits.

Starting prompts:

- **Guitar:** "Solo steel-string acoustic guitar, 1960s country folk, alternating-thumb fingerpicking in E, 75 BPM,
  a self-taught amateur in a small room, plain and unhurried. Original melody. Instrumental only, no vocals."
- **Jukebox, B7:** "Early 1960s honky-tonk shuffle, pedal steel lead, upright bass, brushed snare, rhythm guitar,
  mono, small-label recording, 60 seconds. Original melody. Instrumental only, no vocals."

Play each take in the space, through the real bus and filter, beside the procedural version, without saying which is
which. A take passes only if every answer is yes:

1. Does it sound like 1967 or earlier, with no modern drums, bass or reverb?
2. Is it free of voices, and of any tune a listener or a melody search can name?
3. Does it sit under the talk without pulling attention, at the mix level the mixer already uses?
4. Does it loop for five minutes without an obvious seam or a tiresome hook?
5. Guitar only: is it within 1 BPM of 75, and is it a kid who knows three songs?
6. Is it clearly better than the procedural version, not only different?

## Follow-ups

Not filed as tickets: they depend on the decision above.

- Play the guitar in `hotelBar`, driven by the strums and clams in `hotelBar.ts`, and gated on `oneHanded(state)`.
- Give `jukeboxVoice` a pattern for each of the five styles and connect `pickSong`.
- Find CC0 river ice when Act 4 gets a space, and CC0 winter wind for the slope and the wreck.

[music]: https://ai.google.dev/gemini-api/docs/music-generation
[pricing]: https://ai.google.dev/gemini-api/docs/pricing
[deprecations]: https://ai.google.dev/gemini-api/docs/deprecations
[terms]: https://ai.google.dev/gemini-api/terms
[indemnified]: https://cloud.google.com/terms/generative-ai-indemnified-services
[usco]: https://www.copyright.gov/newsnet/2025/1060.html
