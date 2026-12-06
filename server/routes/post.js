import express from "express";
import { randomUUID } from "crypto";

import upload from "../config/multer.js";
import Post from "../models/Post.js";
import authenticateJWT from "../middleware/authMiddleware.js";
import { uploadToS3, deleteFromS3 } from "../helpers/s3.js";

const router = express.Router();

router.post(
  "/create",
  authenticateJWT,
  upload.single("image"),
  async (req, res) => {
    let imageKey;

    try {
      const { description } = req.body;

      if (!req.file) {
        return res.status(400).json({
          message: "Image is required",
        });
      }

      const extension = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif",
      }[req.file.mimetype];

      imageKey = `posts/${req.user.id}/${randomUUID()}.${extension}`;

      await uploadToS3(req.file, imageKey);

      const post = await Post.create({
        description,
        image: imageKey,
        user: req.user.id,
      });

      return res.status(201).json({
        message: "Post created successfully",
        post,
      });
    } catch (error) {
      console.error("Post creation error:", error);

      // Clean up S3 if database creation fails
      if (imageKey) {
        await deleteFromS3(imageKey).catch(console.error);
      }

      return res.status(500).json({
        message: "Failed to create post",
      });
    }
  },
);

export default router;

// import express from "express";
// import upload from "../config/multer.js";
// import Post from "../models/Post.js";
// import authenticateJWT from "../middleware/authMiddleware.js";

// const router = express.Router();

// router.post(
//   "/create",
//   authenticateJWT,
//   upload.single("image"),
//   async (req, res) => {
//     try {
//       const { description } = req.body;

//       // Check that an image was uploaded
//       if (!req.file) {
//         return res.status(400).json({
//           message: "Image is required",
//         });
//       }

//       // Create post
//       const post = await Post.create({
//         description,
//         image: `/uploads/${req.file.filename}`,
//         user: req.user.id,
//       });

//       return res.status(201).json({
//         message: "Post created successfully",
//         post,
//       });
//     } catch (error) {
//       console.error("Post creation error:", error);

//       return res.status(500).json({
//         message: "Failed to create post",
//       });
//     }
//   },
// );

// export default router;
