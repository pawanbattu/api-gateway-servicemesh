import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import OpenAI from "openai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());

// Allow the chat widget to call this API even when the frontend is served
// from a different origin/port (e.g. a Vite/CRA dev server instead of this
// server's own static build). Without this, the browser silently blocks
// the request and the widget just shows a network error.
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization"); // <-- Added Authorization
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

app.use(express.static(path.join(__dirname, "public")));

// Configure OpenAI client with OpenRouter's endpoint and headers
const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
  defaultHeaders: {
    "HTTP-Referer": "http://localhost:4000",
    "X-Title": "MCP E-Commerce Chat UI",
  },
});
if (!process.env.OPENROUTER_API_KEY) {
  console.warn("⚠️  OPENROUTER_API_KEY is not set — chat requests will fail at the OpenRouter call.");
}

const MCP_URL = process.env.MCP_SERVER_URL || "http://localhost:3000/mcp";
const MODEL_NAME = process.env.MODEL_NAME || "anthropic/claude-3.5-sonnet";
console.log(`MCP server URL: ${MCP_URL}`);

// 1. Create a global variable to hold the persistent connection
let globalMcpClient = null;

async function getMcpClient() {
  if (!globalMcpClient) {
    try {
      const transport = new StreamableHTTPClientTransport(new URL(MCP_URL));
      const client = new Client(
        { name: "ecommerce-web-client", version: "1.0.0" },
        { capabilities: {} }
      );
      await client.connect(transport);
      globalMcpClient = client;
    } catch (err) {
      // Surface a clear reason instead of a generic 500 — this is the
      // most common cause of "chat isn't working": the MCP server at
      // MCP_URL simply isn't running yet.
      throw new Error(
        `Could not connect to MCP server at ${MCP_URL} (${err.message}). Is it running?`
      );
    }
  }
  return globalMcpClient;
}

app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;
    
    // Extract Authorization header from frontend
    const authHeader = req.headers.authorization; // "Bearer <token>"
    const userToken = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;

    const mcpClient = await getMcpClient();

    const { tools: mcpTools } = await mcpClient.listTools();
    
    const formattedTools = mcpTools.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));

    const conversation = [
      {
        role: "system",
        content: `You are an AI e-commerce assistant with direct tool access to an MCP server.
    ${userToken ? `The user is logged in. Active Session Token: "${userToken}". Pass this as the 'token' argument when invoking authenticated tools.` : ''}
    - Perform requested actions (such as adding multiple items or checking out) efficiently in as few turns as possible.
    - If multiple tool calls are required, generate all tool calls together in a single turn.
    - Format product lists, carts, and order details cleanly using Markdown tables or concise bullet points.`,
      },
      ...messages,
    ];

    let toolsUsed = [];
    let loop = true;
    let maxSteps = 5;

    while (loop && maxSteps > 0) {
      maxSteps--;
      const response = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: conversation,
        tools: formattedTools.length > 0 ? formattedTools : undefined,
      });
      
      const message = response.choices[0].message;
      conversation.push(message);
      
      if (message.tool_calls && message.tool_calls.length > 0) {
        for (const toolCall of message.tool_calls) {
          const fnName = toolCall.function.name;
          const fnArgs = JSON.parse(toolCall.function.arguments || "{}");
          
          // Auto-inject token into arguments if missing
          if (userToken && !fnArgs.token) {
            fnArgs.token = userToken;
          }

          toolsUsed.push(fnName);
          console.log(`[MCP CALL via OpenRouter] ${fnName}:`, fnArgs);
          
          try {
            // Forward Bearer Header in mcpClient call options
            const result = await mcpClient.callTool(
              {
                name: fnName,
                arguments: fnArgs,
              },
              undefined,
              {
                headers: authHeader ? { Authorization: authHeader } : {},
              }
            );
            
            const contentText = result.content
              .map((c) => (c.type === "text" ? c.text : JSON.stringify(c)))
              .join("\n");

            conversation.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: contentText,
            });
          } catch (mcpErr) {
            conversation.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify({ error: mcpErr.message }),
            });
          }
        }
      } else {
        loop = false;
      }
    }
    
    const lastMessage = conversation[conversation.length - 1];
    res.json({
      role: "assistant",
      content: lastMessage.content || "Done.",
      toolsUsed,
    });
    
  } catch (error) {
    console.error("Chat API Error:", error);
    res.status(500).json({ error: error.message || "Failed to process chat" });
  }
});

const PORT = process.env.UI_PORT || 4000;
const server = app.listen(PORT, () => {
  console.log(`🚀 Chat UI running at http://localhost:${PORT}`);
});

server.timeout = 120000;
server.keepAliveTimeout = 120000;