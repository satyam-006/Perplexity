import chatModel from "../models/chat.model.js";
import noticeModel from "../models/notice.model.js";
import { generateChatTitle } from "../services/ai.service.js";
import { extractDocument } from "../services/documentExtraction.service.js";
import { summarizeNotice } from "../services/noticeSummarizer.service.js";
import { uploadFileToImageKit } from "../services/storage.service.js";

export async function uploadNotice(req, res) {
  const noticeFile = req.file;
  const userId = req.user.id;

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

  const data = await extractDocument(noticeFile);

  if (!data) {
    return res.status(500).json({
      message: "Failed to extract data from the notice",
    });
  }

  const uploadedFile = await uploadFileToImageKit(
    noticeFile.buffer,
    noticeFile.originalname,
  );

  const title = await generateChatTitle(data.text);

  await chatModel.create({
    user: userId,
    title: title,
  });

  const noticeSummary = await summarizeNotice(data.text);

  const notice = await noticeModel.create({
    user: userId,
    fileUrl: uploadedFile.url,
    fileType: data.fileType,
    extractedText: data.text,
    summary: noticeSummary,
  });

  res.status(200).json({
    message: "Notice uploaded successfully",
    notice,
  });
}
