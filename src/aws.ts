import { createHash } from "node:crypto";
import {
	type AttributeValue,
	DeleteItemCommand,
	DynamoDBClient,
	GetItemCommand,
	PutItemCommand,
	ScanCommand,
} from "@aws-sdk/client-dynamodb";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import {
	DeleteObjectCommand,
	GetObjectCommand,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ZodError } from "zod";
import { coordinate, type Media, type RecordState, type Store } from "./cloud";
import { validate } from "./service";

const db = new DynamoDBClient({});
const s3 = new S3Client({});
const functions = new LambdaClient({});
const TableName = process.env.TABLE,
	Bucket = process.env.MEDIA;
const file = (r: RecordState, c: Media) => ({
	Bucket,
	Key: `${r.id}/${c.id}.mp4`,
});
function seconds(r: RecordState, limit: number) {
	const ttl = Math.min(limit, Math.floor((r.expires - Date.now()) / 1000));
	if (ttl < 1) throw Error("Expired");
	return ttl;
}
const store: Store = {
	async load(id) {
		const { Item } = await db.send(
			new GetItemCommand({
				TableName,
				Key: { id: { S: id } },
				ConsistentRead: true,
			}),
		);
		return Item?.payload.S ? JSON.parse(Item.payload.S) : undefined;
	},
	async commit(r) {
		const rev = r.rev + 1;
		await db.send(
			new PutItemCommand({
				TableName,
				Item: {
					id: { S: r.id },
					payload: { S: JSON.stringify({ ...r, rev }) },
					rev: { N: String(rev) },
					ttl: { N: String(Math.ceil(r.expires / 1000) + 86400) },
				},
				ConditionExpression: r.rev
					? "rev = :expected"
					: "attribute_not_exists(id)",
				ExpressionAttributeValues: r.rev
					? { ":expected": { N: String(r.rev) } }
					: undefined,
			}),
		);
	},
	async put(r, c) {
		return getSignedUrl(
			s3,
			new PutObjectCommand({
				...file(r, c),
				ContentType: "video/mp4",
				ContentLength: c.bytes,
				IfNoneMatch: "*",
				ChecksumSHA256: Buffer.from(c.sha, "hex").toString("base64"),
			}),
			{
				expiresIn: seconds(r, 45),
				signableHeaders: new Set([
					"content-type",
					"content-length",
					"if-none-match",
				]),
				unhoistableHeaders: new Set(["x-amz-checksum-sha256"]),
			},
		);
	},
	async get(r, c) {
		return getSignedUrl(
			s3,
			new GetObjectCommand({
				...file(r, c),
				ResponseCacheControl: "private, no-store",
			}),
			{ expiresIn: seconds(r, 10) },
		);
	},
	async verify(r, c) {
		const res = await functions.send(
			new InvokeCommand({
				FunctionName: process.env.VALIDATOR,
				Payload: Buffer.from(
					JSON.stringify({
						key: file(r, c).Key,
						sha: c.sha,
						bytes: c.bytes,
						length: c.length,
					}),
				),
			}),
		);
		return (
			!res.FunctionError && Buffer.from(res.Payload ?? []).toString() === "true"
		);
	},
	async remove(r, c) {
		await s3.send(new DeleteObjectCommand(file(r, c)));
	},
};
export async function verify(e: {
	key: string;
	sha: string;
	bytes: number;
	length: number;
}) {
	if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.mp4$/.test(e.key) || e.bytes > 31457280)
		return false;
	const obj = await s3.send(new GetObjectCommand({ Bucket, Key: e.key }));
	if (!obj.Body || obj.ContentLength !== e.bytes) return false;
	const data = Buffer.from(await obj.Body.transformToByteArray());
	if (createHash("sha256").update(data).digest("hex") !== e.sha) return false;
	try {
		return Boolean(await validate(data, e.length));
	} catch {
		return false;
	}
}
export async function purge() {
	let cursor: Record<string, AttributeValue> | undefined;
	do {
		const page = await db.send(
			new ScanCommand({
				TableName,
				ExclusiveStartKey: cursor,
				ConsistentRead: true,
			}),
		);
		for (const item of page.Items ?? []) {
			const room: RecordState = JSON.parse(item.payload.S || "");
			const expired = room.expires <= Date.now();
			for (const c of room.clips)
				if (expired || c.removed) await store.remove(room, c);
			// Delay removing the tombstone until every issued PUT has elapsed.
			if (room.expires + 120000 < Date.now())
				await db.send(
					new DeleteItemCommand({
						TableName,
						Key: { id: item.id },
						ConditionExpression: "rev = :v",
						ExpressionAttributeValues: { ":v": item.rev },
					}),
				);
		}
		cursor = page.LastEvaluatedKey;
	} while (cursor);
}
type Event = {
	rawPath: string;
	headers: Record<string, string>;
	body: string;
	isBase64Encoded: boolean;
};
export async function handler(e: Event) {
	const send = (statusCode: number, data: unknown = {}) => ({
		statusCode,
		headers: {
			"content-type": "application/json",
			"cache-control": "no-store",
		},
		body: JSON.stringify(data),
	});
	const h = e.headers;
	if (
		!process.env.ORIGIN_TOKEN ||
		h["x-origin-token"] !== process.env.ORIGIN_TOKEN ||
		h["x-afterframe"] !== "1" ||
		e.isBase64Encoded ||
		!e.rawPath.startsWith("/v1/")
	)
		return send(403);
	try {
		const result = await coordinate(
			store,
			e.rawPath.slice(4),
			h.authorization?.replace(/^Bearer /, "") || "",
			e.body,
		);
		return send(result.status, result.data);
	} catch (e) {
		if (e instanceof SyntaxError || e instanceof ZodError) return send(400);
		if (e instanceof Error && e.name === "ConditionalCheckFailedException")
			return send(409);
		return send(503);
	}
}
