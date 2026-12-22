import { getConnInfo } from "hono/bun";
import { rateLimiter } from "hono-rate-limiter";
import { createMiddleware } from "hono/factory";
import { sessionToken, type SessionEnv } from "./session.ts";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { ErrorSchema, PasswordSchema, UsernameSchema } from "../../lib/validation.ts";
import { createOrCompareUserProfile } from "../../lib/db/queries/users.ts";
import crypto from "node:crypto";

export const router = new OpenAPIHono<SessionEnv>();

const accessUsers = new Map<string, string>();
const accessExpiration = 60_000; // 1 minute

// Create rate limiter
const limiter = rateLimiter({
	windowMs: 5 * 60 * 1000, // 5 minutes
	limit: 20, // limit each IP to 20 requests per windowMs
	message: "Too many requests",
	keyGenerator: (ctx) => {
		const { remote } = getConnInfo(ctx);

		return `${remote.address}:${remote.port}`;
	},
	handler: (ctx, _next, options) => {
		return ctx.json(
			{
				success: false,
				message: options.message,
				code: 502,
			},
			429,
		);
	},
});

export const oauthLimiterMiddleware = createMiddleware((ctx, next) => limiter(ctx, next));

// Redirect login to actual login page
router.get("/login", (ctx) => {
	const { callback, challenge, state } = ctx.req.query();

	return ctx.redirect(
		`/ooauth/login?callback=${encodeURIComponent(callback)}&challenge=${encodeURIComponent(challenge)}&state=${encodeURIComponent(state)}`,
		302,
	);
});

// Add OAuth routes
router.openapi(
	createRoute({
		method: "post",
		path: "/token",
		middleware: [oauthLimiterMiddleware] as const,
		request: {
			body: {
				content: {
					"application/json": {
						schema: z.object({
							verifier: z.string(),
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
		tags: ["OAuth"],
	}),
	async (ctx) => {
		const { verifier } = ctx.req.valid("json");

		// Hash verifier
		const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

		// Get the token
		const token = accessUsers.get(challenge);

		if (typeof token !== "string")
			return ctx.json(
				{
					success: false,
					message: "Invalid verifier",
					code: 501,
				},
				400,
			);

		// Delete the challenge
		accessUsers.delete(challenge);

		return ctx.json(
			{
				success: true,
				token: token,
			},
			200,
		);
	},
);

router.openapi(
	createRoute({
		method: "post",
		path: "/authorize",
		middleware: [oauthLimiterMiddleware] as const,
		request: {
			body: {
				content: {
					"application/json": {
						schema: z.object({
							username: UsernameSchema,
							password: PasswordSchema,
							challenge: z.string(),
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
			500: {
				content: {
					"application/json": {
						schema: ErrorSchema,
					},
				},
				description: "Something went wrong internally",
			},
		},
		tags: ["OAuth"],
	}),
	async (ctx) => {
		const { username, password, challenge } = ctx.req.valid("json");

		// Create a user account
		const user = await createOrCompareUserProfile(username, password);

		if (user === null)
			// NOTE: This could also mean there was an internal error
			return ctx.json(
				{
					success: false,
					message: "Invalid credentials",
					code: 501,
				},
				400,
			);

		// Store access token
		const { token } = await sessionToken(user.id, username);

		accessUsers.set(challenge, token);
		setTimeout(() => accessUsers.delete(challenge), accessExpiration);

		return ctx.json(
			{
				success: true,
			},
			200,
		);
	},
);
