import { Router } from "express";
import {
  forgotPasswordController,
  getMeController,
  googleCallback,
  loginController,
  logoutController,
  registerController,
  resetPasswordController,
  verifyEmailController,
} from "../controllers/auth.controller.js";
import {
  registerValidator,
  loginValidator,
} from "../validators/auth.validation.js";
import { authUser } from "../middlewares/auth.middleware.js";
import passport from "passport";

const authRouter = Router();

/**
 * @route POST /api/auth/register
 * @desc Register a new user
 * @access Public
 * @body { username, email, password }
 */
authRouter.post("/register", registerValidator, registerController);

/**
 * @route POST /api/auth/login
 * @desc Login a user
 * @access Public
 * @body { email, password }
 */

authRouter.post("/login", loginValidator, loginController);

/**
 * @route GET /api/auth/verify-email
 * @desc Verify user's email address
 * @access Public
 * @query { token }
 */
authRouter.get("/verify-email", verifyEmailController);

/**
 * @route GET /api/auth/get-me
 * @desc Get the authenticated user's information
 * @access Private
 * @cookie { token }
 */

authRouter.get("/get-me", authUser, getMeController);

/**
 * @route POST /api/auth/forgot-password
 * @desc Send a password reset email to the user
 * @access Public
 * @body { email }
 */

authRouter.post("/forgot-password", forgotPasswordController);

/**
 * @route POST /api/auth/reset-password
 * @desc Reset the user's password
 * @access Public
 * @body { token, newPassword }
 */
authRouter.post("/reset-password", resetPasswordController);

/**
 * @route GET /api/auth/logout
 * @desc Logout an user
 * @access Private
 */

authRouter.get("/logout", authUser, logoutController);

/**
 * @route GET /api/auth/google
 * @desc Authenticate user with Google OAuth
 * @access Public
 * @query { code }
 */
authRouter.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] }),
);

/**
 * @route GET /api/auth/google/callback
 * @desc Callback route for Google OAuth
 * @access Public
 * @query { code }
 */

authRouter.get(
  "/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect:
      process.env.NODE_ENV == "development"
        ? "http://localhost:5173/login"
        : "/login",
  }),
  googleCallback,
);

export default authRouter;
