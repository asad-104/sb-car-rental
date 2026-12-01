/**
 * Resizes a camera photo to at most 1600 px on its long side and re-encodes it as JPEG.
 * Drawing it on a canvas drops the EXIF data (location, phone model) and keeps uploads small on mobile data.
 * createImageBitmap applies the photo's own orientation, so portrait shots stay upright.
 */
export async function shrinkPhoto(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  if (file.type === "application/pdf") return file; // a scanned document stays as it is
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the photo"))), "image/jpeg", quality),
  );
}
