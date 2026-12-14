import express from "express";
import mongoose from "mongoose";
import { randomUUID } from "crypto";

import authenticateJWT from "../middleware/authMiddleware.js";
import checkUser from "../middleware/checkUser.js";
import User from "../models/User.js";
import { addData } from "../helpers/functions.js";
import uploadAvatar from "../config/avatar.js";

import { uploadToS3, deleteFromS3 } from "../helpers/s3.js";
import { processAvatarImage } from "../helpers/avatarImageProcessing.js";

const router = express.Router();

router.put(
  "/:userId",
  authenticateJWT,
  checkUser,
  uploadAvatar.single("image"),
  async (req, res) => {
    const { userId } = req.params;
    const allowedValues = ["username", "website", "about"];

    let newAvatarKey;

    try {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({
          message: "Invalid user ID",
        });
      }

      const existingUser = await User.findById(userId);

      if (!existingUser) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      const oldAvatar = existingUser.avatar;

      let updatedUser = {};

      Object.entries(req.body).forEach(([key, value]) => {
        if (allowedValues.includes(key)) {
          addData(key, value, updatedUser);
        }
      });

      if (req.file) {
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        }[req.file.mimetype];

        const avatarFile = await processAvatarImage(req.file);

        newAvatarKey = `avatars/${userId}/${randomUUID()}.${extension}`;

        await uploadToS3(avatarFile, newAvatarKey);

        updatedUser.avatar = newAvatarKey;
      }

      if (Object.keys(updatedUser).length === 0) {
        return res.status(400).json({
          message: "No valid fields provided",
        });
      }

      const user = await User.findByIdAndUpdate(
        userId,
        { $set: updatedUser },
        { new: true, runValidators: true },
      ).select("-password");

      if (!user) {
        if (newAvatarKey) {
          await deleteFromS3(newAvatarKey).catch(console.error);
          newAvatarKey = null;
        }

        return res.status(404).json({
          message: "User not found",
        });
      }

      // Delete old S3 avatar after successful DB update
      if (
        newAvatarKey &&
        oldAvatar &&
        oldAvatar.startsWith(`avatars/${userId}/`)
      ) {
        await deleteFromS3(oldAvatar).catch((error) => {
          console.error("Could not delete previous avatar:", error);
        });
      }

      return res.status(200).json({
        message: "User was successfully updated",
        user,
      });
    } catch (error) {
      console.error("Avatar update error:", error);

      if (newAvatarKey) {
        await deleteFromS3(newAvatarKey).catch(console.error);
      }

      return res.status(500).json({
        message: "Failed to update user",
      });
    }
  },
);

export default router;
