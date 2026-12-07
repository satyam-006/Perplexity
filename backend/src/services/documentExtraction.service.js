import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import { createWorker } from "tesseract.js";
import sharp from "sharp";

import { formatExtractedText } from "./textFormatter.service.js";

const DEFAULTS = {
  language: "eng",
  renderScale: 2.5,
  minNativeChars: 30,
  minOcrConfidence: 55,
  maxPages: 100,
  maxFileSize: 15 * 1024 * 1024,
};

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/tiff",
  "image/bmp",
]);

const PDF_TYPES = new Set(["application/pdf"]);

const getExtension = (filename = "") =>
  filename.split(".").pop()?.toLowerCase() || "";

const detectFileType = (file) => {
  const buffer = file.buffer;
  const mime = file.mimetype?.toLowerCase();
  const extension = getExtension(file.originalname || file.filename);

  // Check the PDF signature instead of trusting only the MIME type.
  if (buffer.subarray(0, 5).toString() === "%PDF-") {
    return "pdf";
  }

  if (PDF_TYPES.has(mime) || extension === "pdf") {
    return "pdf";
  }

  if (
    IMAGE_TYPES.has(mime) ||
    ["jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp"].includes(extension)
  ) {
    return "image";
  }

  throw new Error("Unsupported file. Upload a PDF or supported image.");
};

const validateFile = (file, options) => {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    throw new Error("A valid file buffer is required.");
  }

  if (!file.buffer.length) {
    throw new Error("Uploaded file is empty.");
  }

  if (file.buffer.length > options.maxFileSize) {
    throw new Error(
      `File is too large. Maximum allowed size is ${
        options.maxFileSize / (1024 * 1024)
      } MB.`,
    );
  }
};

// Arrange PDF text items approximately from top to bottom,
// then left to right. This is a heuristic, not full layout reconstruction.
const arrangePdfText = (items) => {
  const textItems = items
    .filter((item) => item.str?.trim())
    .map((item) => ({
      text: item.str.trim(),
      x: item.transform?.[4] ?? 0,
      y: item.transform?.[5] ?? 0,
      height: Math.abs(item.height || item.transform?.[3] || 10),
    }));

  if (!textItems.length) return "";

  textItems.sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3) return b.y - a.y;
    return a.x - b.x;
  });

  const lines = [];

  for (const item of textItems) {
    let line = lines.find(
      (existing) =>
        Math.abs(existing.y - item.y) <=
        Math.max(2, Math.min(item.height, existing.height) * 0.35),
    );

    if (!line) {
      line = {
        y: item.y,
        height: item.height,
        items: [],
      };
      lines.push(line);
    }

    line.items.push(item);
  }

  lines.sort((a, b) => b.y - a.y);

  return lines
    .map((line) =>
      line.items
        .sort((a, b) => a.x - b.x)
        .map((item) => item.text)
        .join(" "),
    )
    .join("\n");
};

