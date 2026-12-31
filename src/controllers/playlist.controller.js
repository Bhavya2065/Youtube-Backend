import { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Video } from "../models/video.model.js";
import { Playlist } from "../models/playlist.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const createPlaylist = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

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

  if (!Array.isArray(videoIds)) {
    throw new ApiError(400, "videoIds must be in array");
  }

  videoIds.forEach((video) => {
    if (!isValidObjectId(video)) {
      throw new ApiError(400, "Invalid Video Id format");
    }
  });

  videoIds = Array.from(new Set(videoIds));

  const videosInformation = await Video.find({
    _id: { $in: [...videoIds] },
    isPublished: true,
  });

  if (videosInformation.length < videoIds.length) {
    throw new ApiError(404, "Video Not Found");
  }

  const duplicatePlaylist = await Playlist.findOne({
    name: name,
    owner: userId,
  });

  if (duplicatePlaylist) {
    throw new ApiError(409, "Playlist name already taken");
  }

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

  if (!playlistItem) {
    throw new ApiError(500, "Playlist not created, Something went wrong");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, playlistItem, "Playlist successfully created"));
});

const removePlaylist = asyncHandler(async (req, res) => {
  const playlistId = req.params?.id;
  const userId = req.user?._id;

  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid Playlist ID");
  }

  const playListInformation = await Playlist.findById(playlistId);

  if (!playListInformation) {
    throw new ApiError(404, "PlayList not found");
  }

  if (playListInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You are not allowed to access these playlist");
  }

  const removedPlaylist = await Playlist.findOneAndDelete({
    _id: playlistId,
  });

  if (!removedPlaylist) {
    throw new ApiError(500, "Something went wrong while deleting the playlist");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, removedPlaylist, "Playlist removed successfully")
    );
});

const addVideosToPlaylist = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  let { videos } = req.body;
  const playlistId = req.params?.id;

  if (!Array.isArray(videos)) {
    throw new ApiError(400, "Video must be an Array");
  }

  if (!videos || videos.length === 0) {
    throw new ApiError(400, "Videos Id are missing");
  }

  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid playlist Id");
  }

  const playListInformation = await Playlist.findById(playlistId);

  if (!playListInformation) {
    throw new ApiError(404, "Playlist Not Found");
  }

  if (playListInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  videos.forEach((video) => {
    if (!isValidObjectId(video)) {
      throw new ApiError(400, "Invalid Video Id");
    }
  });

  videos = Array.from(new Set(videos));

  videos.forEach((video) => {
    if (playListInformation.videos.includes(video)) {
      throw new ApiError(
        409,
        `This video "${video}" is already in your playlist`
      );
    }
  });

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

  const updatedplaylist = await Playlist.findByIdAndUpdate(
    playlistId,
    {
      $addToSet: { videos: { $each: [...videos] } },
    },
    { new: true }
  );

  if (!updatedplaylist) {
    throw new ApiError(500, "Add videos in playlist fails");
  }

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
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  let { videos } = req.body;
  const playlistId = req.params?.id;

  if (!Array.isArray(videos)) {
    throw new ApiError(400, "Video must be in Array");
  }

  if (!videos || videos.length === 0) {
    throw new ApiError(400, "Videos Id are missing");
  }

  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid playlist Id");
  }

  const playListInformation = await Playlist.findById(playlistId);

  if (!playListInformation) {
    throw new ApiError(404, "Playlist Not Found");
  }

  if (playListInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  videos.forEach((video) => {
    if (!isValidObjectId(video)) {
      throw new ApiError(400, "Invalid Video Id");
    }
  });

  videos = Array.from(new Set(videos));

  videos.forEach((video) => {
    if (!playListInformation.videos.includes(video)) {
      throw new ApiError(
        409,
        `This video "${video}" is not available in Playlist`
      );
    }
  });

  const updatedplaylist = await Playlist.findByIdAndUpdate(
    playlistId,
    {
      $pull: { videos: { $in: [...videos] } },
    },
    { new: true }
  );

  if (!updatedplaylist) {
    throw new ApiError(500, "Remove videos in playlist fails");
  }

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
  const userId = req.user?._id;

  const playlists = await Playlist.find({
    owner: userId,
  }).populate({ path: "videos", match: { isPublished: true } });

  if (!playlists) {
    throw new ApiError(500, "Something went wrong");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, playlists, "All playlist fetched Successfully"));
});

const updatePlaylist = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  if (!req.body) {
    throw new ApiError(400, "Request body is missing");
  }

  const { name, description } = req.body;
  const playlistId = req.params?.id;

  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Invalid playlist Id");
  }

  if (!name && !description) {
    throw new ApiError(400, "Enter valid name or description");
  }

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

  const playlistInformation = await Playlist.findById(playlistId);

  if (!playlistInformation) {
    throw new ApiError(404, "Playlist not found");
  }

  if (playlistInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

  if (name !== undefined) {
    const userPlaylist = await Playlist.find({ owner: userId });

    userPlaylist.forEach((item) => {
      if (playlistInformation._id.toString() === item._id.toString()) return; // In these return works exaactly like continue
      if (item.name === name.trim()) {
        throw new ApiError(409, "Playlist name must be different");
      }
    });
  }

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

  if (!updatedplaylist) {
    throw new ApiError(500, "Update playlist fails");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, updatedplaylist, "Playlist updated successfully")
    );
});

const getPlaylistById = asyncHandler(async (req, res) => {
  const userId = req.user?._id;
  const playlistId = req.params?.id;

  if (!isValidObjectId(playlistId)) {
    throw new ApiError(400, "Inavlid playlist Id");
  }

  const playlistInformation = await Playlist.findById(playlistId);

  if (!playlistInformation) {
    throw new ApiError(404, "Playlist not found");
  }

  if (playlistInformation.owner.toString() !== userId.toString()) {
    throw new ApiError(403, "You don't allow to access these playlist");
  }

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
