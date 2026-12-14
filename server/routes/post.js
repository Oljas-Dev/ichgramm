import { randomUUID } from "crypto";
import authenticateJWT from "../middleware/authMiddleware.js";
import { processPostImage } from "../helpers/imageProcessing.js";
import { uploadToS3, deleteFromS3 } from "../helpers/s3.js";
import upload from "../config/multer.js";
import Post from "../models/Post.js";
import router from "./updateUser.js";

router.post(
  "/create",
  authenticateJWT,
  upload.single("image"),
  async (req, res) => {
    const uploadedKeys = [];

    try {
      const { description } = req.body;

      if (!req.file) {
        return res.status(400).json({
          message: "Image is required",
        });
      }

      // Process original image
      const { thumbnail, fullImage } = await processPostImage(req.file.buffer);

      // Generate S3 keys
      const postId = randomUUID();
      const baseKey = `posts/${req.user.id}/${postId}`;

      const imageKeys = {
        full: `${baseKey}/full.webp`,
        thumbnail: `${baseKey}/thumbnail.webp`,
      };

      uploadedKeys.push(imageKeys.full, imageKeys.thumbnail);

      // Upload both versions
      uploadedKeys.push(imageKeys.full, imageKeys.thumbnail);

      const uploadResults = await Promise.allSettled([
        uploadToS3(fullImage, imageKeys.full, "image/webp"),
        uploadToS3(thumbnail, imageKeys.thumbnail, "image/webp"),
      ]);

      const failedUpload = uploadResults.find(
        (result) => result.status === "rejected",
      );

      if (failedUpload) {
        throw failedUpload.reason;
      }

      // Create database document
      const post = await Post.create({
        description,
        image: imageKeys,
        user: req.user.id,
      });

      return res.status(201).json({
        message: "Post created successfully",
        post,
      });
    } catch (error) {
      console.error("Post creation error:", error);

      // Clean up uploaded S3 objects
      await Promise.allSettled(uploadedKeys.map((key) => deleteFromS3(key)));

      return res.status(500).json({
        message: "Failed to create post",
      });
    }
  },
);

export default router;

// import express from "express";
// import { randomUUID } from "crypto";

// import upload from "../config/multer.js";
// import Post from "../models/Post.js";
// import authenticateJWT from "../middleware/authMiddleware.js";
// import { uploadToS3, deleteFromS3 } from "../helpers/s3.js";

// const router = express.Router();

// router.post(
//   "/create",
//   authenticateJWT,
//   upload.single("image"),
//   async (req, res) => {
//     let imageKey;

//     try {
//       const { description } = req.body;

//       if (!req.file) {
//         return res.status(400).json({
//           message: "Image is required",
//         });
//       }

//       const extension = {
//         "image/jpeg": "jpg",
//         "image/png": "png",
//         "image/webp": "webp",
//       }[req.file.mimetype];

//       imageKey = `posts/${req.user.id}/${randomUUID()}.${extension}`;

//       await uploadToS3(req.file, imageKey);

//       const post = await Post.create({
//         description,
//         image: imageKey,
//         user: req.user.id,
//       });

//       return res.status(201).json({
//         message: "Post created successfully",
//         post,
//       });
//     } catch (error) {
//       console.error("Post creation error:", error);

//       // Clean up S3 if database creation fails
//       if (imageKey) {
//         await deleteFromS3(imageKey).catch(console.error);
//       }

//       return res.status(500).json({
//         message: "Failed to create post",
//       });
//     }
//   },
// );

// export default router;
