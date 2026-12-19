# ADR 001 - Serverless backend for personal use

Accepted for the first implementation, 2026-12-19, [S01T03](https://github.com/deors/todo/issues/11).
Use AWS Lambda (TypeScript) and DynamoDB Standard on demand for the HTTPS
API and synchronization service. Preserve the v1 OpenAPI contract. The
initial design uses a Lambda Function URL, Cognito Lite for sign-in and
CloudWatch for redacted logs. Defer S3 until attachments. No resources
have been provisioned.

The estimated $0.03/month is acceptable for the additional execution
headroom during authentication, synchronization and imports. This avoids
depending on the Workers Free 10 ms CPU budget or a paid plan upgrade.
The trade-off is explicit coordination for ordered change feeds and
cascading deletes. Cloudflare remains a comparison baseline only.

## Reproducible monthly estimate

USD before tax, 30 days, AWS US East (N. Virginia), unused shared allowances,
no promotional credits. Reprice in the deployment region. One direct-login
user, two devices, 10,000 existing tasks, 100 single-record edits/day.
Assume each stored item including metadata fits 1 KiB. Budget 0.05 GB
including related records, indexes, receipts and a rolling change log.
Measure actual size before import. Long notes and cascading deletes cost more.

- Each device polls every 15 minutes (192 pulls/day). One monthly full
  snapshot per device at 50 rows/page adds 400 requests. Total
  30 x (100 + 192) + 400 = 9,160 requests. Both devices consume all edits.
- 20,000 snapshot rows + 6,000 change rows. Budget 0.1 GB outbound/month
  including headers and empty polls, 1 KB redacted logs/request (~9 MB).
  Never log tokens or task content.
- Both use [Cognito Lite](https://aws.amazon.com/cognito/pricing/) with
  authorization code + PKCE, one of 10,000 included direct MAUs. Verify
  access tokens locally with cached public keys. Excludes SMS, custom
  email delivery, federation and paid security features.

| Monthly cost | Workers + D1 Free | Lambda + DynamoDB Standard on demand |
| --- | --- | --- |
| HTTPS and compute | $0. Even both snapshots on one day give 692 requests vs 100,000/day. CPU ceiling 10 ms/request. | $0. Lambda Function URL with bearer validation in code. At 128 MiB and 100 ms billed per call, 114.5 GB-s vs 400,000 GB-s and 1M requests included. |
| Reads and writes | $0. Budget 10 indexed row reads/request plus returned rows, at most 27,120/day vs 5M. Allow 10 writes/edit including indexes, 1,000/day vs 100,000. | $0.015 writes + $0.005 reads. Four transactional items/edit including account sequence, 2 units each, 24,000 WRUs at $0.625/M. Budget 40,000 RRUs at $0.125/M including empty queries and metadata. |
| Storage and recovery | $0. 500 MB/database, 5 GB/account. Time Travel covers 7 days. | $0 storage within 25 GB. Continuous recovery about $0.010 at $0.20/GB-month for 0.05 GB, up to 35 days. |
| Logs and transfer | $0. Workers Logs 200,000 events/day, 3 days retention. No standard egress fee. | $0 within CloudWatch 5 GB allowance and shared 100 GB internet egress/month. |
| Estimated total | **$0** | **~$0.03** |

AWS assumes one region, no gateway, VPC NAT or provisioned concurrency.
Function URL requests can incur compute cost even for invalid tokens.
Cloudflare free limits can stop writes or requests. Paid Workers starts
at $5/month. A frequent unindexed 10,000-row scan across 692 calls would
exceed the free daily read quota. Index by owner and sequence and by parent.
Throttle initial imports separately. Alert at 80% of limits. Monitor actual
row counts and CPU including token verification, snapshot encoding and GC.
Neither recovery window replaces independent export. Test restore before
real data, invalidate cursors after restore and reconcile queued edits.

Sources for the estimates

- [Workers and logs](https://developers.cloudflare.com/workers/platform/pricing/),
  [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/),
  [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [Lambda](https://aws.amazon.com/lambda/pricing/),
  [DynamoDB](https://aws.amazon.com/dynamodb/pricing/),
  [continuous backups](https://aws.amazon.com/blogs/aws/new-amazon-dynamodb-continuous-backups-and-point-in-time-recovery-pitr/),
  [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/),
  [transfer](https://aws.amazon.com/about-aws/global-infrastructure/global-network/faqs/)

## Atomicity and deployment gates

[TypeScript proof](atomic.test.ts) exercises one record, one feed entry and
one mutation receipt per write. Both local engines passed commit, rejected
revision, duplicate receipt rollback and two concurrent writers with exactly
one winner. The tests inspect all persisted rows after each attempt.

- [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/)
  rolls back on SQL failure. A conditional update affecting zero rows is a
  successful statement. Check changes() in the immediately following insert
  with a CHECK constraint. A duplicate receipt fails the last insert.
- [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html)
  use conditional puts. The 100-item and 4 MB limits constrain atomic cascades.

## AWS implementation and deployment gates

The proof uses a single task revision as a stand-in for ordering. For
multi-record sync, read the account sequence and conditionally advance it
in the same TransactWriteItems call as the revision-checked record, ordered
feed entry and unique mutation receipt. On contention, reread the sequence
and retry only if the base revision still matches. Store a request fingerprint
and result so duplicate keys replay matching results and reject mismatches.
Expire cursors before pruning history and retain deletion markers long
enough for offline recovery.

Before deployment, verify owner isolation, token validation, concurrent
edits across records, snapshot consistency, recovery and actual cost in
an isolated AWS environment. Resolve subtree deletes that exceed one
transaction before enabling them. Reject oversized operations before any
write until atomic visibility is guaranteed. Local tests do not establish
hosted latency, billing or production capacity.

## Run locally

Use Node 22.24 or compatible Node 22 with type stripping, and Java 25.
From an extracted [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html)
distribution (tested with 1.25.1), run on an isolated machine with port
18000 free. Keep the local emulator inaccessible from external networks.

    java "-Djava.library.path=./DynamoDBLocal_lib" -jar DynamoDBLocal.jar -inMemory -port 18000 -disableTelemetry

From backend/feasibility in a second terminal run

    npm ci
    npm test

Stop Java afterwards. Miniflare starts and stops in the test. DynamoDB uses
dummy credentials, loopback and a unique temporary table. This experiment
has an isolated lockfile to keep emulator dependencies out of the service.
