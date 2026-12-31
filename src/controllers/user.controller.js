import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/uploadOnCloudinary.js";
import { deleteOnCloudinary } from "../utils/deleteOnCloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const registerUser = asyncHandler(async (req, res) => {
  // Step 1: Read the user registration fields from the request body.
  const { fullName, email, username, password } = req.body;

  // Step 2: Check that the supplied fields are nonempty and look for an existing username or email.
  if (
    [fullName, email, username, password].some((field) => field.trim() === "")
  ) {
    throw new ApiError(400, "All fields are Require");
  } else {
    // Returns user object if found, or null if not found
    const existedUser = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existedUser) {
      throw new ApiError(
        409,
        "The Username or Email has already exist in the System !!"
      );
    }
  }

  // Step 3: Retrieve the uploaded avatar and optional cover image paths.
  const avatarLocalPath = req.files?.avatar[0]?.path;
  const coverImageLocalPath = req.files?.coverImage?.[0]?.path; // one more optional chaining bcz if the coverImage array not found then it will set undefine so the logic made is undefined[0] which crash the application immediately.

  // Step 4: Require an avatar for registration.
  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar is must required");
  }

  // Step 5: Upload the supplied images to Cloudinary and check the avatar upload.
  const avatarCloudinaryPath = await uploadOnCloudinary(avatarLocalPath);
  const coverImageCloudinaryPath =
    await uploadOnCloudinary(coverImageLocalPath);

  if (!avatarCloudinaryPath) {
    throw new ApiError(400, "Avatar File is required");
  }

  // Step 6: Create the user with the uploaded URLs and lowercase username.
  const newUser = await User.create({
    fullName,
    avatar: avatarCloudinaryPath?.url,
    coverImage: coverImageCloudinaryPath?.url || "",
    email,
    username: username.toLowerCase(),
    password,
  });

  // Step 7: Fetch the newly created user without the password or refresh token.
  const creaedUser = await User.findById(newUser._id).select(
    "-password -refreshToken"
  );

  if (!creaedUser) {
    throw new ApiError(500, "Something went wrong while creating new user");
  }

  // Step 8: Return 201 Created with the registered user.
  return res
    .status(201)
    .json(new ApiResponse(201, creaedUser, "User Registered Successfully ||"));
});

const loginUser = asyncHandler(async (req, res) => {
  // Step 1: Read username, email and password from the login request.
  const { username, email, password } = req.body;

  // Step 2: Require at least a username or an email.
  if (!username && !email) {
    throw new ApiError(400, "Username or Email are required");
  }

  // Here is an alternative of above code based on logic
  // if (!(username || email)) {
  //     throw new ApiError(400, "username or email is required")
  // }

  // Step 3: Find the account by username or email; reject an unknown account.
  const user = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (!user) {
    throw new ApiError(400, "The User is not Exist in Record");
  }

  // Step 4: Require and verify the password.
  if (!password) {
    throw new ApiError(400, "Password is required");
  } else {
    const isPasswordValid = await user.isPasswordCorrect(password);
    if (!isPasswordValid) {
      throw new ApiError(400, "Incorrect Password");
    }
  }

  // Step 5: Generate a new access token and refresh token for the user.
  const { accessToken, refreshToken } = await generateAccessAndRefreshToken(
    user._id
  );

  // Step 6: Retrieve the user without password or refresh token fields.
  const currentUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  // Step 7: Configure the cookie flags for the tokens.
  // A simple example of the options object used to secure a cookie
  const cookieOptions = {
    httpOnly: true, // Prevents JavaScript access (blocks XSS)
    secure: true, // Requires HTTPS connection
    // sameSite: 'strict',  // Blocks cross-site requests (prevents CSRF)
    // signed: true,        // Cryptographically signs the cookie
    // maxAge: 3600000      // Expires in 1 hour
  };

  // Step 8: Return 200 OK, setting the access and refresh token cookies.
  return res
    .status(200)
    .cookie("accessToken", accessToken, cookieOptions)
    .cookie("refreshToken", refreshToken, cookieOptions)
    .json(
      new ApiResponse(
        200,
        { user: currentUser, accessToken, refreshToken },
        "User LoggedIn successfully!!"
      )
    );
});

