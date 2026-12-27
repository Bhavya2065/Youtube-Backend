import { isValidObjectId } from "mongoose";
import { Subscription } from "../models/subscription.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const toggleSubscription = asyncHandler(async (req, res) => {
  const channelId = req.params?.channelId?.trim();
  const userId = req.user?._id;
  let subscriptionStatus;

  if(!isValidObjectId(channelId)){
    throw new ApiError(400, "Invalid Channel Id")
  }

   if (channelId === userId.toString()) {
    throw new ApiError(400, "You cannot subscribe your own channel");
  }

  const channelInformation = await User.findById(channelId);

  if(!channelInformation){
    throw new ApiError(404, "Channel not found");
  }

  const subscription = await Subscription.findOne({
    subscriber: userId,
    channel: channelId,
  });

  if (subscription) {
    subscriptionStatus = await Subscription.findOneAndDelete({
      subscriber: userId,
      channel: channelId,
    });

    if (!subscriptionStatus) {
      throw new ApiError(500, "Problem with Delete Subscription");
    }
  } else {
    subscriptionStatus = await Subscription.create({
      subscriber: userId,
      channel: channelId,
    });

    if (!subscriptionStatus) {
      throw new ApiError(500, "Something went wrong, No document created");
    }
  }

  return res
    .status(subscription ? 200 : 201)
    .json(
      new ApiResponse(
        subscription ? 200 : 201,
        subscriptionStatus,
        subscription ? "Unsubscribe Successfully" : "Subscribed Successfully"
      )
    );
});

const getUserChannelSubscribers = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const subscription = await Subscription.find({ channel: userId }).populate(
    "subscriber",
    "username fullName avatar"
  );

  const subscribers = subscription.map((item) => item.subscriber);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        subscribers,
        "Your channel subscribed Users fetched Successfully"
      )
    );
});

const getSubscribedChannels = asyncHandler(async (req, res) => {
  const userId = req.user?._id;

  const subscription = await Subscription.find({ subscriber: userId }).populate(
    "channel",
    "username fullName avatar"
  );

  const channels = subscription.map((item) => item.channel);

  return res
    .status(200)
    .json(
      new ApiResponse(200, channels, "Subscribed channels fetched successfully")
    );
});

export { toggleSubscription, getUserChannelSubscribers, getSubscribedChannels };
