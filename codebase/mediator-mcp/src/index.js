import crypto from "crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import express from "express";
import cors from "cors";
import { z } from "zod";

const MEDIATOR_URL = "http://10.43.102.103/api";

async function callMediator(path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  
  const res = await fetch(`${MEDIATOR_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  
  const data = await res.json().catch(() => ({}));
  
  if (!res.ok) {
    throw new Error(data?.error?.message || `Mediator returned ${res.status}`);
  }
  return data;
}

function registerTools(server) {
  // ---- Auth ----
  server.tool(
    "register",
    "Register a new user account.",
    {
      name: z.string(),
      email: z.string(),
      password: z.string(),
      confirmPassword: z.string(),
    },
    async (args) => {
      const data = await callMediator("/register", { method: "POST", body: args });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "login",
    "Authenticate a user and return a session token to use with other tools.",
    { email: z.string(), password: z.string() },
    async ({ email, password }) => {
      const data = await callMediator("/login", { method: "POST", body: { email, password } });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  // ---- Catalog ----
  server.tool(
    "list_products",
    "List products in the catalog, optionally filtered by category.",
    { category: z.string().optional() },
    async ({ category }) => {
      const qs = category ? `?category=${encodeURIComponent(category)}` : "";
      const data = await callMediator(`/products${qs}`);
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "get_product",
    "Get details for a single product by its ID.",
    { productId: z.string() },
    async ({ productId }) => {
      const data = await callMediator(`/products/${encodeURIComponent(productId)}`);
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  // ---- Cart ----
  server.tool(
    "get_cart",
    "Get the current user's shopping cart.",
    { token: z.string().describe("bearer session token from login") },
    async ({ token }) => {
      const data = await callMediator("/cart", { token });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "add_to_cart",
    "Add a product to the user's shopping cart.",
    {
      token: z.string(),
      productId: z.string(),
      quantity: z.number().default(1),
    },
    async ({ token, productId, quantity }) => {
      const data = await callMediator("/cart", {
        method: "POST",
        token,
        body: { productId, quantity },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "update_cart_item",
    "Update the quantity of a product already in the cart.",
    {
      token: z.string(),
      productId: z.string(),
      quantity: z.number(),
    },
    async ({ token, productId, quantity }) => {
      const data = await callMediator(`/cart/${encodeURIComponent(productId)}`, {
        method: "PUT",
        token,
        body: { quantity },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "remove_from_cart",
    "Remove a product from the cart.",
    { token: z.string(), productId: z.string() },
    async ({ token, productId }) => {
      const data = await callMediator(`/cart/${encodeURIComponent(productId)}`, {
        method: "DELETE",
        token,
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  // ---- Orders ----
  server.tool(
    "create_order",
    "Check out: place an order using the items currently in the user's cart.",
    { token: z.string(), shippingAddress: z.string() },
    async ({ token, shippingAddress }) => {
      const data = await callMediator("/orders", {
        method: "POST",
        token,
        body: { shippingAddress },
      });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "list_orders",
    "List all past orders for the current user.",
    { token: z.string() },
    async ({ token }) => {
      const data = await callMediator("/orders", { token });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );

  server.tool(
    "get_order",
    "Get details of a specific order by ID.",
    { token: z.string(), orderId: z.string() },
    async ({ token, orderId }) => {
      const data = await callMediator(`/orders/${encodeURIComponent(orderId)}`, { token });
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    }
  );
}

function createMcpServer() {
  const server = new McpServer({ name: "devday-ecommerce-mcp", version: "1.0.0" });
  registerTools(server);
  return server;
}

const app = express();
app.use(
  cors({
    origin: "*",
    exposedHeaders: ["mcp-session-id"],
    allowedHeaders: ["Content-Type", "mcp-session-id"],
  })
);
app.use(express.json());

// One transport (and one McpServer) per client session, keyed by the
// mcp-session-id header the SDK assigns on initialize. A StreamableHTTPServerTransport
// represents a single session's lifecycle and rejects a second "initialize"
// call once it's already handled one — so a single shared transport (as this
// file used to have) can only ever serve the first client that connects;
// every client after that (including your own chat backend reconnecting
// after a restart) gets "Server already initialized". Keeping one transport
// per session, created fresh on each new initialize request, is the pattern
// the SDK expects for a server that serves more than one client/session.
const transports = {};

app.post("/mcp", async (req, res) => {
  try {
    const sessionId = req.headers["mcp-session-id"];
    let transport;

    if (sessionId && transports[sessionId]) {
      // Existing session — reuse its transport.
      transport = transports[sessionId];
    } else if (!sessionId && isInitializeRequest(req.body)) {
      // Brand-new session — fresh transport and fresh McpServer instance.
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => crypto.randomUUID(),
        onsessioninitialized: (newSessionId) => {
          transports[newSessionId] = transport;
          console.log(`MCP session initialized: ${newSessionId}`);
        },
      });

      transport.onclose = () => {
        if (transport.sessionId) {
          delete transports[transport.sessionId];
          console.log(`MCP session closed: ${transport.sessionId}`);
        }
      };

      const server = createMcpServer();
      await server.connect(transport);
    } else {
      res.status(400).json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Bad Request: No valid session ID provided" },
        id: null,
      });
      return;
    }

    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP Transport Error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "MCP Transport Error" });
    }
  }
});

// GET (server-to-client notification stream) and DELETE (explicit session
// termination) both operate on an already-initialized session, so they just
// look up that session's existing transport rather than creating one.
async function handleSessionRequest(req, res) {
  try {
    const sessionId = req.headers["mcp-session-id"];
    if (!sessionId || !transports[sessionId]) {
      res.status(400).send("Invalid or missing session ID");
      return;
    }
    await transports[sessionId].handleRequest(req, res);
  } catch (err) {
    console.error("MCP Transport Error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "MCP Transport Error" });
    }
  }
}

app.get("/mcp", handleSessionRequest);
app.delete("/mcp", handleSessionRequest);

app.get("/health", (req, res) => res.status(200).send({ status: "UP" }));

const PORT = parseInt(process.env.PORT || "3000", 10);
app.listen(PORT, "0.0.0.0", () =>
  console.log(`MCP adapter listening on http://127.0.0.1:${PORT} - v1`)
);