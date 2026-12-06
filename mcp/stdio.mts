// Dozi MCP over stdio, for Claude Desktop. Reads the same hosted store as the app (TURSO_* in .env).
// stdout carries the protocol, so nothing else may print there.
import { config } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { openDb, type Db } from "../lib/dozi/store/db";
import { V1 } from "../lib/dozi/deployments";
import { createDoziMcpServer } from "./server";

config({ path: join(dirname(fileURLToPath(import.meta.url)), "..", ".env"), quiet: true });

let db: Promise<Db> | undefined;
const server = createDoziMcpServer({
  db: () => (db ??= openDb()),
  baseUrl: (process.env.PUBLIC_URL ?? "https://dozipay.vercel.app").replace(/\/$/, ""),
  v1Address: V1.address,
});
await server.connect(new StdioServerTransport());
console.error("Dozi MCP ready on stdio");
