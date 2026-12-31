import { Post } from "../models/post.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const addPost = asyncHandler(async (req, res) => {
  // Step 1: Read the authenticated owner and post content.
  const userId = req.user?._id;
  const postContent = req.body?.content;

  // Step 2: Reject content that is missing or blank.
  if (!postContent || postContent.trim().length === 0) {
    throw new ApiError(400, "Post Content don't get from client");
  }

  // Step 3: Create a post owned by the authenticated user.
  const post = await Post.create({
    content: postContent,
    owner: userId,
  });

  // Step 4: Check that post creation succeeded.
  if (!post) {
    throw new ApiError(500, "Something went wrong while creating the post");
  }

  // Step 5: Return 201 Created with the post.
  return res
    .status(201)
    .json(new ApiResponse(201, post, "New post is created successfully"));
});

const viewPost = asyncHandler(async (req, res) => {
  // Step 1: Read and trim the post ID from the route.
  const postId = req.params?.postId.trim();

  // Step 2: Reject a missing post ID.
  if (!postId) {
    throw new ApiError(400, "Invalid or missing Post ID");
  }

  // Step 3: Find the post and return 404 if no document matches.
  const post = await Post.findById(postId.trim());

  if (!post) {
    throw new ApiError(404, "Post/Post not Found");
  }

  // Step 4: Return the requested post with 200 OK.
  return res
    .status(200)
    .json(new ApiResponse(200, post, "Post fetched Successfully"));
});

const getAllPost = asyncHandler(async (req, res) => {
  // Step 1: Read the authenticated user's ID.
  const userId = req.user?._id;

  // Step 2: Fetch posts owned by that user.
  const posts = await Post.find({ owner: userId });

  // Step 3: Return the user's posts with 200 OK.
  return res
    .status(200)
    .json(new ApiResponse(200, posts, "All posts fetched Successfully"));
});

const editPost = asyncHandler(async (req, res) => {
  // Step 1: Read and trim the post ID; reject a missing ID.
  const postId = req.params?.postId.trim();

  if (!postId) {
    throw new ApiError(400, "Invalid or missing Post ID");
  }

  // Step 2: Read and validate the replacement content.
  const content = req.body?.content;

  if (!content || content.trim().length === 0) {
    throw new ApiError(400, "Post content is missing or Invalid");
  }

  // Step 3: Find the post and identify the authenticated user.
  const userId = req.user?._id;
  const post = await Post.findById(postId);

  if (!post) {
    throw new ApiError(404, "Post not found");
  }

  // Step 4: Check ownership before allowing any edit.
  if (!(post.owner.toString() === userId.toString())) {
    throw new ApiError(403, "You are not allow to edit these post");
  }

  // Step 5: Update the content and return the updated document.
  const updatedPostContent = await Post.findByIdAndUpdate(
    postId,
    { content },
    { new: true }
  );

  // Step 6: Confirm that the update succeeded.
  if (!updatedPostContent) {
    throw new ApiError(500, "The content is not updated on post");
  }

  // Step 7: Return 200 OK with the updated post.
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
  // Step 1: Read and require the post ID.
  const postId = req.params?.postId;

  if (!postId) {
    throw new ApiError(400, "Invalid or missing Post ID");
  }

  // Step 2: Find the post and identify the authenticated user.
  const userId = req.user?._id;
  const post = await Post.findById(postId);

  if (!post) {
    throw new ApiError(404, "Post not found");
  }

  // Step 3: Check ownership before allowing deletion.
  if (!(post.owner.toString() === userId.toString())) {
    throw new ApiError(403, "You are not allow to delete these post");
  }

  // Step 4: Delete the authorized post and confirm the result.
  const deletedPost = await Post.findByIdAndDelete(postId);

  if (!deletedPost) {
    throw new ApiError(500, "Something went wrong when Delete the post");
  }

  // Step 5: Return 200 OK with the deleted post.
  return res
    .status(200)
    .json(new ApiResponse(200, deletedPost, "Post deleted successfully"));
});

export { addPost, viewPost, getAllPost, editPost, deletePost };
