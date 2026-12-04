import { PDFParse } from "pdf-parse";

export const extractText = async (buffer) => {
  try {
    const parser = new PDFParse({
      data: buffer,
    });

    const result = await parser.getText();

    await parser.destroy();

    return result.text;
  } catch (error) {
    console.error("PDF extraction error:", error);
    throw error;
  }
};
