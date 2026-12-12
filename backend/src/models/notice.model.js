import mongoose from "mongoose";

const noticeSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "users",
    required: true,
  },
  fileUrl: {
    type: String,
    required: true,
  },

  fileName: {
    type: String,
    required: true,
  },

  fileType: String,

  extractedText: String,

  summary: {
    type: mongoose.Schema.Types.Mixed,
  },

  status: {
    type: String,
    enum: ["uploaded", "processing", "completed", "failed"],
    default: "uploaded",
  },
},{
    timestamps: true,
});

const noticeModel = mongoose.model("notices", noticeSchema);
export default noticeModel;
