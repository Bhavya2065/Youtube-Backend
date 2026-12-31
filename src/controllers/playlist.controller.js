import { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";
import { Playlist } from "../models/playlist.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const createPlaylist = asyncHandler(async (req, res) => {
  // Step 1: Identify the authenticated owner and require a request body.
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  // Step 2: Read and validate the playlist name; validate the optional description when provided.
  let { name, description, videoIds } = req.body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    throw new ApiError(400, "Playlist name must required");
  }

  if (description !== undefined) {
    if (
      !description ||
      typeof description !== "string" ||
      description.trim().length === 0
    ) {
      throw new ApiError(400, "Playlist description must required");
    }
  }

  // Step 3: Require a video ID array; an empty array is allowed for a new playlist.
  if (!Array.isArray(videoIds)) {
    throw new ApiError(400, "videoIds must be in array");
  }

  // Step 4: Validate every video ID and remove repeated request IDs with a Set.
  videoIds.forEach((video) => {
    if (!isValidObjectId(video)) {
      throw new ApiError(400, "Invalid Video Id format");
    }
  });

  videoIds = Array.from(new Set(videoIds));

  // Step 5: Fetch only published videos; reject the request if any requested video is unavailable.
  const videosInformation = await Video.find({
    _id: { $in: [...videoIds] },
    isPublished: true,
  });

  if (videosInformation.length < videoIds.length) {
    throw new ApiError(404, "Video Not Found");
  }

  // Step 6: Check name uniqueness for this owner, not across different users.
  const duplicatePlaylist = await Playlist.findOne({
    name: name,
    owner: userId,
  });

  if (duplicatePlaylist) {
    throw new ApiError(409, "Playlist name already taken");
  }

  // Step 7: Create the playlist. Map MongoDB duplicate-key error 11000 to 409, including concurrent requests.
  let playlistItem;
  try {
    playlistItem = await Playlist.create({
      name: name,
      description: description,
      videos: videoIds,
      owner: userId,
    });
  } catch (error) {
    if (error.code === 11000)
      throw new ApiError(409, "Playlist already Exists");
    throw error;
  }

  // Step 8: Confirm that a playlist document was returned.
  if (!playlistItem) {
    throw new ApiError(500, "Playlist not created, Something went wrong");
  }

  // Step 9: Return 201 Created with the new playlist.
  return res
    .status(201)
    .json(new ApiResponse(201, playlistItem, "Playlist successfully created"));
});

const removePlaylist = asyncHandler(async (req, res) => {
  // Step 1: Read the playlist ID and authenticated user ID.
  const playlistId = req.params?.id;
  const userId = req.user?._id;

  // Step 2: Validate the playlist ID format.
  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid Playlist ID");
  }

  // Step 3: Find the playlist and return 404 if it is missing.
  const playListInformation = await Playlist.findById(playlistId);

  if (!playListInformation) {
    throw new ApiError(404, "PlayList not found");
  }

  // Step 4: Authorize deletion by comparing owner and user IDs as strings.
  if (playListInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You are not allowed to access these playlist");
  }

  // Step 5: Delete only the playlist document; the referenced videos are not deleted.
  const removedPlaylist = await Playlist.findOneAndDelete({
    _id: playlistId,
  });

  // Step 6: Confirm deletion succeeded.
  if (!removedPlaylist) {
    throw new ApiError(500, "Something went wrong while deleting the playlist");
  }

  // Step 7: Return 200 OK with the deleted playlist.
  return res
    .status(200)
    .json(
      new ApiResponse(200, removedPlaylist, "Playlist removed successfully")
    );
});

