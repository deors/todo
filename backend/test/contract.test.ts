import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import SwaggerParser from "@apidevtools/swagger-parser";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

type Payload = Record<string, unknown>;
type Body = { content: { "application/json": { schema: { $ref: string }, example: Payload } } };
type Operation = { operationId: string, requestBody?: Body, responses: Record<string, Body> };

const api = JSON.parse(readFileSync("openapi.json", "utf8"));
await SwaggerParser.validate("openapi.json", { resolve: { external: false } });

const ajv = new Ajv2020();
ajv.addKeyword("components");
addFormats.default(ajv);
ajv.addSchema({ components: api.components }, "todo");
function schema(name: string) {
  const validate = ajv.getSchema("todo#/components/schemas/" + name);
  assert.ok(validate, "Unknown schema " + name);
  return validate;
}

const examples: Record<string, Payload> = {};
function check(key: string, body: Body) {
  const media = body.content["application/json"];
  const validate = schema(media.schema.$ref.split("/").at(-1)!);
  assert.ok(validate(media.example), key + ": " + ajv.errorsText(validate.errors));
  if (key in examples) assert.deepEqual(media.example, examples[key]);
  examples[key] = media.example;
}

for (const path of Object.values(api.paths as Record<string, Record<string, Operation>>)) {
  for (const [method, op] of Object.entries(path)) {
    if (method === "parameters") continue;
    if (op.requestBody) check(op.operationId + "Request", op.requestBody);
    for (const [status, response] of Object.entries(op.responses)) {
      const code = response.content["application/json"].example.code;
      check(status.startsWith("2") ? op.operationId : String(code), response);
    }
  }
}

for (const file of ["../windows/tests/fixtures/v1.json", "../android/app/src/test/resources/v1.json"]) {
  test(file + " matches all validated examples", () => {
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), examples);
  });
}

for (const name of ["Task", "Step"]) {
  for (const suffix of ["", "Input"]) {
    test(name + suffix + " permits independent optional notes and deadlines", () => {
      const validate = schema(name + suffix);
      const source = examples[suffix ? "create" + name + "Request" : "read" + name];
      const { note, dueDate, ...base } = source;
      for (const text of [{}, { note: null }, { note: "Details" }]) {
        for (const date of [{}, { dueDate: null }, { dueDate: "2028-02-29" }]) {
          assert.ok(validate({ ...base, ...text, ...date }), ajv.errorsText(validate.errors));
        }
      }
      for (const bad of [{ note: 1 }, { dueDate: "2026-02-30" }, { dueDate: "2026-12-19T13:00:00Z" }]) {
        assert.equal(validate({ ...base, ...bad }), false);
      }
    });
  }
}

test("reject malformed records, cross-resource writes and invalid cursors", () => {
  const task = examples.readTask;
  const cases: [string, Payload][] = [
    ["Task", { ...task, id: "invalid" }],
    ["Task", { ...task, revision: 0 }],
    ["Task", { ...task, reminderAt: "2026-12-19T13:00:00" }],
    ["TaskInput", task],
    ["TaskInput", examples.createStepRequest],
    ["Change", { ...examples.deleteStep, kind: "note" }],
    ["Change", { ...examples.deleteTask, title: "Leaked data" }],
    ["TaskPage", { items: [], nextCursor: "" }],
  ];
  for (const [name, invalid] of cases) assert.equal(schema(name)(invalid), false, name);
});
