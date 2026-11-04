# Scale-Degree Reference Feedback Fix Design

## Context

The result-screen action “播放主音与正确音级” currently chooses the tonic and
correct note independently by distance from the question target. For upper
scale degrees this can put the tonic above the correct note. In C major, a G4
target therefore produces C5 → G4 instead of C4 → G4, turning the intended
ascending fifth into a descending fourth.

## Required Behavior

The `reference-and-correct` feedback plan must represent the labeled major
scale degree as an ascending interval from tonic:

- the interval from the first event to the second event is exactly
  `majorDegreeOffset(correctAnswer)` semitones;
- both events remain inside the supplied `playableRange`;
- among legal pairs, choose the pair whose correct note is closest to the
  original `question.targetMidi`;
- when two legal correct notes are equally close, choose the lower pair;
- degree 1 plays the same tonic pitch twice;
- if preserving the interval at the original target octave is impossible near
  a boundary, move the entire tonic/correct pair by an octave rather than
  inverting the interval.

The selected-answer, correct-answer and alternating plans remain unchanged.
The exercise generator, scoring, persisted schema, UI labels, piano sample
manifest and audio engine remain unchanged.

## Implementation Boundary

Keep the behavior inside `src/features/scale-degree/feedback.ts`. Add one small
pair-selection helper that enumerates legal tonic pitches and derives the
correct pitch by adding the major-degree offset. Do not add a generalized
voicing system or change public interfaces.

## Verification

Tests must first demonstrate the existing C-major failures for degrees 5, 6
and 7. Property-style coverage must then check all 12 tonics and all 7 degrees:
the pair is in range, its semitone distance is the expected major-degree
offset, and no other legal pair has a correct note closer to the original
target. A low-boundary case must prove that the whole pair moves by an octave
instead of becoming descending.