const logoutUser = asyncHandler(async (req, res) => {
  // 1. We set refreshToken to undefined to clear its value.
  // 2. { new: true } tells Mongoose to return the updated user document instead of the old one. In old one the refreshToken is exist, So it may be create the issue
  // Step 1: Update the authenticated user's stored refresh token as part of logout.
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: { refreshToken: undefined },
    },
    {
      new: true,
    }
  );

  // Step 2: Use the same secure cookie options for clearing the cookies.
  const cookieOptions = {
    httpOnly: true, // Prevents JavaScript access (blocks XSS)
    secure: true, // Requires HTTPS connection
  };

  // Step 3: Clear both token cookies and return the logout response.
  return res
    .status(200)
    .clearCookie("accessToken", cookieOptions)
    .clearCookie("refreshToken", cookieOptions)
    .json(new ApiResponse(200, {}, "User Logged Out Successfully"));
});

const refreshAcessToken = asyncHandler(async (req, res) => {
  // Step 1: Read the refresh token from the cookie or Authorization header and require it.
  const incomingRefreshToken =
    req.cookies?.refreshToken ||
    req.header?.("Authorization")?.replace("Bearer ", "");
  if (!incomingRefreshToken) {
    throw new ApiError(401, "Unauthorize request");
  }

  try {
    // Step 2: Verify the token signature and find the associated user.
    const decodedToken = jwt.verify(
      incomingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );
    const user = await User.findById(decodedToken?._id);
    if (!user) {
      throw new ApiError(401, "Invalid RefreshToken");
    }

    // Step 3: Compare the incoming refresh token with the stored token.
    if (incomingRefreshToken !== user?.refreshToken) {
      throw new ApiError(401, "Refresh Token was Expired");
    }

    // Step 4: Generate replacement tokens and configure the cookie flags.
    const { accessToken, refreshToken } = await generateAccessAndRefreshToken(
      user._id
    );
    const cookieOptions = {
      httpOnly: true,
      secure: true,
    };

    // Step 5: Return the replacement tokens and set both cookies.
    return res
      .status(200)
      .cookie("accessToken", accessToken, cookieOptions)
      .cookie("refreshToken", refreshToken, cookieOptions)
      .json(
        new ApiResponse(
          200,
          { user: user, accessToken, refreshToken },
          "Access Token Refreshed"
        )
      );
  } catch (error) {
    throw new ApiError(
      401,
      error?.message || "Something went wrong in refreshing the token"
    );
  }
});

const changeCurrentPassword = asyncHandler(async (req, res) => {
  // Step 1: Read both passwords and find the authenticated account.
  const { oldPassword, newPassword } = req.body ?? {};

  if (!(oldPassword && newPassword)) {
    throw new ApiError(
      400,
      "Both the current password and new password are required"
    );
  }

  const user = await User.findById(req?.user._id);
  if (!user) {
    throw new ApiError(401, "Unauthorize Access");
  }

  // Step 2: Verify the submitted current password.
  if (!(await user.isPasswordCorrect(oldPassword))) {
    throw new ApiError(401, "Old Password does not match");
  }

  // Step 3: Reject a new password identical to the current password.
  if (oldPassword === newPassword) {
    throw new ApiError(
      400,
      "The new password must be different from the current password"
    );
  }

  // Step 4: Assign and save the new password.
  user.password = newPassword; // set new password
  await user.save({ validateBeforeSave: false });

  // Step 5: Return 200 OK after the password change.
  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password Changed Successfully"));
});

const getCurrentUser = asyncHandler(async (req, res) => {
  // Step 1: Return the authenticated user supplied by JWT middleware.
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current user fetched successfully"));
});

const updateAccountDetails = asyncHandler(async (req, res) => {
  // Step 1: Read the requested account fields and require at least one value.
  const { fullName, email } = req.body;
  if (!(fullName || email)) {
    throw new ApiError(400, "Fullname or Email are not exist");
  }

  // Step 2: Update the authenticated user's account fields and exclude the password from the returned document.
  const user = await User.findByIdAndUpdate(
    req?.user._id,
    {
      $set: { fullName, email }, // we use js shorthand property like {fullname: fullName}
    },
    { new: true }
  ).select("-password");

  // Step 3: Return 200 OK with the updated user.
  return res
    .status(200)
    .json(new ApiResponse(200, user, "Account details Updated Successfully"));
});

