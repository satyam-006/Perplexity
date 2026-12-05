
export const formatExtractedText = (rawText = "") => {
  if (typeof rawText !== "string") {
    throw new TypeError("rawText must be a string");
  }

  return rawText
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+/g, " ")
    // Join words split by a hyphen at a line break.
    .replace(/([A-Za-z])-\s*\n\s*([A-Za-z])/g, "$1$2")
    // Remove spaces around line breaks.
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    // Limit excessive blank lines.
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};