// Prepare image before OCR.
const prepareImage = async (buffer) => {
  return sharp(buffer, { limitInputPixels: 100_000_000 })
    .rotate()
    .flatten({ background: "#ffffff" })
    .grayscale()
    .normalize()
    .resize({
      width: 2600,
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
};

const runOCR = async (worker, imageBuffer) => {
  const result = await worker.recognize(imageBuffer);

  return {
    text: result.data.text || "",
    confidence: Number(result.data.confidence || 0),
  };
};

const renderPdfPage = async (page, scale) => {
  const viewport = page.getViewport({ scale });

  const canvas = createCanvas(
    Math.ceil(viewport.width),
    Math.ceil(viewport.height),
  );

  const context = canvas.getContext("2d");

  await page.render({
    canvasContext: context,
    viewport,
  }).promise;

  return canvas.toBuffer("image/png");
};

const makePageResult = ({ pageNumber, method, text, confidence = null }) => ({
  pageNumber,
  method,
  text: text.trim(),
  characters: text.trim().length,
  words: text.trim() ? text.trim().split(/\s+/).length : 0,
  confidence,
  isEmpty: !text.trim(),
});

const extractImage = async (buffer, worker) => {
  const preparedImage = await prepareImage(buffer);
  const ocr = await runOCR(worker, preparedImage);

  return {
    rawText: ocr.text.trim(),
    validation: {
      documentType: "image",
      totalPages: 1,
      extractionMethod: "OCR",
      characters: ocr.text.trim().length,
      words: ocr.text.trim() ? ocr.text.trim().split(/\s+/).length : 0,
      averageOcrConfidence: ocr.confidence,
      pageStats: [
        makePageResult({
          pageNumber: 1,
          method: "OCR",
          text: ocr.text,
          confidence: ocr.confidence,
        }),
      ],
      warnings: [],
    },
  };
};


const extractPdf = async (buffer, worker, options) => {
  let loadingTask;
  let pdf;

  const pageResults = [];
  const warnings = [];

  try {
    loadingTask = getDocument({
      data: new Uint8Array(buffer),
    });

    pdf = await loadingTask.promise;

    if (pdf.numPages > options.maxPages) {
      throw new Error(
        `PDF has ${pdf.numPages} pages. Maximum allowed is ${options.maxPages}.`
      );
    }

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);

      try {
        const content = await page.getTextContent();
        const nativeText = arrangePdfText(content.items || []);

        let pageText = nativeText;
        let method = "PDF_TEXT";
        let confidence = null;

        // Use OCR when native PDF text is insufficient.
        if (nativeText.trim().length < options.minNativeChars) {
          const pageImage = await renderPdfPage(
            page,
            options.renderScale
          );

          const preparedImage = await prepareImage(pageImage);
          const ocr = await runOCR(worker, preparedImage);

          if (ocr.text.trim().length > nativeText.trim().length) {
            pageText = ocr.text;
            method = "OCR";
            confidence = ocr.confidence;
          } else if (nativeText.trim()) {
            warnings.push(
              `Page ${pageNumber}: OCR did not produce more text; native PDF text was retained.`
            );
          } else {
            pageText = ocr.text;
            method = "OCR";
            confidence = ocr.confidence;
          }
        }

        if (!pageText.trim()) {
          warnings.push(
            `Page ${pageNumber}: no text could be extracted.`
          );
        }

        if (
          method === "OCR" &&
          confidence < options.minOcrConfidence
        ) {
          warnings.push(
            `Page ${pageNumber}: OCR confidence is low (${confidence.toFixed(1)}%).`
          );
        }

        pageResults.push(
          makePageResult({
            pageNumber,
            method,
            text: pageText,
            confidence,
          })
        );

      } finally {
        page.cleanup();
      }
    }

    const rawText = pageResults
      .map(
        (page) => `--- PAGE ${page.pageNumber} ---\n${page.text}`
      )
      .join("\n\n");

    const ocrPages = pageResults.filter(
      (p) => p.method === "OCR"
    ).length;

    const pdfTextPages = pageResults.filter(
      (p) => p.method === "PDF_TEXT"
    ).length;

    const confidenceValues = pageResults
      .filter((p) => p.confidence !== null)
      .map((p) => p.confidence);

    return {
      rawText,
      validation: {
        documentType: "pdf",
        totalPages: pdf.numPages,

        extractionMethod:
          ocrPages > 0 && pdfTextPages > 0
            ? "HYBRID"
            : ocrPages > 0
              ? "OCR"
              : "PDF_TEXT",

        pdfTextPages,
        ocrPages,

        emptyPages: pageResults
          .filter((p) => p.isEmpty)
          .map((p) => p.pageNumber),

        characters: rawText.length,

        words: rawText.trim()
          ? rawText.trim().split(/\s+/).length
          : 0,

        averageOcrConfidence: confidenceValues.length
          ? Number(
              (
                confidenceValues.reduce(
                  (sum, value) => sum + value,
                  0
                ) / confidenceValues.length
              ).toFixed(1)
            )
          : null,

        pageStats: pageResults,
        warnings,
      },
    };

  } finally {
    // IMPORTANT:
    // Destroy the loading task, NOT the PDF document proxy.
    if (loadingTask) {
      await loadingTask.destroy();
    }
  }
};


/**
 * Main public service.
 *
 * Accepts:
 *   extractDocument(req.file)
 *   extractDocument({ buffer, mimetype, originalname })
 *
 * Options:
 *   language: "eng" or "eng+hin"
 *   maxPages: maximum PDF pages
 *   maxFileSize: maximum upload size in bytes
 */
export const extractDocument = async (file, customOptions = {}) => {
  const options = {
    ...DEFAULTS,
    ...customOptions,
  };

  validateFile(file, options);

  const fileType = detectFileType(file);

  // One worker is reused for all OCR pages in this document.
  const worker = await createWorker(options.language);

  try {
    let result;

    if (fileType === "image") {
      result = await extractImage(file.buffer, worker);
    } else {
      result = await extractPdf(file.buffer, worker, options);
    }

    const formattedText = formatExtractedText(result.rawText);

    const warnings = [...result.validation.warnings];

    if (!formattedText) {
      warnings.push("No readable text was extracted from this document.");
    }

    return {
      success: Boolean(formattedText),
      fileType,
      rawText: result.rawText,
      text: formattedText,
      validation: {
        ...result.validation,
        formattedCharacters: formattedText.length,
        formattedWords: formattedText ? formattedText.split(/\s+/).length : 0,
        warnings,
      },
    };
  } finally {
    await worker.terminate();
  }
};
