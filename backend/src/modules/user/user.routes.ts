import {Router} from 'express';
import { Login, SignUp, Logout, getUser, updateUser } from './user.controller';
import {authMiddleware} from "../../middlewares/auth.middleware";

const router = Router();

router.route("/").get(authMiddleware, getUser);
router.route("/login").post(Login);
router.route("/signup").post(SignUp);
router.route("/logout").post(Logout);
router.route("/").patch(authMiddleware, updateUser);

export default router;