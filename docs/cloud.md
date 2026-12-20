# Mumbai operations
No production approval. Bootstrap stack afterframe-dev-bootstrap creates an encrypted artifact bucket. The separate $5 monthly account cost budget is configured with 50% and 100% actual-cost email notifications. This includes unrelated account spend and may be delayed. No hard cap. Verify account, region, template permissions, concurrency, billing contact and budget before app resources. Automated tests use only generated media. No study recordings uploaded.

## Public hackathon deployment

The live [workspace](https://afterframe-mumbai.vercel.app) uses the Mumbai development stack with a Vercel function in bom1. Public visitors can create requests. The Lambda checks separate random credentials for owners, invitees, uploads and withdrawals. The link fragment is removed from the address bar when the app reads it. Keep the owner and receipt tabs. A sound fingerprint may reveal recognizable audio. Vercel processes names, event details, fingerprints, role credentials and signed URL responses. Excerpts travel directly between browsers and private S3. Never record request bodies, headers, invite URLs or response bodies in logs.

- The bucket allows GET and PUT from the exact HTTPS origin and the existing 127.0.0.1 fallback. Public access stays blocked. Reproduce the deployed template with `AF_LOOPBACK=1 AF_PHONE=1 npm run infra:synth`. The same flags are required on future synthesis to retain the second origin. Check with `AF_PHONE=1 node tests/loopback.mjs` while port 4179 is free.
- `npm run build:public` stages only client assets and the bundled bridge in `build/phone`. Use the linked afterframe-mumbai Vercel project from that directory only. The sensitive production variable AF_CONFIG holds the API ID, origin token and SHA-256 host-code hash for private fallback. The host code remains in a private local file. Never use a VITE-prefixed variable for credentials. Do not deploy the repository root.
- The bridge validates origin, method, bearer format, routes, size and request schemas. Per warm instance it allows five creations per client and thirty total per ten minutes. Upload and playback grants each have limits of 24 per client and 100 total in ten minutes. Client counters use a temporary keyed digest of the network address. Cold starts and multiple instances reset or divide these counters. API Gateway also throttles the shared stage at five requests per second with burst twelve. These are abuse controls, not a spending cap. Hosts poll less frequently when idle or hidden and back off on errors.
- To suspend open creation, rebuild with `npm run build:phone` and deploy the gated staging directory after authorization, or roll back to the verified private deployment. Verify an anonymous browser sees a host prompt. Existing public hosts would need private access to manage requests after rollback. Guests with a valid link can still join. Close requests before a planned switch. Remove the Vercel project and its sensitive setting when permanently retiring the backend, with teardown approval.
- For an authorized synthetic live test, use `AF_URL=https://afterframe-mumbai.vercel.app node tests/tool.mjs`. Add `AF_WEBKIT=1` for a WebKit guest. These checks use the real service and clean up the test request. Keep them out of CI.

## Exposure and limits
Assume a single 10-minute room, two devices, one 8-second 5 MiB clip, one playback, 350 polls, one tiny descriptor in DynamoDB, 1 GiB validator for up to 15 seconds and 256 MiB coordinator. Mumbai S3 Standard lists $0.025/GB-month (https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/ap-south-1/index.json). Allowing $0.20/GB egress, $0.000025 per GB-second, $5 per million API requests and 0.5 seconds per poll, modeled transfer, compute, API and storage cost under $0.01 per such test before logs, database, edge and tax. These are planning allowances, no free tier assumed. Ten 30 MiB clips and repeated downloads cost more. Fixed sweep every 5 minutes gives about 8,640 invocations per 30 days. Check actual charges, alerts and quotas. No promise of zero charges.

The alternative CloudFront template uses one private CloudFront distribution with a code gate, OAC to private S3 and origin header to HTTP API. Five API requests/s and burst 12. Three functions, one table, two app buckets plus artifact storage. Each room ≤24 h and 10 grants. Descriptor and hashed capabilities in the conditional room item. Checksum-bound signed PUT (45 s, conditional creation), isolated validation Lambda, owner-only GET grant up to 10 s. Same private object changes visibility by state, no copy. Delete invalidates metadata access first, then S3. Sweep retries and handles late writes, with daily S3 and DynamoDB TTL backstops. In-flight transfers can outlive authorization. The CloudFront lab cookie is a shared test gate. Session exchange, robust abuse quotas, full media sanitation, audit and trusted phone testing remain open.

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
