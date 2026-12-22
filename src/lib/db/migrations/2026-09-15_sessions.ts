import { type Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
	// Create a new users table
	await db.schema
		.createTable("sessions")
		.addColumn("id", "text", (col) => col.notNull().primaryKey())
		.addColumn("userId", "text", (col) => col.notNull().references("users.id"))
		.addColumn("createdAt", "text", (col) => col.notNull())
		.addColumn("ipAddress", "text", (col) => col.notNull())
		.addColumn("userAgent", "text", (col) => col.notNull())
		.execute();

	// Create a new access grants table
	await db.schema
		.createTable("accessGrants")
		.addColumn("id", "text", (col) => col.notNull().primaryKey())
		.addColumn("userId", "text", (col) => col.notNull().references("users.id"))
		.addColumn("createdAt", "text", (col) => col.notNull())
		.addColumn("scope", "bigint", (col) => col.notNull())
		.execute();
}
