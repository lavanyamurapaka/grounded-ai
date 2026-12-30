import mammoth from 'mammoth';
import type { ExtractionStatus } from '../src/types/compliance.ts';

export interface ExtractedPassage {
  pageNumber: number | null;
  sectionHeading: string | null;
  content: string;
  charOffset: number;
}

export interface ParsedDocument {
  extractionStatus: ExtractionStatus;
  extractionNote: string | null;
  pageCount: number | null;
  versionDate: string | null;
  passages: ExtractedPassage[];
}

function detectVersionDate(text: string): string | null {
  const isoMatch = text.match(/(?:last updated|updated|date|version date|effective)[:\s]+(\d{4}-\d{2}-\d{2})/i);
  if (isoMatch) return isoMatch[1];
  const anyIso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (anyIso) return anyIso[1];
  return null;
}

function isHeadingLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 140) return false;
  if (/^#{1,4}\s+\S+/.test(trimmed)) return true;
  if (/^\d+(?:\.\d+){0,2}\.?\s+[A-Z][^\n]{2,100}$/.test(trimmed)) return true;
  if (/^(?:Section|Chapter|Appendix)\s+\w+[:.\s]+/i.test(trimmed)) return true;
  return false;
}

function cleanHeading(line: string): string {
  return line.replace(/^#{1,4}\s+/, '').trim();
}

function splitLongText(text: string, maxChars = 1100): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (!current) {
      current = para;
    } else if (current.length + 2 + para.length <= maxChars) {
      current = `${current}\n\n${para}`;
    } else {
      chunks.push(current);
      current = para;
    }

    while (current.length > maxChars * 1.35) {
      // Split on sentence boundary where possible
      const slice = current.slice(0, maxChars);
      const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('.\n'));
      const cut = lastPeriod > maxChars * 0.45 ? lastPeriod + 1 : maxChars;
      chunks.push(current.slice(0, cut).trim());
      current = current.slice(cut).trim();
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export function chunkStructuredText(text: string, fixedPageNumber: number | null): ExtractedPassage[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const passages: ExtractedPassage[] = [];
  let currentHeading: string | null = null;
  let buffer: string[] = [];
  let offset = 0;

  const flush = () => {
    const raw = buffer.join('\n').trim();
    if (raw.length >= 20) {
      const pieces = splitLongText(raw);
      for (const piece of pieces) {
        const idx = text.indexOf(piece.slice(0, 40), Math.max(0, offset - 40));
        const charOffset = idx >= 0 ? idx : offset;
        passages.push({
          pageNumber: fixedPageNumber,
          sectionHeading: currentHeading,
          content: piece,
          charOffset,
        });
        offset = charOffset + piece.length;
      }
    }
    buffer = [];
  };

  for (const line of lines) {
    if (isHeadingLine(line)) {
      flush();
      currentHeading = cleanHeading(line);
      buffer.push(line.trim());
    } else {
      buffer.push(line);
    }
  }
  flush();

  return passages;
}

export function parsePlainTextDocument(text: string): ParsedDocument {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      extractionStatus: 'failed',
      extractionNote: 'The uploaded text file is empty.',
      pageCount: null,
      versionDate: null,
      passages: [],
    };
  }

  // Respect explicit form-feed page breaks if present; do NOT invent page numbers otherwise
  const hasFormFeed = trimmed.includes('\f');
  const passages: ExtractedPassage[] = [];

  if (hasFormFeed) {
    const pages = trimmed.split('\f');
    pages.forEach((pageContent, idx) => {
      const pagePassages = chunkStructuredText(pageContent, idx + 1);
      passages.push(...pagePassages);
    });
    return {
      extractionStatus: passages.length > 0 ? 'processed' : 'failed',
      extractionNote: passages.length > 0 ? `Extracted ${passages.length} passages across ${pages.length} page(s).` : 'No extractable text found.',
      pageCount: pages.length,
      versionDate: detectVersionDate(trimmed),
      passages,
    };
  }

  const structured = chunkStructuredText(trimmed, null);
  return {
    extractionStatus: structured.length > 0 ? 'processed' : 'failed',
    extractionNote:
      structured.length > 0
        ? `Extracted ${structured.length} structured section passage(s). Plain text files do not carry physical page numbers.`
        : 'File contained insufficient text to segment.',
    pageCount: null,
    versionDate: detectVersionDate(trimmed),
    passages: structured,
  };
}

