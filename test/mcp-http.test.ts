import { test } from "node:test";
import assert from "node:assert/strict";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createDoziMcpServer } from "../mcp/server";
import { seededDb } from "./helpers";

/** The same stateless setup /api/mcp uses, driven with plain Requests. */
async function post(body: unknown) {
  const { db } = await seededDb();
  const server = createDoziMcpServer({ db: async () => db, baseUrl: "https://dozi.test" });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const req = new Request("https://dozi.test/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    body: JSON.stringify(body),
  });
  return transport.handleRequest(req);
}

test("HTTP transport initializes statelessly", async () => {
  const res = await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
  assert.equal(res.status, 200);
  const body = (await res.json()) as { result: { serverInfo: { name: string }; instructions: string } };
  assert.equal(body.result.serverInfo.name, "dozi");
  assert.match(body.result.instructions, /cannot sign/);
});

test("HTTP transport lists the seven tools", async () => {
  const res = await post({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const body = (await res.json()) as { result: { tools: { name: string }[] } };
  assert.equal(body.result.tools.length, 7);
});
