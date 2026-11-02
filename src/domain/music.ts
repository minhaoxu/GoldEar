export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type MajorDegree = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type MidiRange = Readonly<{ minMidi: number; maxMidi: number }>;

const MAJOR_OFFSETS: Record<MajorDegree, number> = {
  1: 0,
  2: 2,
  3: 4,
  4: 5,
  5: 7,
  6: 9,
  7: 11,
};

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function pitchClassOf(midi: number): PitchClass {
  return (((midi % 12) + 12) % 12) as PitchClass;
}

export function majorDegreeOffset(degree: MajorDegree): number {
  return MAJOR_OFFSETS[degree];
}

export function midiForDegreeInRange(
  tonicPitchClass: PitchClass,
  degree: MajorDegree,
  range: MidiRange
): number[] {
  const target = (tonicPitchClass + majorDegreeOffset(degree)) % 12;
  const result: number[] = [];
  for (let midi = range.minMidi; midi <= range.maxMidi; midi += 1) {
    if (pitchClassOf(midi) === target) result.push(midi);
  }
  return result;
}

