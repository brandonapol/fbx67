// Audits every model and texture under game/public against docs/perf.md, docs/art/pipeline.md and the Materials rules
// in docs/art/README.md. src/textureBudget.test.ts holds the shipped files to it; `make test/assets` prints the table.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ImageUtils } from '@gltf-transform/core'
import { EXTTextureWebP, KHRTextureBasisu } from '@gltf-transform/extensions'
import { MAX_EDGE, TRANSCODER, isColor } from './textures.ts'

EXTTextureWebP.register()
KHRTextureBasisu.register()

export const MB = 1e6

export type Image = Readonly<{ slots: readonly string[]; mime: string; width: number; height: number; uastc?: boolean; levels?: number }>
export type Asset = Readonly<{ path: string; bytes: number; images: readonly Image[]; meshopt?: boolean }>

type Gltf = Readonly<{
  extensionsUsed?: readonly string[]
  materials?: readonly Readonly<Record<string, unknown>>[]
  textures?: readonly Readonly<{ source?: number; extensions?: Readonly<Record<string, { source?: number }>> }>[]
  images?: readonly Readonly<{ bufferView?: number; mimeType?: string }>[]
  bufferViews?: readonly Readonly<{ byteOffset?: number; byteLength: number }>[]
}>

// KTX2 keeps its level count at byte 40 and points to its format descriptor at byte 48; color model 166 is UASTC.
const readImage = (b: Uint8Array, mime: string, slots: readonly string[], where: string): Image => {
  const size = ImageUtils.getSize(b, mime)
  if (!size) throw new Error(`${where}: unreadable ${mime}`)
  const image = { slots, mime, width: size[0], height: size[1] }
  if (mime !== 'image/ktx2') return image
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  return { ...image, levels: v.getUint32(40, true), uastc: v.getUint8(v.getUint32(48, true) + 12) === 166 }
}

const sourceOf = (t: NonNullable<Gltf['textures']>[number]): number | undefined =>
  t.extensions?.KHR_texture_basisu?.source ?? t.extensions?.EXT_texture_webp?.source ?? t.source

const slotsOf = (g: Gltf, image: number): readonly string[] => {
  const uses = (g.materials ?? []).flatMap((m) =>
    Object.entries({ ...m, ...(m.pbrMetallicRoughness as object | undefined) })
      .filter(([k, v]) => {
        const index = k.endsWith('Texture') ? (v as { index: number }).index : undefined
        return index !== undefined && sourceOf(g.textures?.[index] ?? {}) === image
      })
      .map(([k]) => k),
  )
  return [...new Set(uses)]
}

