import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { commentLike, getLikedVideos, postLike, videoLike } from "../controllers/like.controller.js";

const router = Router();

router.use(verifyJWT);
router.route('/v/:id')
    .post(videoLike)
router.route('/c/:id')
    .post(commentLike)
router.route('/p/:id')
    .post(postLike);
router.route('/likedVideos')
    .get(getLikedVideos);

export default router;