import { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";

const addComment = asyncHandler(async (req, res) => {
  // Step 1: Read the comment text, authenticated user ID, and video ID.
  const commentText = req.body?.comment;
  const userId = req.user?._id;
  const videoId = req.params?.id;

  // Step 2: Validate the video ID before querying MongoDB.
  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Video Id is Invalid");
  }

  // Step 3: Find the video and return 404 if it does not exist.
  const videoInformation = await Video.findById(videoId);

  if(!videoInformation){
    throw new ApiError(404, "Video Not Found");
  }

  // Step 4: Reject a missing or blank comment.
  if (!commentText || commentText.trim().length === 0) {
    throw new ApiError(400, "Comment not Found");
  }

  // Step 5: Create the comment with the video reference and authenticated owner.
  const comment = await Comment.create({
    content: commentText,
    video: videoId.trim(),
    owner: userId,
  });

  // Step 6: Check whether the comment was created successfully.
  if (!comment) {
    throw new ApiError(500, "Something went wrong while creating the comment");
  }

  // Step 7: Return 201 Created with the new comment.
  return res
    .status(201)
    .json(new ApiResponse(201, comment, "The comment was added Successfully"));
});

const editComment = asyncHandler(async (req, res) => {
  // Step 1: Read the new comment text, comment ID, and authenticated user.
  const editedComment = req.body?.comment;
  const commentId = req.params?.commentId;
  const currentUser = req.user?._id;

  // Step 2: Validate the comment ID format.
  if(!isValidObjectId(commentId)){
    throw new ApiError(400, "Comment Id is Invalid");
  }

  // Step 3: Validate the new comment text and require a nonempty ID.
  if (!editedComment || editedComment.trim().length === 0) {
    throw new ApiError(400, "The comment Not Found");
  }

  if (!commentId.trim()) {
    throw new ApiError(400, "Invalid or missing comment ID");
  }

  // Step 4: Retrieve the existing comment and return 404 if missing.
  const commentObj = await Comment.findById(commentId.trim());

  if (!commentObj) {
    throw new ApiError(404, "Comment not found");
  }

  // Step 5: Allow editing only when the authenticated user owns the comment.
  if (commentObj.owner.toString() !== currentUser.toString()) {
    throw new ApiError(
      403,
      "Unauthorized! You can only edit/delete your own comments"
    );
  }

  // Step 6: Update the content and request the updated document.
  const comment = await Comment.findByIdAndUpdate(
    commentId.trim(),
    {
      content: editedComment,
    },
    { new: true }
  );

  // Step 7: Check that the update succeeded.
  if (!comment) {
    throw new ApiError(500, "Comment was not Edited");
  }

  // Step 8: Return 200 OK with the updated comment.
  return res
    .status(200)
    .json(new ApiResponse(200, comment, "Comment Updated Successfully"));
});

const deleteComment = asyncHandler(async (req, res) => {
  // Step 1: Read the comment ID and authenticated user ID.
  const commentId = req.params?.commentId;
  const currentUser = req.user?._id;

  // Step 2: Validate the comment ID and reject a missing ID.
  if(!isValidObjectId(commentId)){
    throw new ApiError(400, "Comment Id is Invalid");
  }

  if (!commentId) {
    throw new ApiError(400, "Invalid or missing comment ID");
  }

  // Step 3: Find the comment and return 404 if it does not exist.
  const commentObj = await Comment.findById(commentId.trim());

  if (!commentObj) {
    throw new ApiError(404, "Comment not found");
  }

  // Step 4: Check ownership before deleting the comment.
  if (commentObj.owner.toString() !== currentUser.toString()) {
    throw new ApiError(
      403,
      "Unauthorized! You can only edit/delete your own comments"
    );
  }

  // Step 5: Delete the authorized comment from MongoDB.
  const deletedComment = await Comment.findByIdAndDelete(commentId);

  // Step 6: Check that the deletion returned a document.
  if (!deletedComment) {
    throw new ApiError(
      500,
      "The comment was not Deleted, Something went wrong"
    );
  }

  // Step 7: Return 200 OK with the deleted comment.
  return res
    .status(200)
    .json(
      new ApiResponse(200, deletedComment, "The comment is Sucessfully Deleted")
    );
});

const fetchAllComments = asyncHandler(async (req, res) => {
  // Step 1: Read the video ID from the route.
  const videoId = req.params?.id;

  // Step 2: Validate the video ID format.
  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Video Id is Invalid");
  }

  // Step 3: Confirm the video exists before fetching its comments.
  const videoInformation = await Video.findById(videoId);

  if (!videoInformation) {
    throw new ApiError(404, "Video Not Found");
  }

  // Step 4: Find all comments referencing this video.
  const comments = await Comment.find({ video: videoId });

  // Step 5: Return the comments with 200 OK.
  return res
    .status(200)
    .json(new ApiResponse(200, comments, "All comments fetched successfully"));
});

export { addComment, editComment, deleteComment, fetchAllComments };
