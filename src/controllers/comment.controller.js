import { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";

const addComment = asyncHandler(async (req, res) => {
  const commentText = req.body?.comment;
  const userId = req.user?._id;
  const videoId = req.params?.id;

  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Video Id is Invalid");
  }

  const videoInformation = await Video.findById(videoId);

  if(!videoInformation){
    throw new ApiError(404, "Video Not Found");
  }

  if (!commentText || commentText.trim().length === 0) {
    throw new ApiError(400, "Comment not Found");
  }

  const comment = await Comment.create({
    content: commentText,
    video: videoId.trim(),
    owner: userId,
  });

  if (!comment) {
    throw new ApiError(500, "Something went wrong while creating the comment");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, comment, "The comment was added Successfully"));
});

const editComment = asyncHandler(async (req, res) => {
  const editedComment = req.body?.comment;
  const commentId = req.params?.commentId;
  const currentUser = req.user?._id;

  if(!isValidObjectId(commentId)){
    throw new ApiError(400, "Comment Id is Invalid");
  }

  if (!editedComment || editedComment.trim().length === 0) {
    throw new ApiError(400, "The comment Not Found");
  }

  if (!commentId.trim()) {
    throw new ApiError(400, "Invalid or missing comment ID");
  }

  const commentObj = await Comment.findById(commentId.trim());

  if (!commentObj) {
    throw new ApiError(404, "Comment not found");
  }

  if (commentObj.owner.toString() !== currentUser.toString()) {
    throw new ApiError(
      403,
      "Unauthorized! You can only edit/delete your own comments"
    );
  }

  const comment = await Comment.findByIdAndUpdate(
    commentId.trim(),
    {
      content: editedComment,
    },
    { new: true }
  );

  if (!comment) {
    throw new ApiError(500, "Comment was not Edited");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, comment, "Comment Updated Successfully"));
});

const deleteComment = asyncHandler(async (req, res) => {
  const commentId = req.params?.commentId;
  const currentUser = req.user?._id;

  if(!isValidObjectId(commentId)){
    throw new ApiError(400, "Comment Id is Invalid");
  }

  if (!commentId) {
    throw new ApiError(400, "Invalid or missing comment ID");
  }

  const commentObj = await Comment.findById(commentId.trim());

  if (!commentObj) {
    throw new ApiError(404, "Comment not found");
  }

  if (commentObj.owner.toString() !== currentUser.toString()) {
    throw new ApiError(
      403,
      "Unauthorized! You can only edit/delete your own comments"
    );
  }

  const deletedComment = await Comment.findByIdAndDelete(commentId);

  if (!deletedComment) {
    throw new ApiError(
      500,
      "The comment was not Deleted, Something went wrong"
    );
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, deletedComment, "The comment is Sucessfully Deleted")
    );
});

const fetchAllComments = asyncHandler(async (req, res) => {
  const videoId = req.params?.id;

  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Video Id is Invalid");
  }

  const videoInformation = await Video.findById(videoId);

  if (!videoInformation) {
    throw new ApiError(404, "Video Not Found");
  }

  const comments = await Comment.find({ video: videoId });

  return res
    .status(200)
    .json(new ApiResponse(200, comments, "All comments fetched successfully"));
});

export { addComment, editComment, deleteComment, fetchAllComments };
