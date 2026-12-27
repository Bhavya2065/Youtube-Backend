import { isValidObjectId } from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { Like } from "../models/like.model.js";
import { Comment } from "../models/comment.model.js";
import { Post } from "../models/post.model.js";
import { Video } from "../models/video.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const videoLike = asyncHandler(async (req, res) => {
  const videoId = req.params?.id;
  const userId = req.user?._id;
  let videoLikeStatus;

  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid Video Id");
  }

  const videoInformation = await Video.findById(videoId);

  if (!videoInformation) {
    throw new ApiError(404, "Video Not Found");
  }

  const videoAlreadyLiked = await Like.findOne({
    video: videoId,
    likedBy: userId,
  });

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
  const commentId = req.params?.id;
  const userId = req.user?._id;
  let commentLikeStatus;

  if (!isValidObjectId(commentId)) {
    throw new ApiError(400, "Invalid Comment Id");
  }

  const commentInformation = await Comment.findById(commentId);

  if (!commentInformation) {
    throw new ApiError(404, "Comment Not Found");
  }

  const commentAlreadyLiked = await Like.findOne({
    comment: commentId,
    likedBy: userId,
  });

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
  const postId = req.params?.id;
  const userId = req.user?._id;
  let postLikeStatus;

  if (!isValidObjectId(postId)) {
    throw new ApiError(400, "Invalid Object Id");
  }

  const postInformation = await Post.findById(postId);

  if (!postInformation) {
    throw new ApiError(404, "Post Not Found");
  }

  const postAlreadyLiked = await Like.findOne({
    post: postId,
    likedBy: userId,
  });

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
  const userId = req.user?._id;

  const videos = await Like.find({
    video: { $exists: true },
    likedBy: userId
  }).populate('video', '_id title thumbnail duration views owner createdAt');

  return res
    .status(200)
    .json(new ApiResponse(200, videos, "Videos fetched Successfully"));
});

export { videoLike, commentLike, postLike, getLikedVideos };