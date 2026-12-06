// Smoke-check the Dozi MCP server in-process: lists tools and calls the read-only ones.
// Usage: npm run mcp:check   (reads the store from .env, like the stdio server)
import "dotenv/config";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { openDb } from "../lib/dozi/store/db";
import { mcpBaseUrl } from "../mcp/config";
import { createDoziMcpServer } from "../mcp/server";

const db = openDb();
const server = createDoziMcpServer({ db: () => db, baseUrl: mcpBaseUrl() });
const client = new Client({ name: "mcp-check", version: "1" });
const [a, b] = InMemoryTransport.createLinkedPair();
await Promise.all([server.connect(a), client.connect(b)]);

const { tools } = await client.listTools();
console.log(`tools (${tools.length}): ${tools.map((t) => t.name).join(", ")}`);
for (const name of ["list_products", "list_orders", "list_held_orders"]) {
  const r = (await client.callTool({ name, arguments: {} })) as { isError?: boolean };
  console.log(`${r.isError ? "FAIL" : "ok  "} ${name}`);
}
(await db).close();
