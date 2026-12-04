import {Router} from "express";
import { authUser } from "../middlewares/auth.middleware";
import { upload } from "../config/multer";
import { noticeValidator } from "../validators/notice.validation";

const noticeRouter = Router();

noticeRouter.post("/upload",authUser,upload.single("notice"),noticeValidator,)

export default noticeRouter;