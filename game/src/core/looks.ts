// People more than one act draws, as gray boxes in a look: each act's folder reads them from here, never from another's.

// The officer, N.cop: one id and one look wherever he stands, on Second Avenue (officerStop.ts) and in the Silver Pan's
// door the night of the barfight (barfight.ts).
export const OFFICER = 'cop'
export const OFFICER_LOOK = { coat: '#27304a', skin: '#e0b48f', hair: '#3a2c20', height: 1.85 } as const

// How Jake looks at the hangar (bushStrip.ts) and at the wreck in Act 3 (engineOut.ts), and how tall he is there and at
// Owen's camp (owensCamp.ts).
export const JAKE_HEIGHT = 2.01
export const jakeLook = { coat: '#5b4a32', skin: '#d8a880', hair: '#8a5a32' } as const
