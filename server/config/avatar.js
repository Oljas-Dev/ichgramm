import multer from "multer";

const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const uploadAvatar = multer({
  storage: multer.memoryStorage(),

  fileFilter: (req, file, cb) => {
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, WebP and GIF images are allowed"));
    }
  },

  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

export default uploadAvatar;
