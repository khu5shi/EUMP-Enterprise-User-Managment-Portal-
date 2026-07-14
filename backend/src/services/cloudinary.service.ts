import cloudinary from '../config/cloudinary';
import { logger } from '../utils/logger';

interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
}

export const uploadToCloudinary = (fileBuffer: Buffer, folder: string): Promise<CloudinaryUploadResult> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder },
      (error, result) => {
        if (error) {
          logger.error("Cloudinary upload failed:", error);
          reject(error);
        } else if (result) {
          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        } else {
          reject(new Error("Cloudinary upload returned no result."));
        }
      }
    );
    uploadStream.end(fileBuffer);
  });
};

export const deleteFromCloudinary = async (publicId: string): Promise<void> => {
  if (!publicId) return;
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    logger.info(`Cloudinary deletion completed for publicId: ${publicId}`, result);
  } catch (error) {
    logger.error(`Cloudinary deletion failed for publicId: ${publicId}`, error);
    throw error;
  }
};
