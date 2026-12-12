import type {
  UploadApiErrorResponse,
  UploadApiResponse,
} from "cloudinary";

import { cloudinary } from "../config/cloudinary.js";

export function uploadProductImage(
  buffer: Buffer
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "no9ta/products",
        resource_type: "image",
      },
      (
        error: UploadApiErrorResponse | undefined,
        result: UploadApiResponse | undefined
      ) => {
        if (error) {
          return reject(error);
        }

        if (!result) {
          return reject(
            new Error("Cloudinary upload returned no result")
          );
        }

        resolve(result);
      }
    );

    uploadStream.end(buffer);
  });
}
export async function deleteCloudinaryImage(
  publicId: string
): Promise<void> {
  await cloudinary.uploader.destroy(publicId);
}