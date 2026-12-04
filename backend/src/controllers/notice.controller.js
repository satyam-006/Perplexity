export async function summarizeNotice(req, res) {
  const noticeFile = req.file;
    console.log(noticeFile)

  if (!noticeFile) {
    return res.status(400).json({
      message: "No file provided",
    });
  }
  
}