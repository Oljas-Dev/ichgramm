import express from "express";
import User from "./../models/User.js";
import authenticateJWT from "../middleware/authMiddleware.js";
import { getImageUrl } from "../helpers/s3.js";

const router = express.Router();

router.get("/current", authenticateJWT, async (req, res) => {
  const userId = req.user.id;

  try {
    const user = await User.findOne({
      _id: userId,
    });

    const avatarUrl = post.user.avatar?.startsWith("avatars/")
      ? await getImageUrl(post.user.avatar)
      : null;

    const currentUser = {
      fullname: user.fullname,
      username: user.username,
      website: user.website,
      about: user.about,
      avatar: user.avatar,
      avatarUrl,
      createdAt: user.createdAt,
      _id: user._id,
    };

    return res.status(200).json(currentUser);
  } catch (err) {
    console.error("Error fetching user:", err);
    return res.status(500).json({
      message: "Failed to fetch user",
    });
  }
});

export default router;
