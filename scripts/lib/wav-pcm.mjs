function asBuffer(bytes) {
  if (Buffer.isBuffer(bytes)) return bytes;
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function findChunks(buffer) {
  const chunks = new Map();
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;
    if (dataOffset + size > buffer.length) throw new Error(`wav-chunk-truncated:${id}`);
    if (!chunks.has(id)) chunks.set(id, { offset: dataOffset, size });
    offset = dataOffset + size + (size % 2);
  }
  return chunks;
}

export function readPcm16Wav(bytes) {
  const buffer = asBuffer(bytes);
  if (buffer.length < 12 || buffer.toString("ascii", 0, 4) !== "RIFF"
    || buffer.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("wav-riff-header-invalid");
  }
  const chunks = findChunks(buffer);
  const format = chunks.get("fmt ");
  const data = chunks.get("data");
  if (!format || format.size < 16) throw new Error("wav-format-chunk-missing");
  if (!data) throw new Error("wav-data-chunk-missing");
  const audioFormat = buffer.readUInt16LE(format.offset);
  const channels = buffer.readUInt16LE(format.offset + 2);
  const sampleRate = buffer.readUInt32LE(format.offset + 4);
  const blockAlign = buffer.readUInt16LE(format.offset + 12);
  const bitsPerSample = buffer.readUInt16LE(format.offset + 14);
  if (audioFormat !== 1 || bitsPerSample !== 16) throw new Error("wav-source-must-be-pcm16");
  if (blockAlign !== channels * 2 || data.size % blockAlign !== 0) {
    throw new Error("wav-frame-layout-invalid");
  }
  const sampleCount = data.size / 2;
  const samples = new Int16Array(sampleCount);
  for (let index = 0; index < sampleCount; index += 1) {
    samples[index] = buffer.readInt16LE(data.offset + index * 2);
  }
  const frameCount = data.size / blockAlign;
  return {
    audioFormat,
    channels,
    sampleRate,
    bitsPerSample,
    blockAlign,
    frameCount,
    durationSeconds: frameCount / sampleRate,
    samples,
  };
}

export function writeMonoPcm16Wav(samples, sampleRate = 44100) {
  const dataBytes = samples.length * 2;
  const output = Buffer.alloc(44 + dataBytes);
  output.write("RIFF", 0, "ascii");
  output.writeUInt32LE(output.length - 8, 4);
  output.write("WAVE", 8, "ascii");
  output.write("fmt ", 12, "ascii");
  output.writeUInt32LE(16, 16);
  output.writeUInt16LE(1, 20);
  output.writeUInt16LE(1, 22);
  output.writeUInt32LE(sampleRate, 24);
  output.writeUInt32LE(sampleRate * 2, 28);
  output.writeUInt16LE(2, 32);
  output.writeUInt16LE(16, 34);
  output.write("data", 36, "ascii");
  output.writeUInt32LE(dataBytes, 40);
  for (let index = 0; index < samples.length; index += 1) {
    output.writeInt16LE(samples[index], 44 + index * 2);
  }
  return output;
}

function clampInt16(value) {
  return Math.max(-32768, Math.min(32767, value));
}

export function convertStereoPcm16ToMonoWav(bytes, frameCount) {
  const source = readPcm16Wav(bytes);
  if (source.channels !== 2) throw new Error("wav-source-must-be-stereo");
  if (source.sampleRate !== 44100) throw new Error("wav-source-must-be-44100hz");
  if (!Number.isInteger(frameCount) || frameCount <= 0) throw new Error("wav-frame-count-invalid");
  if (source.frameCount < frameCount) throw new Error("wav-source-too-short");
  const mono = new Int16Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    const left = source.samples[frame * 2];
    const right = source.samples[frame * 2 + 1];
    mono[frame] = clampInt16(Math.round((left + right) / 2));
  }
  return writeMonoPcm16Wav(mono, source.sampleRate);
}
