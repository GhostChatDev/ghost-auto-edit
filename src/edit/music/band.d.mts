export type Stage = { L: Float64Array; R: Float64Array };
export type Instrument = (seconds: number, note: number, r: () => number, o?: Record<string, number>) => Float64Array;
export type Level = { vol?: number; pump?: number; echo?: number; room?: number; size?: number };
export function band(o: { bpm: number; bars: number; seed?: number; tail?: number }): {
  beat: number; seconds: number; r: () => number;
  play(name: string, instrument: Instrument, at: number, beats: number, note: number, o?: Record<string, number>): void;
  drum(kind: string, at: number, vol?: number, pan?: number): void;
  pattern(kind: string, bar: number, letters: string, vol?: number, pan?: number): void;
  done(levels?: Record<string, Level>, o?: { loop?: boolean; peak?: number }): Stage;
};
