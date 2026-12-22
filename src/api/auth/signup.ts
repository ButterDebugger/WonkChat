import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { SessionEnv } from "../oauth/session";
import { ErrorSchema } from "../../lib/validation";
import { createNewUser } from "../../lib/db/queries/users";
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
		const newUser = await createNewUser(username, password);

		if (newUser === null)
			// NOTE: This could also mean there was an internal error
			return ctx.json(
				{
					success: false,
					message: "Username is already in use",
					code: 402,
				},
				400,
			);

		// Return successful request
		return ctx.json(
			{
				success: true,
			},
			200,
		);
	},
);
