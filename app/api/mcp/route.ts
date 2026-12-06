import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { V1 } from "@/lib/dozi/deployments";
import { serverDb } from "@/lib/dozi/server";
import { checkApiKey } from "@/mcp/auth";
import { mcpBaseUrl } from "@/mcp/config";
import { createDoziMcpServer } from "@/mcp/server";


const json = (status: number, error: string) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32001, message: error }, id: null }, { status, headers: status === 401 ? { "WWW-Authenticate": "Bearer" } : undefined });

/** Streamable HTTP MCP endpoint (stateless). Requires DOZI_MCP_API_KEY as a Bearer token or x-api-key. */
async function handle(req: Request): Promise<Response> {
  const res = await serve(req);
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(res.body, { status: res.status, headers });
}

async function serve(req: Request): Promise<Response> {
  const auth = checkApiKey(req.headers, process.env.DOZI_MCP_API_KEY);
  if (!auth.ok) return json(auth.status, auth.error);
  const server = createDoziMcpServer({ db: serverDb, baseUrl: mcpBaseUrl(process.env, new URL(req.url).origin), v1Address: V1.address });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export { handle as GET, handle as POST, handle as DELETE };
