// What each sound is, in numbers. Formants are the tones in which a mouth rings, in Hz, for an adult man; a woman's are
// higher (WAYS in speak.ts). Starting values are published averages (Peterson and Barney 1952, Hillenbrand 1995, Klatt
// 1980, Sussman's locus equations), then moved by listening tests with speech recognisers.
// Three signs are added here to those in letters.ts: L a dark l (feel), X the quick t of water, Q the r after a vowel.
export type Three = [number, number, number];
export type Vowel = { f: Three; to?: Three; b: Three; long: number; short: number; gain: number };
// at: where the formants point while the mouth is shut. pull: how far the next vowel moves that (0 not at all, 1 fully).
// move: how long the vowel beside it needs to settle, in milliseconds. noise: a name in NOISE.
export type Consonant = {
  kind: "stop" | "rub" | "nose" | "glide"; voiced: boolean; at: Three; pull: Three; move: number; long: number; short: number;
  gain: number; b?: Three; noise?: string; hiss?: number; burst?: number; breath?: number;
};

const v = (f: Three, b: Three, long: number, short: number, gain = 0, to?: Three): Vowel => ({ f, b, long, short, gain, to });
export const VOWEL: Record<string, Vowel> = {
  i: v([290, 2250, 3000], [50, 90, 160], 155, 65, -1, [275, 2310, 3050]),
  I: v([410, 1950, 2600], [55, 90, 140], 130, 50, 0, [430, 1880, 2580]),
  e: v([490, 1900, 2560], [60, 90, 140], 185, 90, 0, [320, 2200, 2800]),
  E: v([560, 1780, 2520], [60, 90, 150], 150, 70, 0, [580, 1720, 2500]),
  a: v([670, 1800, 2470], [70, 110, 170], 220, 90, 0, [690, 1680, 2440]),
  A: v([750, 1150, 2500], [90, 70, 150], 220, 95, 0),
  c: v([620, 920, 2480], [80, 70, 120], 225, 95, 0, [610, 960, 2480]),
  o: v([520, 1000, 2400], [70, 70, 110], 205, 90, 0, [360, 800, 2350]),
  U: v([450, 1080, 2300], [65, 90, 120], 145, 60, 0, [460, 1150, 2330]),
  u: v([320, 1020, 2250], [55, 90, 130], 185, 75, -1, [300, 900, 2230]),
  V: v([640, 1200, 2480], [75, 70, 140], 140, 65, 0, [620, 1220, 2480]),
  R: v([460, 1310, 1640], [65, 80, 110], 175, 80, 0, [440, 1320, 1610]),
  "@": v([500, 1400, 2450], [75, 90, 140], 90, 45, -1),
  Y: v([740, 1180, 2500], [85, 80, 150], 240, 130, 0, [370, 2080, 2650]),
  W: v([740, 1280, 2500], [85, 80, 140], 245, 130, 0, [400, 880, 2350]),
  O: v([540, 900, 2400], [75, 70, 120], 260, 140, 0, [370, 2000, 2550]),
};

