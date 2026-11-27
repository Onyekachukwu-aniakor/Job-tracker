// Reads the plain text out of an uploaded cover letter (PDF or DOCX), so it can
// fill the job's cover letter text. Returns null when there's no readable
// text (e.g. a scanned PDF, which is only images) or the file can't be parsed.
import mammoth from 'mammoth';
import { extractTextItems, getDocumentProxy } from 'unpdf';

const MAX_CHARS = 50_000; // same limit as the cover_letter field

/** Tidies extracted text: no trailing spaces, at most one blank line between paragraphs. */
function tidy(text) {
  const cleaned = text
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ') // non-breaking spaces
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned ? cleaned.slice(0, MAX_CHARS) : null;
}

// Normal line spacing: a low percentile, because letters with many short
// paragraphs have as many paragraph gaps as line gaps (a median would pick one).
const lowerQuartile = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 4)];
};

/**
 * Rebuilds a PDF page's paragraphs from text positions. PDFs only store
 * positioned text, so:
 * - items at the same height form a line;
 * - a gap between lines clearly bigger than usual starts a new paragraph;
 * - a line that ends well short of the longest line (a sign-off, an address)
 *   keeps its line break; other lines are wrapped text and are joined.
 */
function pageText(items) {
  const parts = items.filter((i) => i.str.trim() || i.str === ' ');
  if (!parts.length) return '';

  const lines = [];
  for (const item of parts) {
    const tolerance = Math.max(2, (item.fontSize || 10) * 0.4);
    let line = lines.find((l) => Math.abs(l.y - item.y) <= tolerance);
    if (!line) lines.push((line = { y: item.y, items: [] }));
    line.items.push(item);
  }
  lines.sort((a, b) => b.y - a.y); // top of the page first (origin is bottom-left)

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    let text = '';
    let end = null;
    for (const item of line.items) {
      const gap = end === null ? 0 : item.x - end;
      if (text && gap > (item.fontSize || 10) * 0.15 && !text.endsWith(' ') && !item.str.startsWith(' ')) text += ' ';
      text += item.str;
      end = item.x + item.width;
    }
    line.text = text.trim();
    line.left = line.items[0].x;
    line.right = end;
  }

  const gaps = lines.slice(1).map((l, i) => lines[i].y - l.y).filter((g) => g > 0);
  const lineGap = gaps.length ? lowerQuartile(gaps) : 0;
  const widest = Math.max(...lines.map((l) => l.right - l.left));

  let out = '';
  lines.forEach((line, i) => {
    if (i === 0) return void (out = line.text);
    const prev = lines[i - 1];
    const newParagraph = lineGap > 0 && prev.y - line.y > lineGap * 1.35;
    const prevEndedEarly = prev.right - prev.left < widest * 0.7;
    if (newParagraph) out += '\n\n';
    else if (prevEndedEarly) out += '\n';
    else if (out.endsWith('-') && /^[a-z]/.test(line.text)) out = out.slice(0, -1); // re-join a hyphenated word
    else out += ' ';
    out += line.text;
  });
  return out;
}

/**
 * @param {Uint8Array} bytes
 * @param {string} contentType 'application/pdf' or the DOCX type
 */
export async function extractCoverLetterText(bytes, contentType) {
  try {
    if (contentType === 'application/pdf') {
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const { items } = await extractTextItems(pdf);
      return tidy(items.map(pageText).filter(Boolean).join('\n\n'));
    }
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return tidy(value);
  } catch (err) {
    console.warn('Could not read text from cover letter file:', err?.message ?? err);
    return null;
  }
}