const updateUserAvatar = asyncHandler(async (req, res) => {
  // Step 1: Get the uploaded avatar path from Multer and require the file.
  const avatarLocalPath = req.file?.path;

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar Not Found");
  }

  // Step 2: Upload the replacement avatar to Cloudinary and require its URL.
  const avatar = await uploadOnCloudinary(avatarLocalPath);

  if (!avatar?.url) {
    throw new ApiError(400, "Error while uploading on Avatar");
  }

  // Step 3: Retrieve the current user to keep the old avatar URL.
  const userId = await User.findById(req.user?._id);

  // Step 4: Save the new avatar URL and retrieve the updated user without the password.
  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      $set: { avatar: avatar.url },
    },
    {
      new: true,
    }
  ).select("-password");

  // Step 5: Delete the previous avatar from Cloudinary after the database update.
  await deleteOnCloudinary(userId.avatar, "image");

  // Step 6: Return 200 OK with the updated user.
  return res
    .status(200)
    .json(new ApiResponse(200, user, "Avatar Updated successfully"));
});

const updateUserCoverImage = asyncHandler(async (req, res) => {
  // Step 1: Get the uploaded cover image path and require the file.
  const coverImageLocalPath = req.file?.path;
  if (!coverImageLocalPath) {
    throw new ApiError(400, "coverImage Not Found");
  }

  // Step 2: Upload the cover image to Cloudinary and check that a URL was returned.
  const coverImage = await uploadOnCloudinary(coverImageLocalPath);

  if (!coverImage?.url) {
    throw new ApiError(400, "Error while uploading on coverImage");
  }

  // Step 3: Update the authenticated user's cover image URL.
  const user = await User.findByIdAndUpdate(
    req?.user._id,
    {
      $set: { coverImage: coverImage.url || "" },
    },
    {
      new: true,
    }
  ).select("-password");

  // Step 4: Return 200 OK with the updated user.
  return res
    .status(200)
    .json(new ApiResponse(200, user, "coverImage Updated successfully"));
});

const getUserChannelProfile = asyncHandler(async (req, res) => {
  // Step 1: Read and validate the channel username.
  const { username } = req.params;

  if (!username?.trim()) {
    throw new ApiError(400, "Username is missing");
  }

  // Step 2: Aggregate the matching user and look up subscribers and subscribed channels.
  const channel = await User.aggregate([
    {
      $match: {
        username: username?.trim().toLowerCase(),
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "channel",
        as: "subscribers",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "subscriber",
        as: "subscribedTo",
      },
    },
    {
      $addFields: {
        subscriberCount: {
          $size: "$subscribers",
        },
        channelSubscribedToCount: {
          $size: "$subscribedTo",
        },
        isSubscribed: {
          $cond: {
            if: { $in: [req.user?._id, "$subscribers.subscriber"] },
            then: true,
            else: false,
          },
        },
      },
    },
    {
      $project: {
        fullname: 1,
        username: 1,
        subscriberCount: 1,
        channelSubscribedToCount: 1,
        isSubscribed: 1,
        avatar: 1,
        coverImage: 1,
        email: 1,
      },
    },
  ]);

  // Step 3: Check whether the aggregation returned a channel.
  if (!channel?.length) {
    throw new ApiError(400, "Channel does not Exist!");
  }

  // Step 4: Return the channel profile and subscription information with 200 OK.
  return res
    .status(200)
    .json(new ApiResponse(200, channel[0], "Channel fetched Successfully"));
});

/*
Alternative to getUserChannelProfile without $lookup.
This is a reference only. Import Subscription before enabling it.

const getUserChannelProfileWithoutLookup = asyncHandler(async (req, res) => {
    const { username } = req.params;

    if (!username?.trim()) {
        throw new ApiError(400, "Username is missing");
    }

    // Find the profile and read only the fields the response needs.
    const profile = await User.findOne({
        username: username.trim().toLowerCase()
    }).select("fullName username avatar coverImage email").lean();

    if (!profile) {
        throw new ApiError(400, "Channel does not Exist!");
    }

    const channelId = profile._id;

    // Count the people who subscribed to this channel.
    const subscriberCount = await Subscription.countDocuments({
        channel: channelId
    });

    // Count the channels that this profile subscribed to.
    const channelSubscribedToCount = await Subscription.countDocuments({
        subscriber: channelId
    });

    // Check if the logged-in user subscribed to this channel.
    const viewerId = req.user?._id;
    const isSubscribed = viewerId
        ? Boolean(await Subscription.exists({
            subscriber: viewerId,
            channel: channelId
        }))
        : false;

    const channel = {
        ...profile,
        subscriberCount,
        channelSubscribedToCount,
        isSubscribed
    };

    return res.status(200).json(
        new ApiResponse(200, channel, "Channel fetched Successfully")
    );
});
*/

