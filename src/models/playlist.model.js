import mongoose, { Schema } from "mongoose";

const playlistSchema = new Schema({
    name: {
        type: String,
        trim: true,
        required: true
    },
    description: {
        type: String,
        trim: true
    },
    videos: [
        {
            type: mongoose.Types.ObjectId,
            ref: "Video"
        }
    ],
    owner: {
        type: mongoose.Types.ObjectId,
        ref: "User"
    }
}, { timestamps: true })

playlistSchema.index({owner: 1, name: 1}, {unique: true});

export const Playlist = mongoose.model("Playlist", playlistSchema)