import { Post } from "../models/post.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const addPost = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const postContent = req.body?.content;

  if (!postContent || postContent.trim().length === 0) {
    throw new ApiError(400, "Post Content don't get from client");
  }

  const post = await Post.create({
    content: postContent,
    owner: userId,
  });

  if (!post) {
    throw new ApiError(500, "Something went wrong while creating the post");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, post, "New post is created successfully"));
});

const viewPost = asyncHandler(async (req, res) => {
  const postId = req.params?.postId.trim();

  if (!postId) {
    throw new ApiError(400, "Invalid or missing Post ID");
  }

  const post = await Post.findById(postId.trim());

  if (!post) {
    throw new ApiError(404, "Post/Post not Found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, post, "Post fetched Successfully"));
});

const getAllPost = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const posts = await Post.find({ owner: userId });

  return res
    .status(200)
    .json(new ApiResponse(200, posts, "All posts fetched Successfully"));
});

const editPost = asyncHandler(async (req, res) => {
  const postId = req.params?.postId.trim();

  if (!postId) {
    throw new ApiError(400, "Invalid or missing Post ID");
  }

  const content = req.body?.content;

  if (!content || content.trim().length === 0) {
    throw new ApiError(400, "Post content is missing or Invalid");
  }

  const userId = req.user?._id;
  const post = await Post.findById(postId);

  if (!post) {
    throw new ApiError(404, "Post not found");
  }

  if (!(post.owner.toString() === userId.toString())) {
    throw new ApiError(403, "You are not allow to edit these post");
  }

  const updatedPostContent = await Post.findByIdAndUpdate(
    postId,
    { content },
    { new: true }
  );

  if (!updatedPostContent) {
    throw new ApiError(500, "The content is not updated on post");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedPostContent,
        "Post content updated successfullly"
      )
    );
});

const deletePost = asyncHandler(async (req, res) => {
  const postId = req.params?.postId;

  if (!postId) {
    throw new ApiError(400, "Invalid or missing Post ID");
  }

  const userId = req.user?._id;
  const post = await Post.findById(postId);

  if (!post) {
    throw new ApiError(404, "Post not found");
  }

  if (!(post.owner.toString() === userId.toString())) {
    throw new ApiError(403, "You are not allow to delete these post");
  }

  const deletedPost = await Post.findByIdAndDelete(postId);

  if (!deletedPost) {
    throw new ApiError(500, "Something went wrong when Delete the post");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, deletedPost, "Post deleted successfully"));
});

export { addPost, viewPost, getAllPost, editPost, deletePost };
