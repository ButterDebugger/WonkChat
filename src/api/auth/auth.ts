import { OpenAPIHono } from "@hono/zod-openapi";
import type { SessionEnv } from "../oauth/session";
import { router as loginRoute } from "./login";
import { router as signupRoute } from "./signup";

export const router = new OpenAPIHono<SessionEnv>();

// TODO: enable cors for this whole route

router.route("/login", loginRoute);
router.route("/signup", signupRoute);
