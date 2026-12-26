export const DEFAULT_CHUNK_SIZE = 1000;
export const DEFAULT_CHUNK_OVERLAP = 150;

// Clean messy PDF text: fix line endings, collapse spaces and blank lines
export function normalizePdfText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Split text into overlapping chunks, preferring to cut at a line end, sentence or space
export function chunkText(
  text,
  { chunkSize = DEFAULT_CHUNK_SIZE, overlap = DEFAULT_CHUNK_OVERLAP } = {},
) {
  if (overlap >= chunkSize) {
    throw new Error("overlap must be smaller than chunkSize");
  }

  const clean = normalizePdfText(text);
  const chunks = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);

    // If this is not the last piece, try to cut at a natural break
    if (end < clean.length) {
      const windowText = clean.slice(start, end);
      const lastBreak = Math.max(
        windowText.lastIndexOf("\n"),
        windowText.lastIndexOf(". "),
        windowText.lastIndexOf(" "),
      );
      if (lastBreak > chunkSize * 0.5) {
        end = start + lastBreak + 1;
      }
    }

    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);

    if (end >= clean.length) break;
    start = end - overlap; // step back to create the overlap

    // move forward to the next space so a chunk never starts in the middle of a word
    const nextSpace = clean.indexOf(" ", start);
    if (nextSpace !== -1 && nextSpace < end) {
      start = nextSpace + 1;
    }
  }

  return chunks;
}
