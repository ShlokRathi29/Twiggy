import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export interface McpToolCallResult {
  isError: boolean;
  data: unknown;
  rawText: string;
}

export async function withTwiggyMcpClient<T>(
  baseUrl: string,
  bearerToken: string,
  fn: (callTool: (name: string, args: Record<string, unknown>) => Promise<McpToolCallResult>) => Promise<T>
): Promise<T> {
  const client = new Client({
    name: "twiggy-genie-web",
    version: "0.1.0",
  });

  const url = new URL("/mcp", baseUrl);
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    },
  });

  await client.connect(transport);
  try {
    const callTool = async (
      name: string,
      args: Record<string, unknown>
    ): Promise<McpToolCallResult> => {
      const result = await client.callTool({ name, arguments: args });
      const content = Array.isArray(result.content) ? result.content : [];
      const textPart = content.find(
        (c): c is { type: "text"; text: string } => c.type === "text" && typeof c.text === "string"
      );
      const rawText = textPart?.text ?? JSON.stringify(result.structuredContent ?? result);
      let data: unknown = result.structuredContent;
      if (data === undefined) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = { text: rawText };
        }
      }
      return {
        isError: Boolean(result.isError),
        data,
        rawText,
      };
    };

    return await fn(callTool);
  } finally {
    await client.close();
  }
}
