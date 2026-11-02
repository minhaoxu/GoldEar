import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const outputDir = path.join(repoRoot, "public", "audio", "piano-demo");

const approvedSamples = [
  {
    index: 28,
    rootMidi: 48,
    sha256: "2860ed35618ee617fe8be838bc7057199a93853784bcabb02ef305fbcfdb9538",
  },
  {
    index: 34,
    rootMidi: 54,
    sha256: "14c82e01a63ea7e0644de60987f7d9728aadd5feb93ca49a087aae0d3321ca34",
  },
  {
    index: 40,
    rootMidi: 60,
    sha256: "a404a15f3264ce0cc9c947980034b41919bf78ba60162d85d5ab6e33fb31505d",
  },
  {
    index: 46,
    rootMidi: 66,
    sha256: "e0222b1140f411e94806c42d57d616eabdaec1f2530f90f74aa86026ec9c976c",
  },
  {
    index: 52,
    rootMidi: 72,
    sha256: "fdeb2ea3a20e83f930af2ea0889928ef93227335fc545b6c5909d18703eda98f",
  },
  {
    index: 58,
    rootMidi: 78,
    sha256: "1031a44d4d5ded924866777cb7c9beadeaf7aa363ac1294e6249f0b8a9e28694",
  },
  {
    index: 64,
    rootMidi: 84,
    sha256: "189daaf50b8c77427315bd25b6f8d3dd9f6d2ba4d6020a393b173367217dd4fb",
  },
];

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

for (const sample of approvedSamples) {
  const sourcePath = path.join(repoRoot, "resource", "piano", `tone (${sample.index}).wav`);
  const outputPath = path.join(outputDir, `tone-${sample.index}.wav`);

  const bytes = await readFile(sourcePath).catch((error) => {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      throw new Error(`missing source file: ${sourcePath}`);
    }
    throw error;
  });

  const sourceHash = sha256(bytes);
  if (sourceHash !== sample.sha256) {
    throw new Error(
      `source SHA mismatch for ${sourcePath}: expected ${sample.sha256}, got ${sourceHash}`,
    );
  }

  await mkdir(outputDir, { recursive: true });
  await writeFile(outputPath, bytes);

  const writtenBytes = await readFile(outputPath);
  const writtenHash = sha256(writtenBytes);
  if (writtenHash !== sample.sha256) {
    throw new Error(
      `copied SHA mismatch for ${outputPath}: expected ${sample.sha256}, got ${writtenHash}`,
    );
  }

  console.log(
    [
      `index=${sample.index}`,
      `rootMidi=${sample.rootMidi}`,
      `source=${path.relative(repoRoot, sourcePath)}`,
      `output=${path.relative(repoRoot, outputPath)}`,
      `sha256=${writtenHash}`,
    ].join(" "),
  );
}