const getWatchHistory = asyncHandler(async (req, res) => {
  // Step 1: Aggregate the authenticated user's document and populate the watch-history videos.
  const user = await User.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(req.user?._id),
      },
    },
    {
      $lookup: {
        from: "videos",
        localField: "watchHistory",
        foreignField: "_id",
        as: "watchHistory",
        pipeline: [
          {
            $lookup: {
              from: "users",
              localField: "owner",
              foreignField: "_id",
              as: "owner",
              pipeline: [
                {
                  $project: {
                    fullName: 1,
                    username: 1,
                    email: 1,
                    avatar: 1,
                  },
                },
              ],
            },
          },
          {
            $addFields: {
              owner: {
                $first: "$owner",
              },
            },
          },
        ],
      },
    },
  ]);

  // Step 2: Return the populated watch history with 200 OK.
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        user[0].watchHistory,
        "Watch History Fetched Successfully"
      )
    );
});

const generateAccessAndRefreshToken = async (userId) => {
  try {
    // Step 1: Find the user and generate the access and refresh tokens.
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    // Save it in  DB here!
    // Step 2: Store the refresh token and save the user document.
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    // Step 3: Return both generated tokens; map generation failures to an API error.
    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      error?.message ||
        "Something went wrong while generating refresh and access token"
    );
  }
};

export {
  registerUser,
  loginUser,
  logoutUser,
  refreshAcessToken,
  changeCurrentPassword,
  getCurrentUser,
  updateAccountDetails,
  updateUserAvatar,
  updateUserCoverImage,
  getUserChannelProfile,
  getWatchHistory,
};

// =========================================================================
// REGISTER USER FLOW STEPS:
// =========================================================================
// 1. Get user details from frontend (req.body)
// 2. Validate input fields (ensure no field is empty/missing)
// 3. Check if username or email already exists in the database
// 4. Retrieve local paths of uploaded files (avatar & cover image) from multer
// 5. Ensure avatar file is provided
// 6. Upload avatar and cover image files to Cloudinary
// 7. Check if avatar was successfully uploaded to Cloudinary
// 8. Create and save new user in database (hash password automatically via pre-hook)
// 9. Fetch saved user object excluding password and refreshToken
// 10. Check if user was successfully created
// 11. Send success response back to frontend

// =========================================================================
// LOGIN USER FLOW STEPS:
// =========================================================================
// 1. Get username and password click login
// 2. Validate input fields (ensure no field is empty/missing)
// 3. validate username and password and find that user that have already exist
// 4. genearte the access token and refresh token
// 5. store refresh token in db and access token in http-only coockies

// =========================================================================
// IMPORTANT NOTE: COOKIE SECURITY & CONTROL
// =========================================================================
// Cookies are fully editable by the end user. Because cookies are stored
// on the client side (in the user's browser), the user has complete control
// over them. Anyone can view, modify, or delete their cookies at any time.

// =========================================================================
// IMPORTANT NOTE: THROWING ERRORS VS RETURNING SUCCESS RESPONSES
// =========================================================================
// 1. We use "throw" for errors (like ApiError) to instantly stop the code
//    execution and send the error to Express's error handler.
// 2. We do NOT use "throw" for success (like ApiResponse). Instead, we
//    simply "return" the response because everything worked correctly.

// =========================================================================
// IMPORTANT NOTE: OBJECTID IN AGGREGATION PIPELINES
// =========================================================================
// In normal queries (like findById), Mongoose automatically converts a string ID to an ObjectId.
// In aggregation pipelines, Mongoose does not do this conversion.
// So, we must convert it manually using: new mongoose.Types.ObjectId(req.user?._id)
