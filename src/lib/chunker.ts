const OVERLAP_SIZE = 50;
const MAX_CHUNK_SIZE = 600;
const MIN_CHUNK_SIZE = 30;
const TARGET_CHUNK_SIZE = 400;

function splitOversizedUnit(text: string): string[] {
  const pieces: string[] = [];

  for (let index = 0; index < text.length; index += MAX_CHUNK_SIZE) {
    pieces.push(text.slice(index, index + MAX_CHUNK_SIZE).trim());
  }

  return pieces.filter(Boolean);
}

function splitBySentence(paragraph: string): string[] {
  const sentences = paragraph
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (sentence.length > MAX_CHUNK_SIZE) {
      if (current.trim()) {
        chunks.push(current.trim());
        current = "";
      }

      chunks.push(...splitOversizedUnit(sentence));
      continue;
    }

    const separator = current ? " " : "";

    if (
      current.length > 0 &&
      current.length + separator.length + sentence.length > MAX_CHUNK_SIZE
    ) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += `${separator}${sentence}`;
    }

    if (current.length >= TARGET_CHUNK_SIZE) {
      chunks.push(current.trim());
      current = "";
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

function addOverlap(chunks: string[]): string[] {
  return chunks.map((chunk, index) => {
    if (index === 0) return chunk;

    const previousChunk = chunks[index - 1];
    const overlap = previousChunk.slice(-OVERLAP_SIZE);

    return `${overlap} ${chunk}`;
  });
}

export function chunkText(text: string): string[] {
  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const paragraphs = normalized
    .split(/\n\n+/)
    .map((p) => p.replace(/\n/g, " ").trim())
    .filter(Boolean);

  const units: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph.length > MAX_CHUNK_SIZE) {
      units.push(...splitBySentence(paragraph));
    } else {
      units.push(paragraph);
    }
  }

  const chunks: string[] = [];
  let current = "";

  for (const unit of units) {
    if (unit.length > MAX_CHUNK_SIZE) {
      if (current.trim()) {
        chunks.push(current.trim());
        current = "";
      }

      chunks.push(...splitOversizedUnit(unit));
      continue;
    }

    const separator = current ? "\n\n" : "";

    if (
      current &&
      current.length + separator.length + unit.length > MAX_CHUNK_SIZE
    ) {
      chunks.push(current.trim());
      current = unit;
    } else {
      current += `${separator}${unit}`;
    }

    if (current.length >= TARGET_CHUNK_SIZE) {
      chunks.push(current.trim());
      current = "";
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  const filteredChunks = chunks.filter(
    (chunk) => chunk.trim().length >= MIN_CHUNK_SIZE
  );

  return addOverlap(filteredChunks).filter(
    (chunk) => chunk.trim().length >= MIN_CHUNK_SIZE
  );
}
