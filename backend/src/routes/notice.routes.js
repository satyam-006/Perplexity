import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import { upload } from "../config/multer.js";
import { noticeValidator } from "../validators/notice.validation.js";
import { deleteNotice, getNotices, getSummary, uploadNotice } from "../controllers/notice.controller.js";

const noticeRouter = Router();

/**
 * @route POST /api/notices/upload
 * @desc Upload a notice file
 * @access Private
 * @body {notice: file}
 */

noticeRouter.post(
  "/upload",
  authUser,
  upload.single("notice"),
  noticeValidator,
  uploadNotice
);

/**
 * @route GET /api/notices/
 * @desc Get all notices of the user
 * @access Private
 */

noticeRouter.get("/", authUser, getNotices);

/**
 * @route GET /api/notices/:noticeId
 * @desc Get a specific notice by ID
 * @access Private
 */

noticeRouter.get("/:noticeId", authUser, getSummary);

/**
 * @route DELETE /api/notices/:noticeId
 * @desc Delete a specific notice by ID
 * @access Private
 */

noticeRouter.delete("/:noticeId", authUser, deleteNotice);

export default noticeRouter;
