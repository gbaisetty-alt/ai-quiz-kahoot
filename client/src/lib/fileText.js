import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

const MAX_CHARS = 30_000;
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PDF_PAGES = 60;

function tidy(text) {
  return String(text ?? '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_CHARS);
}

export async function extractTextFromFile(file) {
  if (file.size > MAX_BYTES) {
    throw new Error(`${file.name} is larger than 8 MB. Use a smaller file.`);
  }
  const name = file.name.toLowerCase();
  if (/\.(txt|md|markdown|csv|json)$/.test(name)) {
    const text = tidy(await file.text());
    if (!text) throw new Error(`${file.name} is empty.`);
    return text;
  }
  if (name.endsWith('.pdf')) return extractPdf(file);
  if (name.endsWith('.docx')) return extractDocx(file);
  if (name.endsWith('.pptx')) {
    throw new Error('PowerPoint is not supported yet. Export the slides as PDF.');
  }
  throw new Error('Unsupported file. Use PDF, DOCX, TXT, MD, CSV, or JSON.');
}

async function extractPdf(file) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await loadingTask.promise;
  try {
    if (doc.numPages > MAX_PDF_PAGES) {
      throw new Error(
        `${file.name} has ${doc.numPages} pages. Use a shorter file (up to ${MAX_PDF_PAGES} pages).`,
      );
    }
    let text = '';
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      text += `${content.items.map((item) => item.str ?? '').join(' ')}\n\n`;
      page.cleanup();
      if (text.length >= MAX_CHARS) break;
    }
    const tidyText = tidy(text);
    if (!tidyText) {
      throw new Error(
        `${file.name} has no selectable text (it may be a scan). Use a text PDF or DOCX.`,
      );
    }
    return tidyText;
  } finally {
    await loadingTask.destroy();
  }
}

async function extractDocx(file) {
  const mammothModule = await import('mammoth');
  const mammoth = mammothModule.default ?? mammothModule;
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  const text = tidy(value);
  if (!text) throw new Error(`${file.name} has no text inside.`);
  return text;
}
