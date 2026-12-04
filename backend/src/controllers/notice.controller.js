import { extractText } from "../services/textExtractionService.js";

export async function uploadNotice(req, res) {
  const noticeFile = req.file;

  const extractedText = await extractText(noticeFile.buffer);
    console.log(extractedText);

    res.status(200).json({
      message: "Notice uploaded successfully",
      summary: extractedText,
    });

  if (!noticeFile) {
    return res.status(400).json({
      message: "No file provided",
    });
  }
  
}