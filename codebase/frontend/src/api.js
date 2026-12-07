const BASE_URL = "/api";

const getHeaders = () => {
  const token = localStorage.getItem("devDayToken");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const api = {
  register: async (name, email, password, confirmPassword) => {
    const res = await fetch(`${BASE_URL}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, confirmPassword }),
    });
    if (!res.ok)
      throw new Error(
        (await res.json()).error?.message || "Registration failed",
      );
    return res.json();
  },

  login: async (email, password) => {
    const res = await fetch(`${BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok)
      throw new Error(
        (await res.json()).error?.message || "Authentication failed",
      );
    return res.json();
  },

  getProducts: async () => {
    const res = await fetch(`${BASE_URL}/products`);
    if (!res.ok) throw new Error("Failed to load products");
    return res.json();
  },

  getCart: async () => {
    const res = await fetch(`${BASE_URL}/cart`, { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to load cart");
    return res.json();
  },

  addToCart: async (productId, quantity = 1) => {
    const res = await fetch(`${BASE_URL}/cart`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ productId, quantity }),
    });
    if (!res.ok)
      throw new Error(
        (await res.json()).error?.message || "Failed to add item to cart",
      );
    return res.json();
  },

  // PUT /cart/:productId - Modifies existing product quantity
  updateCartQuantity: async (productId, quantity) => {
    const res = await fetch(`${BASE_URL}/cart/${productId}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify({ quantity }),
    });
    if (!res.ok)
      throw new Error(
        (await res.json()).error?.message || "Failed to update quantity",
      );
    return res.json();
  },

  // DELETE /cart/:productId - Removes an item completely
  removeFromCart: async (productId) => {
    const res = await fetch(`${BASE_URL}/cart/${productId}`, {
      method: "DELETE",
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to remove item from cart");
    return res.json();
  },

  createOrder: async (shippingAddress) => {
    const res = await fetch(`${BASE_URL}/orders`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ shippingAddress }),
    });
    if (!res.ok) throw new Error("Checkout failed");
    return res.json();
  },

  getOrders: async () => {
    const res = await fetch(`${BASE_URL}/orders`, { headers: getHeaders() });
    if (!res.ok) throw new Error("Failed to load order history");
    return res.json();
  },

  // GET /orders/:id - Fetch details for a specific order
  getOrderDetails: async (orderId) => {
    const res = await fetch(`${BASE_URL}/orders/${orderId}`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load order details");
    return res.json();
  },
};
