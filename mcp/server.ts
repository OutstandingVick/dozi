import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DAILY_SUMMARY } from "./prompts";
import { TOOLS, ToolError, type McpDeps } from "./tools";

export const SERVER_INFO = { name: "dozi", version: "0.1.0" };

/** Build Dozi's MCP server. The same definitions back the stdio and HTTP transports. */
export function createDoziMcpServer(deps: McpDeps): McpServer {
  const server = new McpServer(SERVER_INFO);
  for (const t of TOOLS) {
    server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.input, annotations: t.annotations }, async (args: Record<string, unknown>) => {
      try {
        const out = await t.run(deps, args as never);
        return { content: [{ type: "text" as const, text: JSON.stringify(out, null, 2) }], structuredContent: out };
      } catch (e) {
        const msg = e instanceof ToolError ? e.message : "Dozi could not complete that request.";
        return { content: [{ type: "text" as const, text: msg }], isError: true };
      }
    });
  }
  server.registerPrompt(DAILY_SUMMARY.name, { title: DAILY_SUMMARY.title, description: DAILY_SUMMARY.description }, async () => ({
    messages: await DAILY_SUMMARY.messages(deps),
  }));
  return server;
}
