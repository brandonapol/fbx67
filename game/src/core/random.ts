// The seeded random the ambient schedule and the synth draw from; pure.
export type Rand = () => number

export const mulberry = (seed: number): Rand => {
  const s = { a: seed >>> 0 }
  return () => {
    s.a = (s.a + 0x6d2b79f5) >>> 0
    const t1 = Math.imul(s.a ^ (s.a >>> 15), 1 | s.a)
    const t2 = (t1 + Math.imul(t1 ^ (t1 >>> 7), 61 | t1)) ^ t1
    return ((t2 ^ (t2 >>> 14)) >>> 0) / 4294967296
  }
}
