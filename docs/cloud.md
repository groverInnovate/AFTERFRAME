# Private Mumbai development rehearsal
No production approval. Bootstrap stack afterframe-dev-bootstrap creates an encrypted artifact bucket. The separate $5 monthly account cost budget is configured with 50% and 100% actual-cost email notifications. This includes unrelated account spend and may be delayed. No hard cap. Verify account, region, template permissions, concurrency, billing contact and budget before app resources. Only authorized synthetic test footage. No study recordings uploaded.

## Exposure and limits
Assume a single 10-minute room, two devices, one 8-second 5 MiB clip, one playback, 350 polls, one tiny descriptor in DynamoDB, 1 GiB validator for up to 15 seconds and 256 MiB coordinator. Mumbai S3 Standard lists $0.025/GB-month (https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/ap-south-1/index.json). Allowing $0.20/GB egress, $0.000025 per GB-second, $5 per million API requests and 0.5 seconds per poll, modeled transfer, compute, API and storage cost under $0.01 per such test before logs, database, edge and tax. These are planning allowances, no free tier assumed. Ten 30 MiB clips and repeated downloads cost more. Fixed sweep every 5 minutes gives about 8,640 invocations per 30 days. Check actual charges, alerts and quotas. No promise of zero charges.

One private CloudFront distribution with a code gate, OAC to private S3 and origin header to HTTP API. Five API requests/s and burst 12. Three functions, one table, two app buckets plus artifact storage. Each room ≤24 h and 10 grants. Descriptor and hashed capabilities in the conditional room item. Checksum-bound signed PUT (45 s, conditional creation), isolated validation Lambda, owner-only GET grant up to 10 s. Same private object changes visibility by state, no copy. Delete invalidates metadata access first, then S3. Sweep retries and handles late writes, with daily S3 and DynamoDB TTL backstops. In-flight transfers can outlive authorization. No public guest launch. Browser lab cookie is a shared test gate. Session exchange, robust abuse quotas, full media sanitation, audit and trusted phone testing remain open.

## Operations
Use Node 22, Python fixtures, AWS CLI v2 and scoped afterframe-dev profile. Keep the approved alert address outside the repo in ~/.afterframe/budget-email (mode 600). Run npm run preflight:dev. For authorized initial creation use AF_CONFIRM_DEV=afterframe-dev npm run deploy:dev. Dev refuses root and existing app stacks. Never commit the lab code in ~/.afterframe/lab-code. Run npm run smoke:dev with Chrome after deployment. Check CloudWatch errors and verify S3 emptiness after purge. Rollback failed creation using CloudFormation events and default rollback. For authorized full teardown only, AF_CONFIRM_DESTROY=afterframe-dev npm run destroy:dev empties project buckets and deletes both stacks, leaving the separately managed budget intact. Inspect stack events if creation failed before outputs were available. Verify absence of buckets, functions, table, logs, CDN, rule and budget. The local demo does not depend on AWS.

## Mumbai deployment notes, 19 December 2026

The account passed template validation, Lambda concurrency and budget verification. For a new temporary identity, allow IAM policies to propagate before starting the stack. API Gateway needs `apigateway:TagResource` on the project API and stages to propagate CloudFormation tags. The distribution then returned HTTP 403 requiring separate CloudFront account verification. An account support case is open. Wait for AWS confirmation before retrying. Keep the origin private and preserve the access gate.

A failed initial creation can leave a stack in `ROLLBACK_COMPLETE` with no outputs. The standard destroy path expects successful stack outputs. Check stack identity, tags, failed events and remaining resources before removing a failed stack record. For bootstrap cleanup, verify bucket ownership and inventory against the local handler archive before removing the matching artifact and deleting the bootstrap stack. Keep the separate alert budget.

## Private demo while CloudFront verification is pending

This alternative keeps the web build on a trusted Mac and shares the same Mumbai coordinator, validator, cleanup schedule, private media bucket, and DynamoDB implementation. It uses the same stack names as the CloudFront deployment. Deploy only one mode at a time. It does not publish a website. Only browsers on this machine can use invitation links. Other local programs can also reach the loopback server. Use synthetic fixtures and stop the server when finished.

From a clean checkout with generated fixtures, run the following checks before the first deployment.

```sh
AF_LOOPBACK=1 npm run infra:synth
npm run build:dev -- --outDir build/loopback/web
node tests/loopback.mjs
AF_LOOPBACK=1 node infra/manage.mjs check
```

With explicit deployment approval and the scoped profile, run `AF_LOOPBACK=1 AF_CONFIRM_DEV=afterframe-dev node infra/manage.mjs deploy`. The deployment writes the origin token outside the repository in a private file under ~/.afterframe. Never share that file. Start or restart with `node infra/loopback.mjs`. In another terminal run `AF_LOOPBACK=1 npm run smoke:dev`. Confirm withdrawal, deletion and an empty media bucket. Operation logs omit room IDs, authorization headers and signed URLs.

To remove a working loopback stack after teardown approval use `AF_LOOPBACK=1 AF_CONFIRM_DESTROY=afterframe-dev npm run destroy:dev`. Check that both stacks are gone. The budget remains independent.
