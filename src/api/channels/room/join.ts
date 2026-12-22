import { getWaterfall } from "../../../sockets.ts";
import { authMiddleware, type SessionEnv } from "../../oauth/session.ts";
import { getRoomById, addUserToRoom } from "../../../lib/db/queries/rooms.ts";
import { getUserProfileByUsername } from "../../../lib/db/queries/users.ts";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { ErrorSchema, HttpSessionHeadersSchema, SnowflakeSchema } from "../../../lib/validation.ts";

const router = new OpenAPIHono<SessionEnv>();

router.openapi(
	createRoute({
		method: "post",
		path: "/:roomid/join",
		middleware: [authMiddleware] as const,
		request: {
			headers: HttpSessionHeadersSchema,
			params: z.object({
				roomid: SnowflakeSchema,
			}),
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
		tags: ["Rooms"],
	}),
	async (ctx) => {
		const tokenPayload = ctx.var.session;
		const { roomid } = ctx.req.valid("param");

		const userSession = await getUserProfileByUsername(tokenPayload.username);
		if (userSession === null)
			return ctx.json(
				{
					success: false,
					message: "User session does not exist",
					code: 507,
				},
				400,
			);

		if (!userSession)
			return ctx.json(
				{
					success: false,
					message: "User does not exist",
					code: 401,
				},
				400,
			);

		if (userSession.rooms.has(roomid))
			return ctx.json(
				{
					success: false,
					message: "Already joined this room",
					code: 302,
				},
				400,
			);

		const room = await getRoomById(roomid);

		if (room === null)
			return ctx.json(
				{
					success: false,
					message: "Room doesn't exist",
					code: 303,
				},
				400,
			);

		const success = await addUserToRoom(tokenPayload.username, roomid);

		if (success === null)
			return ctx.json(
				{
					success: false,
					message: "Internal server error",
					code: 106,
				},
				500,
			);

		for (const userId of room.members) {
			if (userId === tokenPayload.id) continue;

			const waterfall = getWaterfall(userId);
			if (waterfall === null) continue;

			waterfall.send({
				event: "roomMemberJoin",
				roomId: room.id,
				username: tokenPayload.username,
				timestamp: Date.now(),
			});
		}

		return ctx.json(
			{
				id: room.id,
				name: room.name,
				description: room.description,
				key: await room.armoredPublicKey,
				members: Array.from(room.members),
				success: true,
			},
			200,
		);
	},
);

export default router;
