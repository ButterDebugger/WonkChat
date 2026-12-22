import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { SessionEnv } from "../oauth/session";
import { ErrorSchema } from "../../lib/validation";
import { compareUserCredentials } from "../../lib/db/queries/users";
import { setCookie } from "hono/cookie";
import { authLimiterMiddleware } from "./ratelimiter";

export const router = new OpenAPIHono<SessionEnv>();

router.openapi(
	createRoute({
		method: "post",
		path: "/",
		middleware: [authLimiterMiddleware] as const,
		request: {
			body: {
				content: {
					"application/json": {
						schema: z.object({
							username: z.string(),
							password: z.string(),
						}),
					},
				},
			},
		},
		responses: {
			200: {
				description: "Success message",
			},
			400: {
				content: {
					"application/json": {
						schema: ErrorSchema,
					},
				},
				description: "Returns an error",
			},
		},
		tags: ["Auth"],
	}),
	async (ctx) => {
		const { username, password } = ctx.req.valid("json");

		if (typeof username !== "string" || typeof password !== "string")
			return ctx.json(
				{
					success: false as const,
					message: "Invalid body",
					code: 101,
				},
				400,
			);

		// Create a user account
		const correct = await compareUserCredentials(username, password);

		if (!correct)
			// NOTE: This could also mean there was an internal error
			return ctx.json(
				{
					success: false,
					message: "Invalid credentials",
					code: 501,
				},
				400,
			);

		//

		// TODO: generate token

		// setCookie(ctx, "cookie_name", "cookie_value");

		return ctx.json(
			{
				success: true,
			},
			200,
		);
	},
);
