import { extractDocument } from "../services/documentExtraction.service.js";
import { summarizeNotice } from "../services/noticeSummarizer.service.js";

export async function uploadNotice(req, res) {
  const noticeFile = req.file;
  const userId = req.user.id;

  const data = await extractDocument(noticeFile);

  if (!noticeFile) {
    return res.status(400).json({
      message: "No file provided",
    });
  }

  if (!userId) {
    return res.status(401).json({
      message: "User not authenticated",
    });
  }

  if (!data) {
    return res.status(500).json({
      message: "Failed to extract data from the notice",
    });
  }

  const noticeSummary = await summarizeNotice(data.text);

  res.status(200).json({
    message: "Notice uploaded successfully",
    data: data,
    summary: noticeSummary,
  });
}
