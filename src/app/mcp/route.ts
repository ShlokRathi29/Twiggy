import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { getUserFromRequestBearer } from "@/lib/auth-server";
import { createTwiggyMcpServer } from "@/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleMcpRequest(req: Request): Promise<Response> {
  const user = await getUserFromRequestBearer(req);
  if (!user) {
    return new Response(
      JSON.stringify({
        error: {
          code: "UNAUTHORIZED",
          message: "Missing or invalid MCP bearer token.",
          suggestion: "Send Authorization: Bearer <token> from your profile or POST /api/eval/token.",
        },
      }),
      { status: 401, headers: { "content-type": "application/json" } }
    );
  }

  const server = createTwiggyMcpServer(user.id);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless mode for serverless Vercel
    enableJsonResponse: true, // return JSON directly instead of an SSE stream that closes in finally
  });

  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    await transport.close();
    await server.close();
  }
}

export async function POST(req: Request) {
  return handleMcpRequest(req);
}

export async function GET(req: Request) {
  return handleMcpRequest(req);
}

export async function DELETE(req: Request) {
  return handleMcpRequest(req);
}
