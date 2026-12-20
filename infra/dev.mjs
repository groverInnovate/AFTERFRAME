import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const local = process.env.AF_LOOPBACK === "1";
const out = local ? "build/loopback" : "build/dev";
mkdirSync(out, { recursive: true });
await build({
	entryPoints: ["src/aws.ts"],
	platform: "node",
	target: "node22",
	bundle: true,
	format: "cjs",
	minify: true,
	outfile: `${out}/index.js`,
});
execFileSync("zip", ["-q", "-X", "handler.zip", "index.js"], { cwd: out });
const ref = (Ref) => ({ Ref }),
	get = (name, key = "Arn") => ({ "Fn::GetAtt": [name, key] }),
	sub = (s) => ({ "Fn::Sub": s });
const r = {};
function add(id, type, props) {
	r[id] = { Type: `AWS::${type}`, Properties: props };
}
const param = { Type: "String" };
const parameters = {
	Artifacts: param,
	CodeKey: param,
	LabHash: { ...param, AllowedPattern: "[a-f0-9]{64}" },
	OriginToken: { ...param, NoEcho: true, AllowedPattern: "[a-f0-9]{64}" },
};
const bucket = {
	PublicAccessBlockConfiguration: {
		BlockPublicAcls: true,
		BlockPublicPolicy: true,
		IgnorePublicAcls: true,
		RestrictPublicBuckets: true,
	},
	BucketEncryption: {
		ServerSideEncryptionConfiguration: [
			{ ServerSideEncryptionByDefault: { SSEAlgorithm: "AES256" } },
		],
	},
	OwnershipControls: { Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }] },
};
const base = { AWSTemplateFormatVersion: "2010-09-09" };
const save = (name, obj) =>
	writeFileSync(
		`${out}/${name}.json`,
		JSON.stringify({ ...base, ...obj }, null, 2),
	);
add("Artifacts", "S3::Bucket", bucket);
const budgetRequest = {
	Budget: {
		BudgetName: "afterframe-dev-account-guard",
		BudgetLimit: { Amount: "5", Unit: "USD" },
		TimeUnit: "MONTHLY",
		BudgetType: "COST",
	},
	NotificationsWithSubscribers: [50, 100].map((Threshold) => ({
		Notification: {
			ComparisonOperator: "GREATER_THAN",
			NotificationType: "ACTUAL",
			ThresholdType: "PERCENTAGE",
			Threshold,
		},
		Subscribers: [],
	})),
};
writeFileSync(out + "/budget.json", JSON.stringify(budgetRequest));
save("bootstrap", {
	Resources: r,
	Outputs: { Bucket: { Value: ref("Artifacts") } },
});
delete r.Artifacts;

