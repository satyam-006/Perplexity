import { extractDocument } from "../services/documentExtractionService.js";

export async function uploadNotice(req, res) {
  const noticeFile = req.file;

  const data = await extractDocument(noticeFile);
    

    res.status(200).json({
      message: "Notice uploaded successfully",
      data: data,
    });

  if (!noticeFile) {
    return res.status(400).json({
      message: "No file provided",
    });
  }
  
}