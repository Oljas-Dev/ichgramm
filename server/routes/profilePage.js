import express from "express";
import Post from "../models/Post.js";
import User from "../models/User.js";
import Follow from "../models/Follow.js";
import { getImageUrl } from "../helpers/s3.js";

const router = express.Router();

router.get("/:userId", async (req, res) => {
  const { userId } = req.params;

  try {
    if (!userId) {
      return res.status(400).json({
        message: "Did not find user",
      });
    }

    const myPosts = await Post.find({ user: userId }).sort({
      createdAt: -1,
    });

    const profileData = await User.findById(userId).select("-password -email");

    if (!profileData) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const [followers, followed] = await Promise.all([
      Follow.find({ following: userId }).select("following"),
      Follow.find({ follower: userId }).select("follower"),
    ]);

    const avatarUrl = profileData.avatar?.startsWith("avatars/")
      ? await getImageUrl(profileData.avatar)
      : null;

    const profilePosts = await Promise.all(
      myPosts.map(async (post) => {
        // Support both old and new image structures
        const fullImageKey =
          typeof post.image === "string" ? post.image : post.image?.full;

        const thumbnailKey =
          typeof post.image === "string" ? post.image : post.image?.thumbnail;

        const [imageUrl, thumbnailUrl] = await Promise.all([
          fullImageKey?.startsWith("posts/") ? getImageUrl(fullImageKey) : null,

          thumbnailKey?.startsWith("posts/") ? getImageUrl(thumbnailKey) : null,
        ]);

        return {
          ...post.toObject(),
          imageUrl,
          thumbnailUrl,
        };
      }),
    );

    const accumulatedData = {
      profilePosts,
      profileData: {
        ...profileData.toObject(),
        avatarUrl,
      },
      followers,
      followed,
    };

    return res.status(200).json({
      message: "All posts are there",
      accumulatedData,
    });
  } catch (err) {
    console.error("Could not find user's posts:", err);

    return res.status(500).json({
      message: "Failed to fetch profile",
    });
  }
});

export default router;
