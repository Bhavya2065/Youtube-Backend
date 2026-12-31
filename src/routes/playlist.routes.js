import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { addVideosToPlaylist, createPlaylist, getAllPlaylists, getPlaylistById, removePlaylist, removeVideosFromPlaylist, updatePlaylist } from "../controllers/playlist.controller.js";

const router = Router();

router.use(verifyJWT)

router.route('/createPlaylist').post(createPlaylist)
router.route('/removePlaylist/p/:id').delete(removePlaylist)
router.route('/addVideos/p/:id').patch(addVideosToPlaylist)
router.route('/removeVideos/p/:id').patch(removeVideosFromPlaylist)
router.route('/fetchAllPlaylists').get(getAllPlaylists)
router.route('/updatePlaylist/p/:id').patch(updatePlaylist)
router.route('/getPlayList/p/:id').get(getPlaylistById)

export default router;