const stop = (voiced: boolean, at: Three, pull: Three, move: number, long: number, noise: string, burst: number, breath: number, hiss: number): Consonant => ({ kind: "stop", voiced, at, pull, move, long, short: 45, gain: voiced ? -11 : -99, noise, burst, breath, hiss });
const rub = (voiced: boolean, at: Three, pull: Three, move: number, long: number, short: number, noise: string, hiss: number, gain = -99): Consonant => ({ kind: "rub", voiced, at, pull, move, long, short, gain, noise, hiss });
const nose = (at: Three, pull: Three, move: number, long: number): Consonant => ({ kind: "nose", voiced: true, at, pull, move, long, short: 45, gain: -3, b: [60, 200, 200] });
const glide = (at: Three, pull: Three, b: Three, move: number, long: number, short: number, gain: number): Consonant => ({ kind: "glide", voiced: true, at, pull, b, move, long, short, gain });
export const CONSONANT: Record<string, Consonant> = {
  p: stop(false, [250, 950, 2150], [0.3, 0.75, 0.5], 45, 75, "p", 10, 45, -24),
  b: stop(true, [230, 950, 2150], [0.2, 0.75, 0.5], 45, 75, "p", 7, 0, -26),
  t: stop(false, [250, 1850, 2700], [0.3, 0.42, 0.3], 55, 70, "t", 14, 50, -14),
  d: stop(true, [230, 1850, 2700], [0.2, 0.42, 0.3], 55, 65, "t", 9, 0, -20),
  k: stop(false, [250, 1900, 2250], [0.3, 0.75, 0.55], 70, 75, "k", 18, 50, -12),
  g: stop(true, [230, 1900, 2250], [0.2, 0.75, 0.55], 70, 70, "k", 13, 0, -17),
  f: rub(false, [330, 1000, 2150], [0.3, 0.7, 0.5], 45, 100, 65, "f", -31),
  v: rub(true, [280, 1000, 2150], [0.2, 0.7, 0.5], 45, 65, 45, "f", -36, -9),
  T: rub(false, [330, 1400, 2550], [0.3, 0.45, 0.4], 50, 95, 65, "T", -32),
  D: rub(true, [280, 1400, 2550], [0.2, 0.45, 0.4], 45, 55, 35, "T", -40, -7),
  s: rub(false, [320, 1700, 2600], [0.3, 0.4, 0.3], 50, 110, 65, "s", -20),
  z: rub(true, [270, 1700, 2600], [0.2, 0.4, 0.3], 50, 80, 50, "s", -26, -11),
  S: rub(false, [320, 1950, 2550], [0.3, 0.35, 0.3], 60, 115, 80, "S", -9),
  Z: rub(true, [270, 1950, 2550], [0.2, 0.35, 0.3], 60, 80, 50, "S", -17, -11),
  C: { ...rub(false, [300, 1950, 2600], [0.3, 0.35, 0.3], 60, 75, 55, "S", -11), burst: 50 },
  J: { ...rub(true, [260, 1950, 2600], [0.2, 0.35, 0.3], 60, 55, 40, "S", -16, -13), burst: 45 },
  h: { ...rub(false, [500, 1500, 2500], [0.95, 1, 1], 20, 70, 45, "h", -99), breath: 1 },
  m: nose([330, 1050, 2150], [0.3, 0.55, 0.4], 45, 70),
  n: nose([330, 1700, 2600], [0.3, 0.4, 0.3], 50, 65),
  N: nose([330, 2000, 2500], [0.3, 0.65, 0.5], 65, 85),
  l: glide([350, 1100, 2700], [0.1, 0.25, 0.2], [60, 110, 200], 45, 70, 45, -4),
  L: glide([450, 850, 2650], [0.15, 0.2, 0.2], [70, 90, 200], 80, 85, 55, -3),
  r: glide([330, 1120, 1500], [0.1, 0.15, 0.15], [70, 100, 120], 60, 75, 45, -4),
  Q: glide([440, 1300, 1680], [0.3, 0.25, 0.1], [70, 100, 120], 90, 85, 50, -2),
  w: glide([300, 680, 2200], [0.1, 0.1, 0.3], [55, 90, 150], 65, 75, 50, -4),
  j: glide([275, 2250, 3000], [0.1, 0.1, 0.2], [50, 130, 250], 60, 70, 45, -4),
  X: { ...stop(true, [300, 1800, 2650], [0.3, 0.5, 0.4], 35, 28, "t", 0, 0, -99), gain: -8, short: 24 },
};

// The colour of a noise: up to three ringing places [Hz, width, dB] and how much goes straight through (dB).
export const NOISE: Record<string, { at: [number, number, number][]; flat: number }> = {
  s: { at: [[4700, 700, -3], [6300, 1100, 0], [8300, 1600, -1]], flat: -30 },
  S: { at: [[2550, 300, 0], [3700, 600, -3], [5400, 1200, -8]], flat: -40 },
  f: { at: [[1500, 1000, -10], [4200, 3000, -6], [8200, 3500, 0]], flat: -14 },
  T: { at: [[1700, 900, -12], [5600, 2500, -3], [7800, 2500, 0]], flat: -16 },
  p: { at: [[800, 600, 0], [1800, 1000, -4], [3500, 2000, -10]], flat: -20 },
  t: { at: [[3600, 800, -4], [4900, 1200, 0], [7200, 2500, -3]], flat: -22 },
  k: { at: [[1900, 250, 0], [3600, 700, -9], [5200, 1500, -16]], flat: -34 }, // the first one follows the vowel (tracks.ts)
  h: { at: [], flat: -99 },
};
