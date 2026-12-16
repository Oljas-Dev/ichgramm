import sharp from "sharp";

export const processAvatarImage = async (buffer) => {
  const avatar = await sharp(buffer)
    .rotate()
    .resize({
      width: 400,
      height: 400,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp()
    .webp({ quality: 80 })
    .toBuffer();

  return avatar;
};
