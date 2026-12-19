import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { Miniflare } from "miniflare";
import {
  DynamoDBClient, CreateTableCommand, DeleteTableCommand, PutItemCommand,
  ScanCommand, TransactWriteItemsCommand,
} from "@aws-sdk/client-dynamodb";

// One account and task. The task revision doubles as the feed sequence
// only in this single-record experiment.
async function prove(
  commit: (base: number, key: string) => Promise<unknown>,
  snapshot: () => Promise<Record<string, number>>,
) {
  await commit(1, "a");
  const expected = { task: 2, "change:2": 2, "receipt:a": 2 };
  assert.deepEqual(await snapshot(), expected);

  await assert.rejects(commit(1, "stale"));
  assert.deepEqual(await snapshot(), expected);
  await assert.rejects(commit(9, "future"));
  assert.deepEqual(await snapshot(), expected);
  await assert.rejects(commit(2, "a"));
  assert.deepEqual(await snapshot(), expected);

  const edits = await Promise.allSettled([commit(2, "b"), commit(2, "c")]);
  assert.equal(edits.filter(e => e.status === "fulfilled").length, 1);
  const winner = edits[0].status === "fulfilled" ? "b" : "c";
  assert.deepEqual(await snapshot(), {
    ...expected, task: 3, "change:3": 3, ["receipt:" + winner]: 3,
  });
}

test("D1 batch rolls back stale revisions and duplicate receipts", async t => {
  const mf = new Miniflare({
    modules: true, script: "export default { fetch() { return new Response() } }",
    d1Databases: ["DB"],
  });
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  await db.exec("CREATE TABLE state (k TEXT PRIMARY KEY, rev INTEGER NOT NULL, ok INTEGER DEFAULT 1 CHECK(ok=1))");
  await db.exec("INSERT INTO state(k,rev) VALUES ('task',1)");
  await prove(
    (base, key) => db.batch([
      db.prepare("UPDATE state SET rev=rev+1 WHERE k='task' AND rev=?").bind(base),
      // A zero-row UPDATE alone succeeds. Turn it into a constraint violation.
      db.prepare("INSERT INTO state VALUES (?, ?, changes())").bind("change:" + (base + 1), base + 1),
      db.prepare("INSERT INTO state(k,rev) VALUES (?, ?)").bind("receipt:" + key, base + 1),
    ]),
    async () => Object.fromEntries(
      await db.prepare("SELECT k,rev FROM state").raw<[string, number]>(),
    ),
  );
});

test("DynamoDB transaction rolls back stale revisions and duplicate receipts", async t => {
  const db = new DynamoDBClient({
    endpoint: "http://127.0.0.1:18000", region: "us-east-1",
    credentials: { accessKeyId: "local", secretAccessKey: "local" },
  });
  const TableName = "proof-" + randomUUID();
  await db.send(new CreateTableCommand({
    TableName, BillingMode: "PAY_PER_REQUEST",
    KeySchema: [{ AttributeName: "k", KeyType: "HASH" }],
    AttributeDefinitions: [{ AttributeName: "k", AttributeType: "S" }],
  }));
  t.after(async () => {
    await db.send(new DeleteTableCommand({ TableName }));
    db.destroy();
  });
  const item = (k: string, rev: number) => ({ k: { S: k }, rev: { N: String(rev) } });
  await db.send(new PutItemCommand({ TableName, Item: item("task", 1) }));
  await prove(
    (base, key) => db.send(new TransactWriteItemsCommand({
      TransactItems: [
        { Put: {
          TableName, Item: item("task", base + 1), ConditionExpression: "rev = :base",
          ExpressionAttributeValues: { ":base": { N: String(base) } },
        } },
        ...["change:" + (base + 1), "receipt:" + key].map(k => ({
          Put: { TableName, Item: item(k, base + 1), ConditionExpression: "attribute_not_exists(k)" },
        })),
      ],
    })),
    async () => {
      const result = await db.send(new ScanCommand({ TableName, ConsistentRead: true }));
      return Object.fromEntries(result.Items!.map(row => [row.k.S!, Number(row.rev.N)]));
    },
  );
});
