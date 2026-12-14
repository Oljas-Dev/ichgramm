import sharp from "sharp";

export const processPostImage = async (buffer) => {
  const [thumbnail, fullImage] = await Promise.all([
    sharp(buffer)
      .rotate()
      .resize({
        width: 400,
        height: 400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 75 })
      .toBuffer(),

    sharp(buffer)
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer(),
  ]);

  return {
    thumbnail,
    fullImage,
  };
};
