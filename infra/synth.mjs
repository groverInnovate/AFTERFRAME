import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const Resources = {};
for (const name of ["Descriptors", "Staging", "Approved"]) {
	Resources[name] = {
		Type: "AWS::S3::Bucket",
		Properties: {
			Tags: [
				{ Key: "Project", Value: "AFTERFRAME" },
				{ Key: "Environment", Value: "dev" },
			],
			BucketEncryption: {
				ServerSideEncryptionConfiguration: [
					{ ServerSideEncryptionByDefault: { SSEAlgorithm: "AES256" } },
				],
			},
			OwnershipControls: {
				Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }],
			},
			PublicAccessBlockConfiguration: {
				BlockPublicAcls: true,
				BlockPublicPolicy: true,
				IgnorePublicAcls: true,
				RestrictPublicBuckets: true,
			},
			LifecycleConfiguration: {
				Rules: [
					{
						Id: "Backstop",
						Status: "Enabled",
						ExpirationInDays: 1,
						AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
					},
				],
			},
		},
	};
	Resources[`${name}Policy`] = {
		Type: "AWS::S3::BucketPolicy",
		Properties: {
			Bucket: { Ref: name },
			PolicyDocument: {
				Version: "2012-10-17",
				Statement: [
					{
						Effect: "Deny",
						Principal: "*",
						Action: "s3:*",
						Resource: [
							{ "Fn::GetAtt": [name, "Arn"] },
							{ "Fn::Join": ["", [{ "Fn::GetAtt": [name, "Arn"] }, "/*"]] },
						],
						Condition: { Bool: { "aws:SecureTransport": "false" } },
					},
				],
			},
		},
	};
	assert.ok(
		Object.values(
			Resources[name].Properties.PublicAccessBlockConfiguration,
		).every(Boolean),
	);
}
mkdirSync("build", { recursive: true });
writeFileSync(
	"build/storage.json",
	JSON.stringify(
		{
			AWSTemplateFormatVersion: "2010-09-09",
			Description: "AFTERFRAME storage review only",
			Resources,
		},
		null,
		2,
	),
);
