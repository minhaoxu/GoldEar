import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  applyGainWithLookaheadPeakLimiterToPcm16,
  estimateFundamentalHz,
  measurePcm16,
  normalizationGain,
} from "./lib/audio-analysis.mjs";
import {
  convertStereoPcm16ToMonoWav,
  readPcm16Wav,
  writeMonoPcm16Wav,
} from "./lib/wav-pcm.mjs";

const FRAME_COUNT = 66150;
const SAMPLE_RATE = 44100;
const ANALYSIS_START = Math.round(0.2 * SAMPLE_RATE);
const ANALYSIS_END = Math.round(1.2 * SAMPLE_RATE);
const TARGET_RMS_DBFS = -20;
const PEAK_CEILING_DBFS = -1;
const LIMITER_LOOK_AHEAD_SECONDS = 0.005;
const LIMITER_RELEASE_SECONDS = 0.05;

const assets = [
  { rootMidi: 48, name: "tone-28.wav", v1Sha256: "2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538" },
  { rootMidi: 54, name: "tone-34.wav", v1Sha256: "14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34" },
  { rootMidi: 60, name: "tone-40.wav", v1Sha256: "a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d" },
  { rootMidi: 66, name: "tone-46.wav", v1Sha256: "e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c" },
  { rootMidi: 72, name: "tone-52.wav", v1Sha256: "fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f" },
  { rootMidi: 78, name: "tone-58.wav", v1Sha256: "1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694" },
  { rootMidi: 84, name: "tone-64.wav", v1Sha256: "189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb" },
];

function argument(name) {
  const index = process.argv.indexOf(name);
  if (index === -1 || !process.argv[index + 1]) throw new Error(`missing-argument:${name}`);
  return process.argv[index + 1];
}

function hash(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function midiFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

const sourceDir = resolve(process.cwd(), argument("--source-dir"));
const outputDir = resolve(process.cwd(), argument("--output-dir"));
await mkdir(outputDir, { recursive: true });

for (const asset of assets) {
  const sourcePath = resolve(sourceDir, asset.name);
  const source = await readFile(sourcePath);
  const sourceHash = hash(source);
  if (sourceHash !== asset.v1Sha256) {
    throw new Error(`v1-sha256-mismatch:${asset.name}:${sourceHash}`);
  }
  const downmixed = convertStereoPcm16ToMonoWav(source, FRAME_COUNT);
  const rawInfo = readPcm16Wav(downmixed);
  const rawMeasurement = measurePcm16(rawInfo.samples, ANALYSIS_START, ANALYSIS_END);
  const gain = normalizationGain(rawMeasurement, TARGET_RMS_DBFS, PEAK_CEILING_DBFS);
  const normalizedSamples = applyGainWithLookaheadPeakLimiterToPcm16(
    rawInfo.samples,
    gain,
    SAMPLE_RATE,
    PEAK_CEILING_DBFS,
    {
      lookAheadSeconds: LIMITER_LOOK_AHEAD_SECONDS,
      releaseSeconds: LIMITER_RELEASE_SECONDS,
    },
  );
  const output = writeMonoPcm16Wav(normalizedSamples, SAMPLE_RATE);
  const outputInfo = readPcm16Wav(output);
  const measurement = measurePcm16(outputInfo.samples, ANALYSIS_START, ANALYSIS_END);
  const fullFileMeasurement = measurePcm16(outputInfo.samples);
  const saturatedSampleCount = Array.from(outputInfo.samples).filter(
    (sample) => sample === -32768 || sample === 32767,
  ).length;
  const frequency = estimateFundamentalHz(outputInfo.samples, SAMPLE_RATE, {
    startFrame: ANALYSIS_START,
    endFrame: ANALYSIS_END,
    minHz: 100,
    maxHz: 1300,
  });
  const expectedFrequency = midiFrequency(asset.rootMidi);
  const tuningCents = 1200 * Math.log2(frequency / expectedFrequency);
  if (Math.abs(tuningCents) > 10) throw new Error(`root-pitch-out-of-range:${asset.name}:${tuningCents}`);
  if (Math.abs(measurement.rmsDbfs - TARGET_RMS_DBFS) > 0.25) {
    throw new Error(`root-rms-out-of-range:${asset.name}:${measurement.rmsDbfs}`);
  }
  if (fullFileMeasurement.peakDbfs > PEAK_CEILING_DBFS) {
    throw new Error(`root-peak-out-of-range:${asset.name}:${fullFileMeasurement.peakDbfs}`);
  }
  if (saturatedSampleCount !== 0) {
    throw new Error(`root-saturated-samples:${asset.name}:${saturatedSampleCount}`);
  }
  const outputPath = resolve(outputDir, asset.name);
  await writeFile(outputPath, output);
  const written = await readFile(outputPath);
  if (!written.equals(output)) throw new Error(`v2-write-mismatch:${asset.name}`);
  console.log(JSON.stringify({
    file: asset.name,
    rootMidi: asset.rootMidi,
    sourceSha256: sourceHash,
    v2Sha256: hash(output),
    bytes: output.length,
    channels: outputInfo.channels,
    sampleRate: outputInfo.sampleRate,
    bitsPerSample: outputInfo.bitsPerSample,
    frameCount: outputInfo.frameCount,
    durationSeconds: outputInfo.durationSeconds,
    frequencyHz: Number(frequency.toFixed(6)),
    tuningCents: Number(tuningCents.toFixed(6)),
    rmsDbfs: Number(measurement.rmsDbfs.toFixed(6)),
    peakDbfs: Number(fullFileMeasurement.peakDbfs.toFixed(6)),
    gain: Number(gain.toFixed(9)),
    limiterLookAheadSeconds: LIMITER_LOOK_AHEAD_SECONDS,
    limiterReleaseSeconds: LIMITER_RELEASE_SECONDS,
    saturatedSampleCount,
  }));
}
