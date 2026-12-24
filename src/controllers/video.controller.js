import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadOnCloudinary } from "../utils/uploadOnCloudinary.js";
import { deleteOnCloudinary } from "../utils/deleteOnCloudinary.js";
import { isValidObjectId } from "mongoose";

const uploadVideo = asyncHandler(async (req, res) => {
  // Step 1: Retrieve the uploaded video and thumbnail paths from Multer. Optional chaining safely returns undefined if a file is missing.
  const localVideoPath = req.files?.video?.[0]?.path;
  const localThumbnailpath = req.files?.thumbnail?.[0]?.path;
  // Step 2: Retrieve the video details from the request body.
  const { title, description, isPublished } = req.body;

  // Step 3: Validate that the title and description are not empty.
  if ([title, description].some((item) => item.trim().length === 0)) {
    throw new ApiError(
      400,
      "Either title or description or isPublished are empty"
    );
  }

  // Step 4: Require both files. If either is missing, return 400 before uploading.
  if (!(localVideoPath && localThumbnailpath)) {
    throw new ApiError(400, "Video or Thumbnail both are Required");
  }

  // Step 5: Upload the validated video and thumbnail to Cloudinary.
  const videoCloudinaryResponse = await uploadOnCloudinary(localVideoPath);
  const thumbnailCloudinaryResponse =
    await uploadOnCloudinary(localThumbnailpath);

  // Step 6: Check that Cloudinary returned the video duration.
  if (!videoCloudinaryResponse.duration) {
    throw new ApiError(500, "Video duration not found in Cloudinary Response");
  }

  // Step 7: Save the video details and the authenticated user's ID as the owner.
  const newVideo = await Video.create({
    title,
    description,
    videoFile: videoCloudinaryResponse?.url,
    thumbnail: thumbnailCloudinaryResponse?.url,
    duration: videoCloudinaryResponse?.duration,
    views: 0,
    isPublished: isPublished === "true" ? true : false,
    owner: req.user._id,
  });

  // Step 8: Check that the video was created successfully.
  if (!newVideo) {
    throw new ApiError(500, "The data is not Saved in database in video Model");
  }

  // Step 9: Retrieve the saved video and return a 201 Created response.
  const video = await Video.findById(newVideo._id);

  return res
    .status(201)
    .json(new ApiResponse(201, video, "The Video Upload Successfully"));
});

const watchVideo = asyncHandler(async (req, res) => {
  // Step 1: Retrieve the video ID from the request URL parameters.
  const videoId = req.params.id?.trim();

  // Step 2: Validate the MongoDB ObjectId format. Return 400 if the ID is invalid.
  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid Video Id");
  }

  // Step 3: Check that the request supplied a video ID.
  if (!videoId) {
    throw new ApiError(400, "video id or user not found");
  }

  // Step 4: Find the video in the database and return 404 if it does not exist. Do this before changing watch history.
  const videoInformation = await Video.findById(videoId);

  if(!videoInformation) {
    throw new ApiError(404, "Video Not Found")
  }

  if(!videoInformation.isPublished){
    throw new ApiError(403, "Video is not published yet")
  }
  
  // Step 5: Remove any previous occurrence of this video from the user's watch history.
  await User.findByIdAndUpdate(req.user?._id, {
    $pull: {
      watchHistory: videoId,
    },
  });

  // Step 6: Add the video ID to the user's watch history and return updated user details.
  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $push: {
        watchHistory: videoId,
      },
    },
    { new: true }
  ).select("-password -refreshToken");

  // Step 7: Increase the video's view count by one.
  const video = await Video.findByIdAndUpdate(
    videoId,
    {
      $inc: {
        views: 1,
      },
    },
    { new: true }
  ).select("_id views");

  // Step 8: Check that both updates succeeded before returning the response.
  if (!user) {
    throw new ApiError(500, "User Watch History not Update");
  }

  if (!video) {
    throw new ApiError(500, "Video count is not Updated");
  }

  // Step 9: Return the updated user and video details with status 200.
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { user, video },
        "Video is successfully added to WatchHistory"
      )
    );
});

