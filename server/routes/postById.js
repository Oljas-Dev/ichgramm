import express from "express";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";
import Like from "../models/Like.js";
import Follow from "../models/Follow.js";
import authenticateJWT from "../middleware/authMiddleware.js";
import { getImageUrl } from "../helpers/s3.js";
import mongoose from "mongoose";

const router = express.Router();

router.get("/:postId", authenticateJWT, async (req, res) => {
  const { postId } = req.params;
  const currentUserId = req.user.id;

  try {
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    const post = await Post.findById(postId).populate(
      "user",
      "username avatar fullname",
    );

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    // Support both old and new image structures
    const fullImageKey =
      typeof post.image === "string" ? post.image : post.image?.full;

    const imageUrl = fullImageKey?.startsWith("posts/")
      ? await getImageUrl(fullImageKey)
      : null;

    const avatarUrl = post.user?.avatar?.startsWith("avatars/")
      ? await getImageUrl(post.user.avatar)
      : null;

    const [comments, likes, isFollowing] = await Promise.all([
      Comment.find({ postId }).populate({
        path: "commentBy",
        select: "username fullname avatar",
      }),
      Like.find({ postId }),
      Follow.exists({
        follower: currentUserId,
        following: post.user?._id,
      }),
    ]);

    const commentsWithUrls = await Promise.all(
      comments.map(async (comment) => {
        const avatarUrl = comment.commentBy?.avatar?.startsWith("avatars/")
          ? await getImageUrl(comment.commentBy.avatar)
          : null;

        return {
          ...comment.toObject(),
          commentBy: comment.commentBy
            ? {
                ...comment.commentBy.toObject(),
                avatarUrl,
              }
            : null,
        };
      }),
    );

    const postWithComments = {
      ...post.toObject(),
      imageUrl,
      user: post.user
        ? {
            ...post.user.toObject(),
            avatarUrl,
          }
        : null,
      comments: commentsWithUrls,
      likes,
      isFollowing: Boolean(isFollowing),
      isOwner: post.user?._id.toString() === currentUserId.toString(),
    };

    return res.status(200).json({
      message: "Post successfully found",
      post: postWithComments,
    });
  } catch (err) {
    console.error("Did not find your post:", err);

    return res.status(500).json({
      message: "Failed to fetch post",
    });
  }
});

export default router;