const readGlb = (path: string, b: Buffer): Asset => {
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path}: not a .glb`)
  const binAt = 20 + b.readUInt32LE(12) + 8
  const g = JSON.parse(b.subarray(20, binAt - 8).toString('utf8')) as Gltf
  const images = (g.images ?? []).map((im, i) => {
    const view = g.bufferViews?.[im.bufferView ?? -1]
    if (!view) throw new Error(`${path}: image ${i} is not inside the .glb`)
    const start = binAt + (view.byteOffset ?? 0)
    return readImage(b.subarray(start, start + view.byteLength), im.mimeType ?? '', slotsOf(g, i), path)
  })
  return { path, bytes: b.length, images, meshopt: g.extensionsUsed?.includes('EXT_meshopt_compression') ?? false }
}

const MIME: Readonly<Record<string, string>> = { webp: 'image/webp', ktx2: 'image/ktx2', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }

// One file's cost, or undefined for a file that is neither a model nor a texture.
export const readAsset = (path: string, b: Buffer): Asset | undefined => {
  const ext = path.split('.').at(-1)?.toLowerCase() ?? ''
  if (ext === 'glb') return readGlb(path, b)
  return MIME[ext] ? { path, bytes: b.length, images: [readImage(b, MIME[ext], [], path)] } : undefined
}

const filesIn = (dir: string): readonly string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/')).sort()

export type Shipped = Readonly<{ assets: readonly Asset[]; files: readonly string[] }>

export const readShipped = (dir: string): Shipped => {
  const files = filesIn(dir)
  return { files, assets: files.flatMap((f) => readAsset(f, readFileSync(join(dir, f))) ?? []) }
}

const texels = (w: number, h: number): number => w * h + (w === 1 && h === 1 ? 0 : texels(Math.max(1, w >> 1), Math.max(1, h >> 1)))

// GPU bytes with a full mip chain: WebP decodes to RGBA8, 4 bytes a texel. KTX2 transcodes to at most 1 (ASTC 4x4,
// BC7, ETC2 with alpha; opaque ETC1S is half that), the figure docs/art/README.md budgets with.
export const memory = (i: Image, mime = i.mime): number => texels(i.width, i.height) * (mime === 'image/ktx2' ? 1 : 4)
const sum = (assets: readonly Asset[], f: (i: Image) => number): number => assets.flatMap((a) => a.images).reduce((n, i) => n + f(i), 0)
export const totalMemory = (assets: readonly Asset[]): number => sum(assets, (i) => memory(i))
export const ktx2Memory = (assets: readonly Asset[]): number => sum(assets, (i) => memory(i, 'image/ktx2'))
export const rgbaMemory = (assets: readonly Asset[]): number => sum(assets, (i) => memory(i, 'image/webp'))
export const totalBytes = (assets: readonly Asset[]): number => assets.reduce((n, a) => n + a.bytes, 0)

export type Limits = Readonly<{ textureMB: number; downloadMB: number; characterMB: number; clipMB: number; propMB: number; buildingMB: number }>

// The asset limits in the pipeline doc's "Size budget per scene" table; textureMB is docs/perf.md's.
export const readLimits = (pipelineMd: string, textureMB: number): Limits => {
  const figure = (row: string, what: RegExp): number => {
    const line = pipelineMd.split('\n').find((l) => l.replaceAll('*', '').startsWith(`| ${row}`))
    const m = line && what.exec(line)
    if (!m) throw new Error(`docs/art/pipeline.md: no ${what} in the "${row}" budget row`)
    return Number(m[1]) / (m[2] === 'KB' ? 1000 : 1)
  }
  return {
    textureMB,
    downloadMB: figure('Assets total', /^[^|]*\|[^|]*\| \*\*([\d.]+) (MB)\*\* \|/),
    characterMB: figure('Cast', /character ([\d.]+) (MB|KB)/),
    clipMB: figure('Cast', /clip ([\d.]+) (MB|KB)/),
    propMB: figure('Hero props', /([\d.]+) (MB) \|$/),
    buildingMB: figure('Architecture', /building ([\d.]+) (MB|KB)/),
  }
}

type Kind = 'character' | 'clip' | 'atlas' | 'prop' | 'building' | 'loose'

const kindOf = (path: string, buildings: readonly string[]): Kind => {
  if (!path.endsWith('.glb')) return 'loose'
  if (path.startsWith('characters/')) return path.startsWith('characters/anims/') ? 'clip' : 'character'
  if (path.startsWith('props/atlas-')) return 'atlas'
  return buildings.some((b) => path === `props/${b}.glb`) ? 'building' : 'prop'
}

const edgeLimit = (kind: Kind, i: Image): number => {
  if (kind === 'character') return isColor(i.slots) ? MAX_EDGE.characterColor : MAX_EDGE.characterData
  if (kind === 'prop' || kind === 'building') return isColor(i.slots) ? MAX_EDGE.propColor : MAX_EDGE.propData
  return kind === 'atlas' ? MAX_EDGE.atlas : MAX_EDGE.loose
}

const NEEDS_UASTC = /^(normal|occlusion|metallicRoughness)Texture$/

const imageProblems = (kind: Kind, i: Image): readonly string[] => {
  const at = `${i.slots.join('+') || 'image'} ${i.width}x${i.height}`
  const limit = edgeLimit(kind, i)
  return [
    ...(i.mime === 'image/webp' || i.mime === 'image/ktx2' ? [] : [`${at}: ${i.mime} ships as WebP or KTX2`]),
    ...(Math.max(i.width, i.height) > limit ? [`${at}: over the ${limit} px limit for a ${kind} texture`] : []),
    ...(i.width % 4 || i.height % 4 ? [`${at}: edges must be multiples of 4 to block-compress`] : []),
    ...(i.levels !== undefined && i.levels < 2 && Math.max(i.width, i.height) > 1 ? [`${at}: KTX2 without mipmaps`] : []),
    ...(i.uastc === false && i.slots.some((s) => NEEDS_UASTC.test(s)) ? [`${at}: data maps are UASTC, not ETC1S`] : []),
  ]
}

const mb = (n: number): string => `${(n / MB).toFixed(2)} MB`

const characterIdOf = (path: string): string | undefined => /^characters\/(?:anims\/)?([^/]+?)(?:\/|\.glb$)/.exec(path)?.[1]

const forSpace = (assets: readonly Asset[], cast: ReadonlySet<string>): readonly Asset[] =>
  assets.filter((a) => {
    const id = characterIdOf(a.path)
    return id === undefined || cast.has(id)
  })

// Everything wrong with what ships, one line each; empty when it is all within budget. Without castSets the totals add
// up every asset on disk; with castSets (one per space: preloaded core cast plus that space's lazy-loaded cast) they
// check the worst-case single space, since later-act characters load on demand.
export const problems = (
  { assets, files }: Shipped,
  limits: Limits,
  buildings: readonly string[],
  castSets?: readonly ReadonlySet<string>[],
): readonly string[] => {
  const ceilings: Readonly<Partial<Record<Kind, number>>> = { character: limits.characterMB, clip: limits.clipMB, prop: limits.propMB, building: limits.buildingMB }
  const each = assets.flatMap((a) => {
    const kind = kindOf(a.path, buildings)
    const ceiling = ceilings[kind]
    return [
      ...(a.meshopt === false ? ['not meshopt-compressed'] : []),
      ...(ceiling !== undefined && a.bytes > ceiling * MB ? [`${mb(a.bytes)} is over the ${ceiling} MB limit for a ${kind}`] : []),
      ...a.images.flatMap((i) => imageProblems(kind, i)),
    ].map((p) => `${a.path}: ${p}`)
  })
  const ktx2 = assets.some((a) => a.images.some((i) => i.mime === 'image/ktx2'))
  const peakMemory = castSets?.length ? Math.max(...castSets.map((cast) => totalMemory(forSpace(assets, cast)))) : totalMemory(assets)
  const peakBytes = castSets?.length ? Math.max(...castSets.map((cast) => totalBytes(forSpace(assets, cast)))) : totalBytes(assets)
  return [
    ...each,
    ...(ktx2 ? TRANSCODER.filter((f) => !files.includes(`basis/${f}`)).map((f) => `KTX2 textures ship without the transcoder file basis/${f}`) : []),
    ...(peakMemory > limits.textureMB * MB ? [`${mb(peakMemory)} of texture memory is over ${limits.textureMB} MB`] : []),
    ...(peakBytes > limits.downloadMB * MB ? [`${mb(peakBytes)} of assets is over ${limits.downloadMB} MB`] : []),
  ]
}

export const table = (assets: readonly Asset[]): string =>
  [
    '| File | Size | Textures | Texture memory | As KTX2 |',
    '| --- | ---: | --- | ---: | ---: |',
    ...assets.filter((a) => a.images.length > 0).map((a) => {
      const sizes = a.images.map((i) => `${i.width}x${i.height}`).join(', ')
      return `| \`${a.path}\` | ${mb(a.bytes)} | ${sizes} | ${mb(totalMemory([a]))} | ${mb(ktx2Memory([a]))} |`
    }),
    `| **All models and textures** | ${mb(totalBytes(assets))} | | ${mb(totalMemory(assets))} | ${mb(ktx2Memory(assets))} |`,
  ].join('\n')