const editVideoDetail = asyncHandler(async (req, res) => {
  // Step 1: Retrieve the fields to update, optional thumbnail, video ID, and authenticated user ID.
  const { title, isPublished, description } = req.body;
  const thumbnailLocalPath = req.file?.path;
  const videoId = req.params?.id;
  const userId = req.user?._id;
  const updateFields = {};

  // Step 2: Validate the video ID format. Return 400 for an invalid ID.
  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid Video Id");
  }

  // Step 3: Require at least one field to update; a new thumbnail is optional.
  if (
    !thumbnailLocalPath &&
    (!title || title.trim() === "") &&
    (!description || description.trim() === "") &&
    (!isPublished || isPublished.trim() === "")
  ) {
    throw new ApiError(400, "At least one field is required to update");
  }

  // Step 4: Find the video in the database. Return 404 if the ID does not match an existing video.
  const videoInformation = await Video.findById(videoId);

  if (!videoInformation) {
    throw new ApiError(404, "Video Not Found");
  }

  // Step 5: Authorize the update: compare the video owner's ID and logged-in user's ID as strings. Return 403 if they differ.
  if (videoInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't have access to these Video");
  }

  // Step 6: Build the update object using only the provided fields.
  if (title && title.trim() !== "") {
    updateFields.title = title;
  }

  if (description && description.trim() !== "") {
    updateFields.description = description;
  }

  if (isPublished !== undefined && isPublished.trim() !== "") {
    updateFields.isPublished = isPublished;
  }

  // Step 7: Get the original thumbnail. If a new thumbnail is supplied, upload it and remove the old one.
  const { thumbnail: oldThumbnail } = videoInformation;

  if (thumbnailLocalPath) {
    // Upload to Cloudinary first
    const thumbnail = await uploadOnCloudinary(thumbnailLocalPath);
    updateFields.thumbnail = thumbnail.url;
    await deleteOnCloudinary(oldThumbnail, "image");
  }

  // Step 8: Update the authorized video and return the updated document.
  const video = await Video.findByIdAndUpdate(videoId, updateFields, {
    new: true,
  });

  // Step 9: Return a 200 OK response with the updated video.
  return res
    .status(200)
    .json(new ApiResponse(200, video, "The Video is updated Successfully"));
});

const searchVideo = asyncHandler(async (req, res) => {
  // Step 1: Retrieve the search term from the URL, trim whitespace and normalize its case.
  const query = req.params.query.trim().toLowerCase();
  console.log(query);

  // Step 2: Return 400 when the search term is empty.
  if (!query) {
    throw new ApiError(400, "Search query is Empty");
  }

  // Step 3: Search video titles, descriptions and channel usernames using aggregation.
  const searchResult = await Video.aggregate([
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "channelName",
        pipeline: [
          {
            $project: {
              username: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: "$channelName",
    },
    {
      $match: {
        isPublished: true,
        $or: [
          { title: { $regex: query, $options: "i" } },
          { description: { $regex: query, $options: "i" } },
          { "channelName.username": { $regex: query, $options: "i" } },
        ],
      },
    },
  ]);

  // Step 4: Return the matching videos with status 200.
  return res
    .status(200)
    .json(new ApiResponse(200, searchResult, "The Search is Work perfectly"));
});

const deleteVideo = asyncHandler(async (req, res) => {
  // Step 1: Retrieve the video ID from the request URL and the logged-in user's ID from JWT middleware.
  const videoId = req.params?.id.trim();
  const userId = req.user?._id;

  // Step 2: Validate the MongoDB ObjectId format. Return 400 if the ID is invalid.
  if (!isValidObjectId(videoId)) {
    throw new ApiError(400, "Invalid Video Id");
  }

  // Step 3: Check that the request supplied a video ID.
  if (!videoId) {
    throw new ApiError(400, "video does not exist");
  }

  // Step 4: Find the video in the database. Return 404 if it does not exist.
  const videoInformation = await Video.findById(videoId);

  if (!videoInformation) {
    throw new ApiError(404, "Video Not Found");
  }

  // Step 5: Authorize deletion: compare both IDs as strings. Return 403 unless the logged-in user owns the video.
  if (videoInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't have access to these Video");
  }

  // Step 6: Only after authorization, remove the video ID from users' watch histories.
  await User.updateMany(
    { watchHistory: videoId },
    {
      $pull: {
        watchHistory: videoId,
      },
    }
  );

  // Step 7: Delete the video document from MongoDB and check that deletion succeeded.
  const video = await Video.findOneAndDelete({ _id: videoId });

  if (!video) {
    throw new ApiError(500, "Video not be deleted, Something went wrong");
  }

  // Step 8: Delete the video and thumbnail files from Cloudinary.
  await deleteOnCloudinary(video.videoFile, "video");
  await deleteOnCloudinary(video.thumbnail, "image");

  // Step 9: Return 200 OK to confirm the deletion.
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        video,
        "The video is successfully deleted from channel"
      )
    );
});

export { uploadVideo, watchVideo, editVideoDetail, deleteVideo, searchVideo };
