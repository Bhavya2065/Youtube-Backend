import { isValidObjectId } from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { Like } from "../models/like.model.js";
import { Comment } from "../models/comment.model.js";
import { Post } from "../models/post.model.js";
import { Video } from "../models/video.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const videoLike = asyncHandler(async (req, res) => {
  // Step 1: Read the video ID and authenticated user ID.
  const videoId = req.params?.id;
  const userId = req.user?._id;
  let videoLikeStatus;

  // Step 2: Validate the video ID format.
  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid Video Id");
  }

  // Step 3: Confirm the video exists.
  const videoInformation = await Video.findById(videoId);

  if (!videoInformation) {
    throw new ApiError(404, "Video Not Found");
  }

  // Step 4: Check whether this user already likes the video.
  const videoAlreadyLiked = await Like.findOne({
    video: videoId,
    likedBy: userId,
  });

  // Step 5: If a like exists, delete it; otherwise create a like for this user.
  if (videoAlreadyLiked) {
    videoLikeStatus = await Like.findOneAndDelete({
      video: videoId,
      likedBy: userId,
    });

    if (!videoLikeStatus) {
      throw new ApiError(500, "Fail to unlike video");
    }
  } else {
    videoLikeStatus = await Like.create({
      video: videoId,
      likedBy: userId,
    });

    if (!videoLikeStatus) {
      throw new ApiError(500, "Fail to like video");
    }
  }

  // Step 6: Return 200 for an unlike or 201 for a new like.
  return res
    .status(videoAlreadyLiked ? 200 : 201)
    .json(
      new ApiResponse(
        videoAlreadyLiked ? 200 : 201,
        videoLikeStatus,
        videoAlreadyLiked
          ? "Unlike video Successfully"
          : "Video liked Successfully"
      )
    );
});

const commentLike = asyncHandler(async (req, res) => {
  // Step 1: Read the comment ID and authenticated user ID.
  const commentId = req.params?.id;
  const userId = req.user?._id;
  let commentLikeStatus;

  // Step 2: Validate the comment ID format.
  if (!isValidObjectId(commentId)) {
    throw new ApiError(400, "Invalid Comment Id");
  }

  // Step 3: Confirm the comment exists.
  const commentInformation = await Comment.findById(commentId);

  if (!commentInformation) {
    throw new ApiError(404, "Comment Not Found");
  }

  // Step 4: Check whether this user already likes the comment.
  const commentAlreadyLiked = await Like.findOne({
    comment: commentId,
    likedBy: userId,
  });

  // Step 5: Toggle the like by deleting an existing record or creating a new one.
  if (commentAlreadyLiked) {
    commentLikeStatus = await Like.findOneAndDelete({
      comment: commentId,
      likedBy: userId,
    });

    if (!commentLikeStatus) {
      throw new ApiError(500, "Fail to unlike comment");
    }
  } else {
    commentLikeStatus = await Like.create({
      comment: commentId,
      likedBy: userId,
    });

    if (!commentLikeStatus) {
      throw new ApiError(500, "Fail to like comment");
    }
  }

  // Step 6: Return the resulting like status with 200 or 201.
  return res
    .status(commentAlreadyLiked ? 200 : 201)
    .json(
      new ApiResponse(
        commentAlreadyLiked ? 200 : 201,
        commentLikeStatus,
        commentAlreadyLiked
          ? "Unlike comment Successfully"
          : "Comment liked Successfully"
      )
    );
});

const postLike = asyncHandler(async (req, res) => {
  // Step 1: Read the post ID and authenticated user ID.
  const postId = req.params?.id;
  const userId = req.user?._id;
  let postLikeStatus;

  // Step 2: Validate the post ID format.
  if (!isValidObjectId(postId)) {
    throw new ApiError(400, "Invalid Object Id");
  }

  // Step 3: Confirm the post exists.
  const postInformation = await Post.findById(postId);

  if (!postInformation) {
    throw new ApiError(404, "Post Not Found");
  }

  // Step 4: Check whether this user already likes the post.
  const postAlreadyLiked = await Like.findOne({
    post: postId,
    likedBy: userId,
  });

  // Step 5: Toggle the like, checking that the database operation succeeds.
  if (postAlreadyLiked) {
    postLikeStatus = await Like.findOneAndDelete({
      post: postId,
      likedBy: userId,
    });

    if (!postLikeStatus) {
      throw new ApiError(500, "Fail to unlike post");
    }
  } else {
    postLikeStatus = await Like.create({
      post: postId,
      likedBy: userId,
    });

    if (!postLikeStatus) {
      throw new ApiError(500, "Fail to like post");
    }
  }

  // Step 6: Return 200 for an unlike or 201 for a new like.
  return res
    .status(postAlreadyLiked ? 200 : 201)
    .json(
      new ApiResponse(
        postAlreadyLiked ? 200 : 201,
        postLikeStatus,
        postAlreadyLiked
          ? "Unlike post Successfully"
          : "Post liked Successfully"
      )
    );
});

const getLikedVideos = asyncHandler(async (req, res) => {
  // Step 1: Read the authenticated user's ID.
  const userId = req.user?._id;

  // Step 2: Find this user's video likes and populate selected video details.
  const videos = await Like.find({
    video: { $exists: true },
    likedBy: userId
  }).populate('video', '_id title thumbnail duration views owner createdAt');

  // Step 3: Return the liked videos with 200 OK.
  return res
    .status(200)
    .json(new ApiResponse(200, videos, "Videos fetched Successfully"));
});

export { videoLike, commentLike, postLike, getLikedVideos };