function clampFrame(value, length) {
  return Math.max(0, Math.min(length, Math.trunc(value)));
}

export function measurePcm16(samples, startFrame = 0, endFrame = samples.length) {
  const start = clampFrame(startFrame, samples.length);
  const end = clampFrame(endFrame, samples.length);
  if (end <= start) throw new Error("audio-analysis-window-empty");
  let sumSquares = 0;
  let peak = 0;
  for (let index = start; index < end; index += 1) {
    const normalized = samples[index] / 32768;
    sumSquares += normalized * normalized;
    peak = Math.max(peak, Math.abs(normalized));
  }
  const rms = Math.sqrt(sumSquares / (end - start));
  return {
    rms,
    peak,
    rmsDbfs: rms === 0 ? Number.NEGATIVE_INFINITY : 20 * Math.log10(rms),
    peakDbfs: peak === 0 ? Number.NEGATIVE_INFINITY : 20 * Math.log10(peak),
  };
}

export function normalizationGain(measurement, targetRmsDbfs, peakCeilingDbfs) {
  if (!Number.isFinite(measurement.rmsDbfs)) throw new Error("audio-rms-not-finite");
  const rmsGain = 10 ** ((targetRmsDbfs - measurement.rmsDbfs) / 20);
  const peakGain = measurement.peak === 0
    ? Number.POSITIVE_INFINITY
    : (10 ** (peakCeilingDbfs / 20)) / measurement.peak;
  return Math.min(rmsGain, peakGain);
}

export function applyGainToPcm16(samples, gain) {
  if (!Number.isFinite(gain) || gain < 0) throw new Error("audio-gain-invalid");
  return Int16Array.from(samples, (sample) =>
    Math.max(-32768, Math.min(32767, Math.round(sample * gain))));
}

export function applyGainWithLookaheadPeakLimiterToPcm16(
  samples,
  gain,
  sampleRate,
  peakCeilingDbfs,
  options = {},
) {
  const lookAheadSeconds = options.lookAheadSeconds ?? 0.005;
  const releaseSeconds = options.releaseSeconds ?? 0.05;
  if (!Number.isFinite(gain) || gain < 0) throw new Error("audio-gain-invalid");
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new Error("audio-sample-rate-invalid");
  if (!Number.isFinite(peakCeilingDbfs) || peakCeilingDbfs > 0) {
    throw new Error("audio-peak-ceiling-invalid");
  }
  if (!Number.isFinite(lookAheadSeconds) || lookAheadSeconds < 0
    || !Number.isFinite(releaseSeconds) || releaseSeconds <= 0) {
    throw new Error("audio-limiter-timing-invalid");
  }

  const ceiling = Math.min(32767, Math.floor(32768 * 10 ** (peakCeilingDbfs / 20)));
  const scaled = Float64Array.from(samples, (sample) => sample * gain);
  const requiredGain = Float64Array.from(scaled, (sample) => {
    const magnitude = Math.abs(sample);
    return magnitude <= ceiling || magnitude === 0 ? 1 : ceiling / magnitude;
  });
  const lookAheadFrames = Math.round(lookAheadSeconds * sampleRate);
  const futureMinimum = new Float64Array(samples.length);
  const queue = new Int32Array(samples.length);
  let queueStart = 0;
  let queueEnd = 0;

  function addToMinimumQueue(index) {
    while (queueEnd > queueStart && requiredGain[queue[queueEnd - 1]] >= requiredGain[index]) {
      queueEnd -= 1;
    }
    queue[queueEnd] = index;
    queueEnd += 1;
  }

  for (let index = 0; index < Math.min(samples.length, lookAheadFrames + 1); index += 1) {
    addToMinimumQueue(index);
  }
  for (let index = 0; index < samples.length; index += 1) {
    futureMinimum[index] = requiredGain[queue[queueStart]];
    if (queue[queueStart] === index) queueStart += 1;
    const next = index + lookAheadFrames + 1;
    if (next < samples.length) addToMinimumQueue(next);
  }

  const releaseFrames = Math.max(1, Math.round(releaseSeconds * sampleRate));
  const releaseStep = 1 / releaseFrames;
  let envelope = 1;
  return Int16Array.from(scaled, (sample, index) => {
    const target = futureMinimum[index];
    envelope = target < envelope ? target : Math.min(target, envelope + releaseStep);
    return Math.max(-ceiling, Math.min(ceiling, Math.round(sample * envelope)));
  });
}

export function estimateFundamentalHz(samples, sampleRate, options = {}) {
  const start = clampFrame(options.startFrame ?? 0, samples.length);
  const end = clampFrame(options.endFrame ?? samples.length, samples.length);
  const minHz = options.minHz ?? 80;
  const maxHz = options.maxHz ?? 1400;
  const threshold = options.threshold ?? 0.12;
  if (end - start < 1024 || minHz <= 0 || maxHz <= minHz) {
    throw new Error("pitch-analysis-configuration-invalid");
  }
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxTau = Math.min(end - start - 2, Math.ceil(sampleRate / minHz));
  const difference = new Float64Array(maxTau + 1);
  const cmnd = new Float64Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau += 1) {
    let sum = 0;
    for (let index = start; index < end - tau; index += 1) {
      const delta = samples[index] - samples[index + tau];
      sum += delta * delta;
    }
    difference[tau] = sum;
  }
  cmnd[0] = 1;
  let running = 0;
  let bestTau = minTau;
  for (let tau = 1; tau <= maxTau; tau += 1) {
    running += difference[tau];
    cmnd[tau] = running === 0 ? 1 : (difference[tau] * tau) / running;
    if (tau >= minTau && cmnd[tau] < cmnd[bestTau]) bestTau = tau;
  }
  let selectedTau = bestTau;
  for (let tau = minTau; tau < maxTau; tau += 1) {
    if (cmnd[tau] >= threshold) continue;
    while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) tau += 1;
    selectedTau = tau;
    break;
  }
  const left = cmnd[selectedTau - 1] || cmnd[selectedTau];
  const center = cmnd[selectedTau];
  const right = cmnd[selectedTau + 1] || center;
  const denominator = left - 2 * center + right;
  const refinedTau = denominator === 0
    ? selectedTau
    : selectedTau + (0.5 * (left - right)) / denominator;
  return sampleRate / refinedTau;
}