add("Web", "S3::Bucket", bucket);
add("Media", "S3::Bucket", {
	...bucket,
	LifecycleConfiguration: {
		Rules: [
			{
				Id: "Fallback",
				Status: "Enabled",
				ExpirationInDays: 1,
				AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
			},
		],
	},
	CorsConfiguration: {
		CorsRules: [
			{
				AllowedMethods: ["GET", "PUT"],
				AllowedOrigins: [
					{ "Fn::Join": ["", ["https://", get("Site", "DomainName")]] },
				],
				AllowedHeaders: [
					"content-type",
					"if-none-match",
					"x-amz-checksum-sha256",
				],
				MaxAge: 60,
			},
		],
	},
});
add("Rooms", "DynamoDB::Table", {
	BillingMode: "PAY_PER_REQUEST",
	AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
	KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
	TimeToLiveSpecification: { AttributeName: "ttl", Enabled: true },
	SSESpecification: { SSEEnabled: true },
});
const allow = (Action, Resource) => ({ Effect: "Allow", Action, Resource });
const objects = sub("arn:aws:s3:::${Media}/*");
for (const [id, entry, access] of [
	["Validator", "verify", [allow("s3:GetObject", objects)]],
	[
		"Cleaner",
		"purge",
		[
			allow("s3:DeleteObject", objects),
			allow(["dynamodb:Scan", "dynamodb:DeleteItem"], get("Rooms")),
		],
	],
	[
		"Api",
		"handler",
		[
			allow(["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], objects),
			allow(["dynamodb:GetItem", "dynamodb:PutItem"], get("Rooms")),
			allow("lambda:InvokeFunction", get("Validator")),
		],
	],
]) {
	const name = `afterframe-dev-${entry}`;
	add(`${id}Log`, "Logs::LogGroup", {
		LogGroupName: `/aws/lambda/${name}`,
		RetentionInDays: 7,
	});
	add(`${id}Role`, "IAM::Role", {
		AssumeRolePolicyDocument: {
			Version: "2012-10-17",
			Statement: [
				{
					Effect: "Allow",
					Principal: { Service: "lambda.amazonaws.com" },
					Action: "sts:AssumeRole",
				},
			],
		},
		Policies: [
			{
				PolicyName: `afterframe-${entry}`,
				PolicyDocument: {
					Version: "2012-10-17",
					Statement: [
						...access,
						allow(
							["logs:CreateLogStream", "logs:PutLogEvents"],
							get(`${id}Log`),
						),
					],
				},
			},
		],
	});
	add(id, "Lambda::Function", {
		FunctionName: name,
		Runtime: "nodejs22.x",
		Role: get(`${id}Role`),
		Code: { S3Bucket: ref("Artifacts"), S3Key: ref("CodeKey") },
		Handler: `index.${entry}`,
		Timeout: id === "Validator" ? 15 : 25,
		MemorySize: id === "Validator" ? 1024 : 256,
		Environment: {
			Variables: {
				MEDIA: ref("Media"),
				...(id === "Validator" ? {} : { TABLE: ref("Rooms") }),
				...(id === "Api"
					? { VALIDATOR: ref("Validator"), ORIGIN_TOKEN: ref("OriginToken") }
					: {}),
			},
		},
	});
}
add("Sweep", "Events::Rule", {
	ScheduleExpression: "rate(5 minutes)",
	Targets: [{ Arn: get("Cleaner"), Id: "Purge" }],
});
add("SweepGrant", "Lambda::Permission", {
	Action: "lambda:InvokeFunction",
	FunctionName: ref("Cleaner"),
	Principal: "events.amazonaws.com",
	SourceArn: get("Sweep"),
});
add("Http", "ApiGatewayV2::Api", {
	Name: "afterframe-dev",
	ProtocolType: "HTTP",
});
add("RouteTarget", "ApiGatewayV2::Integration", {
	ApiId: ref("Http"),
	IntegrationType: "AWS_PROXY",
	IntegrationUri: get("Api"),
	PayloadFormatVersion: "2.0",
});
add("Route", "ApiGatewayV2::Route", {
	ApiId: ref("Http"),
	RouteKey: "POST /v1/{proxy+}",
	Target: { "Fn::Join": ["", ["integrations/", ref("RouteTarget")]] },
});
add("Stage", "ApiGatewayV2::Stage", {
	ApiId: ref("Http"),
	StageName: "$default",
	AutoDeploy: true,
	DefaultRouteSettings: { ThrottlingRateLimit: 5, ThrottlingBurstLimit: 12 },
});
add("GatewayGrant", "Lambda::Permission", {
	Action: "lambda:InvokeFunction",
	FunctionName: ref("Api"),
	Principal: "apigateway.amazonaws.com",
	SourceArn: sub(
		"arn:aws:execute-api:${AWS::Region}:${AWS::AccountId}:${Http}/*/POST/v1/*",
	),
});
add("Origin", "CloudFront::OriginAccessControl", {
	OriginAccessControlConfig: {
		Name: "afterframe-dev-web",
		OriginAccessControlOriginType: "s3",
		SigningBehavior: "always",
		SigningProtocol: "sigv4",
	},
});
const edge = readFileSync("infra/edge.js", "utf8").replace(
	"LAB_HASH",
	"${LabHash}",
);
add("Gate", "CloudFront::Function", {
	Name: "afterframe-dev-access",
	AutoPublish: true,
	FunctionCode: sub(edge),
	FunctionConfig: {
		Comment: "Private lab access",
		Runtime: "cloudfront-js-2.0",
	},
});
const common = {
	ViewerProtocolPolicy: "https-only",
	FunctionAssociations: [
		{ EventType: "viewer-request", FunctionARN: get("Gate", "FunctionARN") },
	],
	CachePolicyId: "4135ea2d-6df8-44a3-9df3-4b5a84be39ad",
};
add("Site", "CloudFront::Distribution", {
	DistributionConfig: {
		Enabled: true,
		DefaultRootObject: "index.html",
		Comment: "AFTERFRAME dev",
		Origins: [
			{
				Id: "web",
				DomainName: get("Web", "RegionalDomainName"),
				OriginAccessControlId: ref("Origin"),
				S3OriginConfig: { OriginAccessIdentity: "" },
			},
			{
				Id: "api",
				DomainName: sub("${Http}.execute-api.${AWS::Region}.amazonaws.com"),
				CustomOriginConfig: {
					OriginProtocolPolicy: "https-only",
					OriginSSLProtocols: ["TLSv1.2"],
				},
				OriginCustomHeaders: [
					{ HeaderName: "x-origin-token", HeaderValue: ref("OriginToken") },
				],
			},
		],
		DefaultCacheBehavior: { ...common, TargetOriginId: "web", Compress: true },
		CacheBehaviors: [
			{
				...common,
				PathPattern: "/v1/*",
				TargetOriginId: "api",
				AllowedMethods: [
					"GET",
					"HEAD",
					"OPTIONS",
					"PUT",
					"PATCH",
					"POST",
					"DELETE",
				],
				OriginRequestPolicyId: "b689b0a8-53d0-40ab-baf2-68738e2966ac",
			},
		],
	},
});
for (const id of ["Web", "Media"]) {
	const arn = get(id),
		all = sub(`arn:aws:s3:::\${${id}}/*`);
	const Statement = [
		{
			Effect: "Deny",
			Principal: "*",
			Action: "s3:*",
			Resource: [arn, all],
			Condition: { Bool: { "aws:SecureTransport": "false" } },
		},
	];
	if (id === "Web")
		Statement.push({
			...allow("s3:GetObject", all),
			Principal: { Service: "cloudfront.amazonaws.com" },
			Condition: {
				StringEquals: {
					"AWS:SourceArn": sub(
						"arn:aws:cloudfront::${AWS::AccountId}:distribution/${Site}",
					),
				},
			},
		});
	add(`${id}Policy`, "S3::BucketPolicy", {
		Bucket: ref(id),
		PolicyDocument: { Version: "2012-10-17", Statement },
	});
}
assert.ok(
	Object.values(r.Media.Properties.PublicAccessBlockConfiguration).every(
		Boolean,
	),
);
if (local) {
	for (const id of ["Web", "WebPolicy", "Gate", "Origin", "Site"]) delete r[id];
	delete parameters.LabHash;
	r.Media.Properties.CorsConfiguration.CorsRules[0].AllowedOrigins = [
		"http://127.0.0.1:4179",
		...(process.env.AF_PHONE === "1"
			? ["https://afterframe-mumbai.vercel.app"]
			: []),
	];
}
save("stack", {
	Parameters: parameters,
	Resources: r,
	Outputs: {
		...(local
			? { Gateway: { Value: ref("Http") } }
			: {
					Domain: { Value: get("Site", "DomainName") },
					Web: { Value: ref("Web") },
				}),
		Media: { Value: ref("Media") },
		Rooms: { Value: ref("Rooms") },
	},
});
console.log(
	"Offline package",
	createHash("sha256")
		.update(readFileSync(`${out}/handler.zip`))
		.digest("hex")
		.slice(0, 12),
);
