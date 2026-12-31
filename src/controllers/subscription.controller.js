import { isValidObjectId } from "mongoose";
import { Subscription } from "../models/subscription.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const toggleSubscription = asyncHandler(async (req, res) => {
  // Step 1: Read the channel ID and authenticated subscriber ID.
  const channelId = req.params?.channelId?.trim();
  const userId = req.user?._id;
  let subscriptionStatus;

  // Step 2: Validate the channel ID format.
  if(!isValidObjectId(channelId)){
    throw new ApiError(400, "Invalid Channel Id")
  }

   // Step 3: Prevent the user from subscribing to their own channel.
   if (channelId === userId.toString()) {
    throw new ApiError(400, "You cannot subscribe your own channel");
  }

  // Step 4: Confirm the requested channel exists.
  const channelInformation = await User.findById(channelId);

  if(!channelInformation){
    throw new ApiError(404, "Channel not found");
  }

  // Step 5: Look up the subscriber-channel relationship.
  const subscription = await Subscription.findOne({
    subscriber: userId,
    channel: channelId,
  });

  // Step 6: Remove the relationship if already subscribed; otherwise create it.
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

  // Step 7: Return 200 for unsubscribe or 201 for subscribe.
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
  // Step 1: Read the authenticated channel owner's ID.
  const userId = req.user?._id;

  // Step 2: Find subscription records for this channel and populate subscriber profiles.
  const subscription = await Subscription.find({ channel: userId }).populate(
    "subscriber",
    "username fullName avatar"
  );

  // Step 3: Extract the subscriber profiles from the relationship documents.
  const subscribers = subscription.map((item) => item.subscriber);

  // Step 4: Return the channel's subscribers with 200 OK.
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
  // Step 1: Read the authenticated subscriber's ID.
  const userId = req.user?._id;

  // Step 2: Find channels followed by this user and populate selected channel fields.
  const subscription = await Subscription.find({ subscriber: userId }).populate(
    "channel",
    "username fullName avatar"
  );

  // Step 3: Extract the channel profiles from the subscription records.
  const channels = subscription.map((item) => item.channel);

  // Step 4: Return the subscribed channels with 200 OK.
  return res
    .status(200)
    .json(
      new ApiResponse(200, channels, "Subscribed channels fetched successfully")
    );
});

export { toggleSubscription, getUserChannelSubscribers, getSubscribedChannels };
