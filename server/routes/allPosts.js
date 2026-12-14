import express from "express";
import authenticateJWT from "../middleware/authMiddleware.js";
import Post from "../models/Post.js";
import Follow from "../models/Follow.js";
import { getImageUrl } from "../helpers/s3.js";

const router = express.Router();

router.get("/all", authenticateJWT, async (req, res) => {
  const currentUserId = req.user.id.toString();

  try {
    const allPosts = await Post.aggregate([{ $sample: { size: 1000 } }]);

    await Post.populate(allPosts, [
      {
        path: "user",
        select: "username fullname createdAt avatar",
      },
      {
        path: "likes",
        select: "postId likedBy",
      },
    ]);

    const authorIds = allPosts.map((post) => post.user?._id).filter(Boolean);

    const follows = await Follow.find({
      follower: currentUserId,
      following: { $in: authorIds },
    });

    const followedUserIds = new Set(
      follows.map((follow) => follow.following.toString()),
    );

    const postsWithUrls = await Promise.all(
      allPosts.map(async (post) => {
        // Support both old and new image structures
        const fullImageKey =
          typeof post.image === "string" ? post.image : post.image?.full;

        const thumbnailKey =
          typeof post.image === "string" ? post.image : post.image?.thumbnail;

        const thumbnailUrl = thumbnailKey?.startsWith("posts/")
          ? await getImageUrl(thumbnailKey)
          : null;

        const imageUrl = fullImageKey?.startsWith("posts/")
          ? await getImageUrl(fullImageKey)
          : null;

        const avatarUrl = post.user?.avatar?.startsWith("avatars/")
          ? await getImageUrl(post.user.avatar)
          : null;

        return {
          ...post,
          imageUrl,
          thumbnailUrl,
          isOwner: post.user?._id.toString() === currentUserId,
          isFollowing: followedUserIds.has(post.user?._id.toString()),
          user: post.user
            ? {
                ...(post.user.toObject?.() ?? post.user),
                avatarUrl,
              }
            : null,
        };
      }),
    );

    return res.status(200).json(postsWithUrls);
  } catch (err) {
    console.error("Error fetching posts:", err);

    return res.status(500).json({
      message: "Failed to fetch posts",
    });
  }
});

export default router;

// import express from "express";
// import authenticateJWT from "./../middleware/authMiddleware.js";
// import Post from "./../models/Post.js";
// import Follow from "../models/Follow.js";

// const router = express.Router();

// router.get("/all", authenticateJWT, async (req, res) => {
//   const currentUserId = req.user.id.toString();

//   try {
//     const allPosts = await Post.aggregate([{ $sample: { size: 1000 } }]);

//     await Post.populate(allPosts, [
//       {
//         path: "user",
//         select: "username fullname createdAt avatar",
//       },
//       {
//         path: "likes",
//         select: "postId likedBy",
//       },
//     ]);

//     // Get all post authors
//     const authorIds = allPosts.map((post) => post.user?._id).filter(Boolean);

//     // Find wich authors the current user fllows
//     const follows = await Follow.find({
//       follower: currentUserId,
//       following: { $in: authorIds },
//     });

//     // A Set for faster search
//     const followedUserIds = new Set(
//       follows.map((follow) => follow.following.toString()),
//     );

//     const postWithOwnership = allPosts.map((post) => ({
//       ...post,
//       isOwner: post.user?._id.toString() === currentUserId,
//       isFollowing: followedUserIds.has(post.user?._id.toString()),
//     }));

//     return res.status(200).json(postWithOwnership);
//   } catch (err) {
//     console.error("Error fetching posts:", err);
//     return res.status(500).json({
//       message: "Failed to fetch posts",
//     });
//   }
// });

// export default router;
