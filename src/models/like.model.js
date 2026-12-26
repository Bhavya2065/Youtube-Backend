import mongoose, { Schema } from "mongoose";

const likeSchema = new Schema({
    comment: {
        type: mongoose.Types.ObjectId,
        ref: "Comment"
    },
    video: {
        type: mongoose.Types.ObjectId,
        ref: "Video"
    },
    likedBy: {
        type: mongoose.Types.ObjectId,
        ref: "User"
    },
    post: {
        type: mongoose.Types.ObjectId,
        ref: "Post"
    },
}, { timestamps: true })

export const Like = mongoose.Model("Like", likeSchema)