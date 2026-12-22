import { rateLimiter } from "hono-rate-limiter";
import { getConnInfo } from "hono/bun";
import { createMiddleware } from "hono/factory";

const limiter = rateLimiter({
	windowMs: 60 * 1000, // 1 minute
	limit: 3, // limit each IP to 20 requests per windowMs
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

export const authLimiterMiddleware = createMiddleware((ctx, next) => limiter(ctx, next));