export async function parseDocxDocument(buffer: Buffer): Promise<ParsedDocument> {
  try {
    const htmlResult = await mammoth.convertToHtml({ buffer });
    const rawResult = await mammoth.extractRawText({ buffer });
    const rawText = (rawResult.value || '').trim();

    if (rawText.length < 15) {
      return {
        extractionStatus: 'ocr_needed',
        extractionNote: 'DOCX document contained little or no extractable text. If it embeds scanned images, OCR is required before compliance verification.',
        pageCount: null,
        versionDate: null,
        passages: [],
      };
    }

    // Parse simple heading markers from Mammoth HTML output safely using regex on trusted mammoth tags
    const html = htmlResult.value || '';
    const withMarkers = html
      .replace(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, _lvl, inner) => {
        const clean = String(inner).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return `\n\n## ${clean}\n`;
      })
      .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => {
        const clean = String(inner).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return `${clean}\n\n`;
      })
      .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => {
        const clean = String(inner).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return `- ${clean}\n`;
      })
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    const source = withMarkers.trim().length >= rawText.length * 0.6 ? withMarkers : rawText;
    const passages = chunkStructuredText(source, null);

    return {
      extractionStatus: passages.length > 0 ? 'processed' : 'ocr_needed',
      extractionNote:
        passages.length > 0
          ? `Extracted ${passages.length} passage(s) from DOCX structure. Word documents do not carry fixed physical page numbers.`
          : 'No structured text could be extracted; OCR may be required.',
      pageCount: null,
      versionDate: detectVersionDate(rawText),
      passages,
    };
  } catch (err) {
    return {
      extractionStatus: 'failed',
      extractionNote: `DOCX extraction error: ${err instanceof Error ? err.message : 'Unable to parse file.'}`,
      pageCount: null,
      versionDate: null,
      passages: [],
    };
  }
}

export async function parsePdfDocument(buffer: Buffer): Promise<ParsedDocument> {
  try {
    // Use legacy build for reliable Node.js runtime extraction without DOM Canvas dependency
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });

    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const passages: ExtractedPassage[] = [];
    let totalTextChars = 0;
    let combinedSample = '';

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let lineBuf = '';

      for (const item of content.items) {
        if ('str' in item && typeof item.str === 'string') {
          lineBuf += item.str;
          if (item.hasEOL) {
            lines.push(lineBuf.trim());
            lineBuf = '';
          } else {
            lineBuf += ' ';
          }
        }
      }
      if (lineBuf.trim()) lines.push(lineBuf.trim());

      const pageText = lines.filter(Boolean).join('\n').trim();
      totalTextChars += pageText.length;
      if (pageNum <= 2) combinedSample += `\n${pageText}`;

      if (pageText.length >= 15) {
        const pagePassages = chunkStructuredText(pageText, pageNum);
        passages.push(...pagePassages);
      }
    }

    await loadingTask.destroy();

    if (totalTextChars < 30 || passages.length === 0) {
      return {
        extractionStatus: 'ocr_needed',
        extractionNote: `PDF has ${totalPages} page(s) but virtually no embedded text (${totalTextChars} chars). This appears to be a scanned or image-based PDF — OCR is required before compliance analysis.`,
        pageCount: totalPages,
        versionDate: null,
        passages: [],
      };
    }

    return {
      extractionStatus: 'processed',
      extractionNote: `Extracted ${passages.length} passage(s) from ${totalPages} PDF page(s) preserving exact page numbers.`,
      pageCount: totalPages,
      versionDate: detectVersionDate(combinedSample),
      passages,
    };
  } catch (err) {
    return {
      extractionStatus: 'failed',
      extractionNote: `PDF parsing failed: ${err instanceof Error ? err.message : 'Unable to read PDF file.'}`,
      pageCount: null,
      versionDate: null,
      passages: [],
    };
  }
}

export async function parseUploadedDocument(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<ParsedDocument> {
  const lower = originalName.toLowerCase();
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    return parsePdfDocument(buffer);
  }
  if (
    lower.endsWith('.docx') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return parseDocxDocument(buffer);
  }
  if (
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.json') ||
    lower.endsWith('.yaml') ||
    lower.endsWith('.yml') ||
    mimeType.startsWith('text/')
  ) {
    return parsePlainTextDocument(buffer.toString('utf-8'));
  }

  return {
    extractionStatus: 'failed',
    extractionNote: `Unsupported file type for "${originalName}". Upload PDF, DOCX, TXT, MD, JSON, or YAML files.`,
    pageCount: null,
    versionDate: null,
    passages: [],
  };
}