const addVideosToPlaylist = asyncHandler(async (req, res) => {
  // Step 1: Identify the authenticated user and require a request body.
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  // Step 2: Read the video ID array and target playlist ID.
  let { videos } = req.body;
  const playlistId = req.params?.id;

  // Step 3: Require a nonempty array of video IDs.
  if (!Array.isArray(videos)) {
    throw new ApiError(400, "Video must be an Array");
  }

  if (!videos || videos.length === 0) {
    throw new ApiError(400, "Videos Id are missing");
  }

  // Step 4: Validate the playlist ID format.
  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid playlist Id");
  }

  // Step 5: Find the playlist and return 404 if it does not exist.
  const playListInformation = await Playlist.findById(playlistId);

  if (!playListInformation) {
    throw new ApiError(404, "Playlist Not Found");
  }

  // Step 6: Allow changes only by the playlist owner.
  if (playListInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  // Step 7: Validate the video IDs and remove repeated IDs from the incoming array.
  videos.forEach((video) => {
    if (!isValidObjectId(video)) {
      throw new ApiError(400, "Invalid Video Id");
    }
  });

  videos = Array.from(new Set(videos));

  // Step 8: Reject videos already saved in the playlist with 409 Conflict.
  videos.forEach((video) => {
    if (playListInformation.videos.includes(video)) {
      throw new ApiError(
        409,
        `This video "${video}" is already in your playlist`
      );
    }
  });

  // Step 9: Fetch matching published videos and check that all requested IDs are available.
  let videosInformation = await Video.find({
    _id: { $in: [...videos] },
    isPublished: true,
  }).select("_id");

  if (videosInformation.length === 0) {
    throw new ApiError(404, "Videos Not Found");
  }

  if (videos.length > videosInformation.length) {
    videosInformation = videosInformation.map(
      (Video_object) => (Video_object = Video_object._id.toString())
    );
    videos.forEach((videoId) => {
      if (videosInformation.includes(videoId) === false) {
        throw new ApiError(404, `Video "${videoId}" not found`);
      }
    });
  }

  // Step 10: Use $addToSet with $each to add individual IDs without storing duplicate values.
  const updatedplaylist = await Playlist.findByIdAndUpdate(
    playlistId,
    {
      $addToSet: { videos: { $each: [...videos] } },
    },
    { new: true }
  );

  // Step 11: Check that the update returned a playlist.
  if (!updatedplaylist) {
    throw new ApiError(500, "Add videos in playlist fails");
  }

  // Step 12: Return 200 OK with the updated playlist.
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedplaylist,
        "Videos add in playlist successfully"
      )
    );
});

const removeVideosFromPlaylist = asyncHandler(async (req, res) => {
  // Step 1: Identify the authenticated user and require a request body.
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  // Step 2: Read the requested video IDs and target playlist ID.
  let { videos } = req.body;
  const playlistId = req.params?.id;

  // Step 3: Require a nonempty video ID array.
  if (!Array.isArray(videos)) {
    throw new ApiError(400, "Video must be in Array");
  }

  if (!videos || videos.length === 0) {
    throw new ApiError(400, "Videos Id are missing");
  }

  // Step 4: Validate the playlist ID format.
  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid playlist Id");
  }

  // Step 5: Find the playlist and return 404 if missing.
  const playListInformation = await Playlist.findById(playlistId);

  if (!playListInformation) {
    throw new ApiError(404, "Playlist Not Found");
  }

  // Step 6: Allow removal only by the playlist owner.
  if (playListInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  // Step 7: Validate all video IDs and deduplicate the request.
  videos.forEach((video) => {
    if (!isValidObjectId(video)) {
      throw new ApiError(400, "Invalid Video Id");
    }
  });

  videos = Array.from(new Set(videos));

  // Step 8: Require every requested video to already belong to this playlist.
  videos.forEach((video) => {
    if (!playListInformation.videos.includes(video)) {
      throw new ApiError(
        409,
        `This video "${video}" is not available in Playlist`
      );
    }
  });

  // Step 9: Use $pull with $in to remove all matching video references, not the video documents.
  const updatedplaylist = await Playlist.findByIdAndUpdate(
    playlistId,
    {
      $pull: { videos: { $in: [...videos] } },
    },
    { new: true }
  );

  // Step 10: Verify the update returned a playlist.
  if (!updatedplaylist) {
    throw new ApiError(500, "Remove videos in playlist fails");
  }

  // Step 11: Return 200 OK with the updated playlist.
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updatedplaylist,
        "Videos removed from playlist successfully"
      )
    );
});

