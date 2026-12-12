import e from "express";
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

  const noticeSummary = await summarizeNotice(data.text);

  const notice = await noticeModel.create({
    user: userId,
    title: title,
    fileName: noticeFile.originalname,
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

export async function getNotices(req, res) {
  const userId = req.user.id;

  const notices = await noticeModel.find({ user: userId });

  if (!notices) {
    return res.status(404).json({
      message: "No notices found for this user",
    });
  }

  res.status(200).json({
    message: "Notices retrieved successfully",
    notices,
  });
}

export async function getSummary(req, res) {
  const userId = req.user.id;
  const noticeId = req.params.noticeId;

  const notice = await noticeModel.findOne({ _id: noticeId, user: userId });

  if (!notice) {
    return res.status(404).json({
      message: "Notice not found",
    });
  }

  res.status(200).json({
    message: "Notice summary retrieved successfully",
    notice,
  });
}

export async function deleteNotice(req, res) {
  const userId = req.user.id;
  const noticeId = req.params.noticeId;

  const notice = await noticeModel.findOne({ _id: noticeId, user: userId });

  if (!notice) {
    return res.status(404).json({
      message: "Notice not found",
    });
  }

  await noticeModel.deleteOne({ _id: noticeId, user: userId });

  res.status(200).json({
    message: "Notice deleted successfully",
  });
}
