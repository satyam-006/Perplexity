import ImageKit, { toFile } from "@imagekit/nodejs";

const client = new ImageKit({
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
});

export const uploadFileToImageKit = async (fileBuffer, fileName) => {
  try {
    const response = await client.files.upload({
      file: await toFile(Buffer.from(fileBuffer), "file"),
      fileName: fileName,
      folder: "notices",
    });
    return response;
  } catch (error) {
    console.error("Error uploading file to ImageKit:", error);
    throw error;
  }
};