const getAllPlaylists = asyncHandler(async (req, res) => {
  // Step 1: Read the authenticated owner's ID.
  const userId = req.user?._id;

  // Step 2: Fetch only this owner's playlists and populate only published video details.
  const playlists = await Playlist.find({
    owner: userId,
  }).populate({ path: "videos", match: { isPublished: true } });

  // Step 3: Check that the query returned a result.
  if (!playlists) {
    throw new ApiError(500, "Something went wrong");
  }

  // Step 4: Return 200 OK with the playlist list, including an empty list when appropriate.
  return res
    .status(200)
    .json(new ApiResponse(200, playlists, "All playlist fetched Successfully"));
});

const updatePlaylist = asyncHandler(async (req, res) => {
  // Step 1: Identify the authenticated user and require a request body.
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  // Step 2: Read editable fields and the playlist ID.
  const { name, description } = req.body;
  const playlistId = req.params?.id;

  // Step 3: Validate the playlist ID format and require at least one update value.
  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid playlist Id");
  }

  if (!name && !description) {
    throw new ApiError(400, "Enter valid name or description");
  }

  // Step 4: Validate name only when it is provided; reject non-string or blank values.
  if (name !== undefined) {
    if (
      typeof name !== "string" ||
      name === "" ||
      name === null ||
      name.trim().length === 0
    ) {
      throw new ApiError(400, "Invalid playlist name");
    }
  }

  // Step 5: Validate description only when it is provided.
  if (description !== undefined) {
    if (
      typeof description !== "string" ||
      description === "" ||
      description === null ||
      description.trim().length === 0
    ) {
      throw new ApiError(400, "Invalid playlist description");
    }
  }

  // Step 6: Find the playlist and return 404 when it is missing.
  const playlistInformation = await Playlist.findById(playlistId);

  if (!playlistInformation) {
    throw new ApiError(404, "Playlist not found");
  }

  // Step 7: Verify the authenticated user owns the playlist before updating it.
  if (playlistInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  // Step 8: Check duplicate names only when renaming; skip the current playlist by ID.
  if (name !== undefined) {
    const userPlaylist = await Playlist.find({ owner: userId });

    userPlaylist.forEach((item) => {
      if (playlistInformation._id.toString() === item._id.toString()) return; // In these return works exaactly like continue
      if (item.name === name.trim()) {
        throw new ApiError(409, "Playlist name must be different");
      }
    });
  }

  // Step 9: Update the supplied fields and convert duplicate-key error 11000 to 409 Conflict.
  let updatedplaylist;

  try {
    updatedplaylist = await Playlist.findByIdAndUpdate(
      playlistId,
      {
        name: name,
        description: description,
      },
      { new: true }
    );
  } catch (error) {
    if(error.code === 11000) throw new ApiError(409, "Playlist already Exists");
    throw error;
  }

  // Step 10: Confirm that the update returned a document.
  if (!updatedplaylist) {
    throw new ApiError(500, "Update playlist fails");
  }

  // Step 11: Return 200 OK with the updated playlist.
  return res
    .status(200)
    .json(
      new ApiResponse(200, updatedplaylist, "Playlist updated successfully")
    );
});

const getPlaylistById = asyncHandler(async (req, res) => {
  // Step 1: Read the authenticated user ID and requested playlist ID.
  const userId = req.user?._id;
  const playlistId = req.params?.id;

  // Step 2: Validate the playlist ID format.
  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Inavlid playlist Id");
  }

  // Step 3: Find the requested playlist and handle a missing document.
  const playlistInformation = await Playlist.findById(playlistId);

  if (!playlistInformation) {
    throw new ApiError(404, "Playlist not found");
  }

  // Step 4: Ensure the playlist belongs to the authenticated user.
  if (playlistInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  // Step 5: Return 200 OK with the requested playlist.
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        playlistInformation,
        "Playlist by id fetched Successfully"
      )
    );
});

export {
  createPlaylist,
  removePlaylist,
  addVideosToPlaylist,
  removeVideosFromPlaylist,
  getAllPlaylists,
  updatePlaylist,
  getPlaylistById,
};
