// The texture step both asset generators share: KTX2 (Basis Universal) by default when toktx and the transcoder are
// present, WebP when asked for (`TEXTURES=webp`) or as fallback. See docs/art/pipeline.md#formats-and-compression.
import { execFile, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Document, Transform } from '@gltf-transform/core'
import { KHRTextureBasisu } from '@gltf-transform/extensions'
import { listTextureSlots } from '@gltf-transform/functions'

export type Format = 'webp' | 'ktx2'

// Served by the game from public/basis; the same names as basisConfig in src/props.ts.
export const TRANSCODER = ['basis.wasm.js', 'basis.wasm.wasm'] as const

const transcoderDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'basis')

// The largest edge, in pixels, each kind of texture ships at (docs/art/README.md#materials, docs/art/pipeline.md#ktx2).
// Color maps use ETC1S (2k on characters, 1k on hero props); data maps (normal, ORM/ARM) use 512 px UASTC+zstd so
// every model stays under its file-size ceiling without losing tangent-space shading fidelity.
export const MAX_EDGE = {
  characterColor: 2048,
  characterData: 512,
  propColor: 1024,
  propData: 512,
  tiling: 512,
  atlas: 2048,
  loose: 2048,
} as const

export type Tools = Readonly<{ toktx: boolean; transcoder: boolean }>

// KTX2 is the shipped format. If toktx or the Basis transcoder is missing on a dev machine, fall back to WebP and say
// why; TEXTURES=webp asks for WebP explicitly.
export const chooseFormat = (asked: string | undefined, has: Tools): Readonly<{ format: Format; warning?: string }> => {
  if (asked === 'webp') return { format: 'webp' }
  if (asked !== undefined && asked !== '' && asked !== 'ktx2') throw new Error(`TEXTURES=${asked}: expected webp or ktx2`)
  const missing = [
    ...(has.toktx ? [] : ['toktx is not on the PATH (KTX-Software 4.x)']),
    ...(has.transcoder ? [] : [`game/public/basis has no ${TRANSCODER.join(' and ')}`]),
  ]
  return missing.length === 0 ? { format: 'ktx2' } : { format: 'webp', warning: `KTX2 falls back to WebP: ${missing.join('; ')}` }
}

export const formatFromEnv = (): Format => {
  const { format, warning } = chooseFormat(process.env.TEXTURES, {
    toktx: spawnSync('toktx', ['--version']).status === 0,
    transcoder: TRANSCODER.every((f) => existsSync(join(transcoderDir, f))),
  })
  if (warning) console.warn(warning)
  return format
}

export const isColor = (slots: readonly string[]): boolean => slots.length > 0 && slots.every((s) => /^(baseColor|emissive)Texture$/.test(s))

// ETC1S for color. UASTC for normals and the packed map, where ETC1S blocks show up as facets in the light. The
// transfer function is forced: the source files carry no reliable tag.
export const toktxArgs = (slots: readonly string[], out: string, png: string): readonly string[] => [
  '--t2',
  '--genmipmap',
  '--assign_primaries', isColor(slots) ? 'bt709' : 'none',
  '--assign_oetf', isColor(slots) ? 'srgb' : 'linear',
  ...(isColor(slots) ? ['--encode', 'etc1s', '--clevel', '4', '--qlevel', '192'] : ['--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18']),
  out,
  png,
]

const run = promisify(execFile)

// What textureCompress should write: the shipped WebP, or a lossless PNG for toktx to read.
export const stillFormat = (format: Format): 'webp' | 'png' => (format === 'ktx2' ? 'png' : 'webp')

// Encodes every PNG in the document as KTX2 with mipmaps. Does nothing for WebP.
export const encodeTextures = (format: Format): Transform => async (doc: Document) => {
  if (format === 'webp') return
  const textures = doc.getRoot().listTextures()
  if (textures.length === 0) return
  doc.createExtension(KHRTextureBasisu).setRequired(true)
  const dir = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'ktx2-'))
  try {
    await Promise.all(
      textures.map(async (t, i) => {
        if (t.getMimeType() !== 'image/png') throw new Error(`${t.getName()}: expected a PNG to encode, got ${t.getMimeType()}`)
        const [png, out] = [join(dir, `${i}.png`), join(dir, `${i}.ktx2`)]
        await writeFile(png, t.getImage() ?? new Uint8Array())
        await run('toktx', [...toktxArgs(listTextureSlots(t), out, png)])
        t.setImage(new Uint8Array(await readFile(out))).setMimeType('image/ktx2').setURI('')
      }),
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
