import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { api } from './api';

// ============================================================
// THEME
// ============================================================
const ThemeContext = createContext(null);

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(localStorage.getItem('devDayTheme') || 'light');

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('devDayTheme', nextTheme);
  };

  const isDark = theme === 'dark';

  const colors = {
    bg: isDark ? '#09090b' : '#f5f4f0',
    cardBg: isDark ? '#111113' : '#fffefa',
    text: isDark ? '#f7f7f5' : '#171717',
    subText: isDark ? '#a1a1aa' : '#686862',
    border: isDark ? '#27272a' : '#e7e4dc',
    primary: isDark ? '#8ab4ff' : '#171717',
    primaryHover: isDark ? '#b8d0ff' : '#000000',
    btnSecondaryBg: isDark ? '#18181b' : '#efede7',
    btnSecondaryText: isDark ? '#f4f4f5' : '#27272a',
    inputBg: isDark ? '#0f0f11' : '#fffefa',
  };

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);

// ============================================================
// AUTH
// ============================================================
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('devDayToken') || null);

  const login = async (email, password) => {
    const data = await api.login(email, password);
    if (data.token) {
      localStorage.setItem('devDayToken', data.token);
      setToken(data.token);
    }
    return data;
  };

  const logout = () => {
    localStorage.removeItem('devDayToken');
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ token, isAuthenticated: !!token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

// ============================================================
// NAVBAR
// ============================================================
function Navbar({ cartCount, onOpenCart, activeTab, setActiveTab, onOpenAuth }) {
  const { isAuthenticated, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => setActiveTab('shop')} aria-label="DevStore home">
          <span className="brand-mark">D</span>
          <span className="brand-name">DEVSTORE</span>
        </button>

        <div className="header-right">
          <nav className="main-nav">
            <button
              className={activeTab === 'shop' ? 'nav-link active' : 'nav-link'}
              onClick={() => setActiveTab('shop')}
            >
              Shop
            </button>
            {isAuthenticated && (
              <button
                className={activeTab === 'orders' ? 'nav-link active' : 'nav-link'}
                onClick={() => setActiveTab('orders')}
              >
                Orders
              </button>
            )}
          </nav>

          <button className="icon-button theme-button" onClick={toggleTheme} title="Toggle theme">
            <span>{isDark ? '☀' : '◐'}</span>
            <span className="hide-mobile">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button className="cart-button" onClick={onOpenCart}>
            <span className="cart-icon">bag</span>
            <span className="hide-mobile">Cart</span>
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>

          {!isAuthenticated ? (
            <div className="auth-nav-buttons">
              <button className="nav-link" onClick={() => onOpenAuth(false)}>
                Sign in
              </button>
              <button className="auth-btn-primary" onClick={() => onOpenAuth(true)}>
                Register
              </button>
            </div>
          ) : (
            <button className="logout-button" onClick={logout}>
              Sign out
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

// ============================================================
// AUTH MODAL POP-UP
// ============================================================
function AuthModal({ isOpen, onClose, initialRegister = false }) {
  const { login } = useAuth();
  const { colors } = useTheme();
  const [isRegistering, setIsRegistering] = useState(initialRegister);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('tester@devday.com');
  const [password, setPassword] = useState('Password123!');
  const [confirmPassword, setConfirmPassword] = useState('Password123!');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setIsRegistering(initialRegister);
    setMsg('');
  }, [initialRegister, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      if (isRegistering) {
        await api.register(name, email, password, confirmPassword);
        setMsg('Account created! Logging in...');
        await login(email, password);
      } else {
        await login(email, password);
      }
      onClose();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const inputStyle = {
    borderColor: colors.border,
    background: colors.inputBg,
    color: colors.text,
  };

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className="auth-modal" onMouseDown={e => e.stopPropagation()}>
        <button className="close-button modal-close" onClick={onClose} aria-label="Close modal">×</button>
        
        <div className="auth-tabs">
          <button
            className={!isRegistering ? 'auth-tab active' : 'auth-tab'}
            onClick={() => { setIsRegistering(false); setMsg(''); }}
          >
            Sign in
          </button>
          <button
            className={isRegistering ? 'auth-tab active' : 'auth-tab'}
            onClick={() => { setIsRegistering(true); setMsg(''); }}
          >
            Create account
          </button>
        </div>

        {msg && (
          <p className={msg.includes('failed') || msg.includes('match') ? 'form-message error' : 'form-message success'}>
            {msg}
          </p>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegistering && (
            <label>
              <span>Full name</span>
              <input
                type="text"
                placeholder="Alex Morgan"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                style={inputStyle}
              />
            </label>
          )}

          <label>
            <span>Email</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              style={inputStyle}
            />
          </label>

          <label>
            <span>Password</span>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              style={inputStyle}
            />
          </label>

          {isRegistering && (
            <label>
              <span>Confirm password</span>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
                style={inputStyle}
              />
            </label>
          )}

          <button type="submit" className="primary-button auth-submit">
            {isRegistering ? 'Create account' : 'Continue'}
            <span>→</span>
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// CART DRAWER
// ============================================================
function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
  address,
  setAddress,
  onOpenAuth
}) {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();

  if (!isOpen) return null;

  return (
    <div className="drawer-overlay" onMouseDown={onClose}>
      <aside className="cart-drawer" onMouseDown={e => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <span className="eyebrow">YOUR SELECTION</span>
            <h2>Shopping bag</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Close cart">×</button>
        </div>

        <div className="cart-items">
          {!isAuthenticated ? (
            <div className="empty-cart">
              <div className="empty-icon">◎</div>
              <h3>Sign in to shop</h3>
              <p>Please sign in to view your cart.</p>
              <button 
                className="primary-button" 
                style={{ marginTop: '20px', width: 'auto', padding: '10px 20px' }}
                onClick={() => { onClose(); onOpenAuth(false); }}
              >
                Sign in now →
              </button>
            </div>
          ) : !cart?.items?.length ? (
            <div className="empty-cart">
              <div className="empty-icon">＋</div>
              <h3>Your bag is empty</h3>
              <p>Add something exceptional to get started.</p>
            </div>
          ) : (
            <div className="cart-list">
              {cart.items.map((item) => (
                <div key={item.product_id} className="cart-item">
                  <div className="cart-item-info">
                    <div className="cart-item-name">{item.product_name}</div>
                    <div className="cart-item-price">
                      ${(item.unit_price || item.price || (item.item_total / item.quantity)).toFixed(2)}
                    </div>
                  </div>

                  <div className="quantity-control">
                    <button
                      onClick={() => onUpdateQuantity(item.product_id, item.quantity - 1)}
                      style={{ color: colors.text }}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() => onUpdateQuantity(item.product_id, item.quantity + 1)}
                      style={{ color: colors.text }}
                    >
                      +
                    </button>
                    <button
                      className="remove-item"
                      onClick={() => onRemoveItem(item.product_id)}
                      aria-label={`Remove ${item.product_name}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {isAuthenticated && cart?.items?.length > 0 && (
          <div className="checkout-panel">
            <div className="subtotal-row">
              <span>Subtotal</span>
              <strong>${cart.subtotal || cart.total_price}</strong>
            </div>

            <label className="checkout-label">
              Shipping address
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Shipping Address"
                style={{
                  borderColor: colors.border,
                  background: colors.inputBg,
                  color: colors.text
                }}
              />
            </label>

            <button onClick={onCheckout} className="primary-button checkout-button">
              Place order
              <span>→</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

// ============================================================
// ORDERS
// ============================================================
function OrdersView() {
  const { colors } = useTheme();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchOrdersWithDetails() {
      try {
        setLoading(true);
        const summaryRes = await api.getOrders();
        const summaryList = Array.isArray(summaryRes)
          ? summaryRes
          : (summaryRes?.orders || []);

        if (summaryList.length === 0) {
          setOrders([]);
          setLoading(false);
          return;
        }

        const detailedOrders = await Promise.all(
          summaryList.map(async (summaryItem) => {
            const orderId = summaryItem.order_id || summaryItem.id;
            try {
              const detail = await api.getOrderDetails(orderId);
              return { ...summaryItem, ...detail };
            } catch (err) {
              return summaryItem;
            }
          })
        );

        setOrders(detailedOrders);
      } catch (err) {
        setError(err.message || 'Failed to load orders');
      } finally {
        setLoading(false);
      }
    }

    fetchOrdersWithDetails();
  }, []);

  if (loading) return <div className="state-message">Loading your orders...</div>;
  if (error) return <div className="state-message error-text">{error}</div>;
  if (!orders.length) return <div className="state-message">You have not placed any orders yet.</div>;

  return (
    <div className="orders-page">
      <div className="page-heading">
        <span className="eyebrow">ACCOUNT</span>
        <h1>Order history</h1>
        <p>Your recent purchases, all in one place.</p>
      </div>

      <div className="orders-list">
        {orders.map((order) => {
          const orderId = order.order_id || order.id;
          const total = order.grand_total ?? order.total_amount ?? 0;
          const formattedDate = order.created_at
            ? new Date(order.created_at).toLocaleString()
            : '';

          return (
            <article
              key={orderId}
              className="order-card"
              style={{ borderColor: colors.border, background: colors.cardBg }}
            >
              <div className="order-top">
                <div>
                  <span className="order-number">Order #{orderId}</span>
                  {formattedDate && (
                    <span className="order-date">Placed {formattedDate}</span>
                  )}
                </div>
                <span className="order-status">
                  {order.status || 'PLACED'}
                </span>
              </div>

              <div className="order-address">
                <span>Ship to</span>
                <p>{order.shipping_address || 'N/A'}</p>
              </div>

              {order.items && order.items.length > 0 && (
                <div className="order-items">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="order-item-row">
                      <span>
                        <strong>{item.product_name}</strong> × {item.quantity}
                      </span>
                      <span>
                        ${(item.item_total ?? (item.unit_price * item.quantity)).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="order-total">
                <span>Total</span>
                <strong>${Number(total).toFixed(2)}</strong>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// FOOTER
// ============================================================
function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div className="brand">
            <span className="brand-mark">D</span>
            <span className="brand-name">DEVSTORE</span>
          </div>
          <p>Curated gear for builders and developers worldwide.</p>
        </div>

        <div className="footer-links">
          <div className="footer-col">
            <span className="eyebrow">STORE</span>
            <a>All Products</a>
            <a>New Arrivals</a>
            <a>Featured</a>
          </div>
          <div className="footer-col">
            <span className="eyebrow">TECH STACK</span>
            <a>Fastify Gateway</a>
            <a>Node.js gRPC</a>
            <a>AWS Graviton</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <p>© 2026 DevStore. All rights reserved.</p>
      </div>
    </footer>
  );
}

// ============================================================
// LIGHTWEIGHT MARKDOWN RENDERING (tables, lists, bold/code)
// Deliberately hand-rolled instead of dangerouslySetInnerHTML — assistant
// content can echo tool/product data, so we build React nodes directly
// rather than injecting raw HTML.
// ============================================================
function renderInline(text, keyPrefix) {
  const nodes = [];
  const regex = /\*\*(.+?)\*\*|`(.+?)`/g;
  let lastIndex = 0;
  let match;
  let i = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    if (match[1] !== undefined) {
      nodes.push(<strong key={`${keyPrefix}-b-${i++}`}>{match[1]}</strong>);
    } else if (match[2] !== undefined) {
      nodes.push(<code className="chat-inline-code" key={`${keyPrefix}-c-${i++}`}>{match[2]}</code>);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

function isTableSeparatorRow(line) {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
}

function splitTableRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
}

function renderMessageContent(text, keyPrefix) {
  const blocks = text.split(/\n\s*\n/);

  return blocks.map((block, bi) => {
    const lines = block.split('\n').filter(l => l.trim().length > 0);
    if (lines.length === 0) return null;

    // Find where the table actually starts by looking for the separator row
    const separatorIdx = lines.findIndex(isTableSeparatorRow);
    
    if (separatorIdx > 0 && lines[separatorIdx - 1].includes('|')) {
      const preText = lines.slice(0, separatorIdx - 1);
      const header = splitTableRow(lines[separatorIdx - 1]);
      const bodyRows = lines.slice(separatorIdx + 1).map(splitTableRow);

      return (
        <div key={`${keyPrefix}-wrap-${bi}`}>
          {preText.length > 0 && (
            <p className="chat-paragraph">
              {preText.map((l, li) => (
                <React.Fragment key={li}>
                  {/* Strip raw markdown headers if they still slip through */}
                  {renderInline(l.replace(/^#+\s*/, ''), `${keyPrefix}-${bi}-pre-${li}`)}
                  {li < preText.length - 1 && <br />}
                </React.Fragment>
              ))}
            </p>
          )}
          <div className="chat-table-wrap">
            <table className="chat-table">
              <thead>
                <tr>
                  {header.map((h, hi) => (
                    <th key={hi}>{renderInline(h, `${keyPrefix}-${bi}-h-${hi}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci}>{renderInline(cell, `${keyPrefix}-${bi}-${ri}-${ci}`)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // Bullet list
    if (lines.every(l => /^\s*[-*]\s+/.test(l))) {
      return (
        <ul className="chat-list" key={`${keyPrefix}-l-${bi}`}>
          {lines.map((l, li) => (
            <li key={li}>{renderInline(l.replace(/^\s*[-*]\s+/, ''), `${keyPrefix}-${bi}-li-${li}`)}</li>
          ))}
        </ul>
      );
    }

    // Plain paragraph
    return (
      <p className="chat-paragraph" key={`${keyPrefix}-p-${bi}`}>
        {lines.map((l, li) => (
          <React.Fragment key={li}>
             {/* Strip raw markdown headers */}
            {renderInline(l.replace(/^#+\s*/, ''), `${keyPrefix}-${bi}-p-${li}`)}
            {li < lines.length - 1 && <br />}
          </React.Fragment>
        ))}
      </p>
    );
  });
}

// ============================================================
// CHAT WIDGET (floating assistant, talks to /api/chat)
// ============================================================
// server.js listens on UI_PORT (default 4000) and exposes POST /api/chat.
// If the page itself is being served from that same port (i.e. you ran
// `npm run build` into server.js's public/ folder and started it with
// `node server.js`), a relative path is correct.
// If instead you're running a separate dev server (Vite/CRA on 3000/5173/etc),
// the relative path would hit the dev server, not server.js, and 404/fail
// silently. In that case we fall back to hitting server.js's port directly.
const CHAT_BACKEND_PORT = 30001;
const CHAT_API_URL =
  import.meta.env?.VITE_CHAT_API_URL ||
  (typeof window !== 'undefined' && window.location.port && window.location.port !== CHAT_BACKEND_PORT
    ? `${window.location.protocol}//${window.location.hostname}:${CHAT_BACKEND_PORT}/api/chat`
    : '/api/chat');

function ChatWidget({ onCartUpdate }) {
  const { colors, isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hey — I'm the DevStore assistant. Ask me about products, your cart, or an order and I'll look it up." },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setHasUnread(false);
      inputRef.current?.focus();
    }
  }, [isOpen]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isSending) return;

    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setIsSending(true);

    try {
      // 1. Get the token from localStorage
      const token = localStorage.getItem('devDayToken');

      // 2. Add Authorization header if token exists
      const headers = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(CHAT_API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Request failed (${res.status})`);
      }

      const data = await res.json();
      setMessages(prev => [...prev, { role: 'assistant', content: data.content || 'Done.' }]);
      if (!isOpen) setHasUnread(true);
      if (typeof onCartUpdate === 'function') {
        onCartUpdate();
      }
    } catch (err) {
      const isNetworkError = err instanceof TypeError;
      setError(
        isNetworkError
          ? `Can't reach the chat server at ${CHAT_API_URL}`
          : (err.message || 'Something went wrong reaching the assistant.')
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <style>{`
        .chat-launcher {
          position: fixed;
          right: 24px;
          bottom: 24px;
          width: 58px;
          height: 58px;
          border-radius: 16px;
          border: none;
          background: var(--chat-primary);
          color: var(--chat-on-primary);
          font-family: 'SFMono-Regular', Consolas, monospace;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 10px 30px rgba(0,0,0,0.25);
          z-index: 9998;
          transition: transform .18s ease, box-shadow .18s ease;
        }

        .chat-launcher:hover {
          transform: translateY(-2px) scale(1.04);
          box-shadow: 0 14px 34px rgba(0,0,0,0.3);
        }

        .chat-launcher .unread-dot {
          position: absolute;
          top: -3px;
          right: -3px;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: #e8543f;
          border: 2px solid var(--chat-panel-bg);
        }

        .chat-panel {
          position: fixed;
          right: 24px;
          bottom: 94px;
          width: 550px;
          max-width: calc(100vw - 32px);
          height: 600px;
          max-height: calc(100vh - 140px);
          background: var(--chat-panel-bg);
          border: 1px solid var(--chat-border);
          border-radius: 18px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          z-index: 9999;
          animation: chat-rise .16s ease-out;
        }

        @keyframes chat-rise {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .chat-header {
          padding: 14px 16px;
          background: var(--chat-primary);
          color: var(--chat-on-primary);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .chat-header-title {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .chat-header-title strong {
          font-size: 14px;
        }

        .chat-header-title span {
          font-size: 11px;
          opacity: 0.75;
          font-family: 'SFMono-Regular', Consolas, monospace;
        }

        .chat-close {
          background: transparent;
          border: none;
          color: var(--chat-on-primary);
          font-size: 20px;
          line-height: 1;
          cursor: pointer;
          padding: 4px;
          opacity: 0.85;
        }

        .chat-close:hover { opacity: 1; }

        .chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .chat-bubble {
          max-width: 84%;
          padding: 9px 12px;
          border-radius: 13px;
          font-size: 13.5px;
          line-height: 1.45;
          white-space: pre-wrap;
        }

        .chat-bubble.assistant {
          align-self: flex-start;
          background: var(--chat-bubble-bot);
          color: var(--chat-text);
          border: 1px solid var(--chat-border);
          border-bottom-left-radius: 4px;
          white-space: normal;
        }

        .chat-paragraph {
          margin: 0;
        }

        .chat-paragraph + .chat-paragraph {
          margin-top: 8px;
        }

        .chat-list {
          margin: 0;
          padding-left: 18px;
        }

        .chat-list li {
          margin-bottom: 3px;
        }

        .chat-inline-code {
          background: rgba(127,127,127,0.18);
          padding: 1px 5px;
          border-radius: 4px;
          font-family: 'SFMono-Regular', Consolas, monospace;
          font-size: 12px;
        }

        .chat-table-wrap {
          overflow-x: auto;
          margin-top: 2px;
        }

        .chat-table {
          border-collapse: collapse;
          width: 100%;
          font-size: 12.5px;
        }

        .chat-table th,
        .chat-table td {
          border: 1px solid var(--chat-border);
          padding: 6px 9px;
          text-align: left;
        }

        .chat-table th {
          background: rgba(127,127,127,0.12);
          font-weight: 600;
        }

        .chat-bubble.user {
          align-self: flex-end;
          background: var(--chat-primary);
          color: var(--chat-on-primary);
          border-bottom-right-radius: 4px;
        }

        .chat-typing {
          align-self: flex-start;
          display: flex;
          gap: 4px;
          padding: 10px 12px;
          border-radius: 13px;
          border: 1px solid var(--chat-border);
          background: var(--chat-bubble-bot);
        }

        .chat-typing span {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: var(--chat-subtext);
          animation: chat-blink 1.1s infinite ease-in-out;
        }

        .chat-typing span:nth-child(2) { animation-delay: .15s; }
        .chat-typing span:nth-child(3) { animation-delay: .3s; }

        @keyframes chat-blink {
          0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-2px); }
        }

        .chat-error {
          align-self: center;
          font-size: 12px;
          color: #c24b3a;
          text-align: center;
        }

        .chat-input-row {
          display: flex;
          gap: 8px;
          padding: 12px;
          border-top: 1px solid var(--chat-border);
          background: var(--chat-panel-bg);
        }

        .chat-input-row input {
          flex: 1;
          border: 1px solid var(--chat-border);
          background: var(--chat-input-bg);
          color: var(--chat-text);
          border-radius: 10px;
          padding: 9px 12px;
          font-size: 13.5px;
          outline: none;
        }

        .chat-input-row input:focus {
          border-color: var(--chat-primary);
        }

        .chat-send {
          border: none;
          background: var(--chat-primary);
          color: var(--chat-on-primary);
          border-radius: 10px;
          padding: 0 16px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }

        .chat-send:disabled {
          opacity: 0.5;
          cursor: default;
        }

        @media (max-width: 480px) {
          .chat-panel {
            right: 16px;
            left: 16px;
            width: auto;
            bottom: 88px;
          }

          .chat-launcher {
            right: 16px;
            bottom: 16px;
          }
        }
      `}</style>

      <div
        style={{
          '--chat-primary': colors.primary,
          '--chat-on-primary': isDark ? '#09090b' : '#fffefa',
          '--chat-panel-bg': colors.cardBg,
          '--chat-border': colors.border,
          '--chat-text': colors.text,
          '--chat-subtext': colors.subText,
          '--chat-bubble-bot': isDark ? '#18181b' : '#f5f4f0',
          '--chat-input-bg': colors.inputBg,
        }}
      >
        {isOpen && (
          <div className="chat-panel" role="dialog" aria-label="Store assistant chat">
            <div className="chat-header">
              <div className="chat-header-title">
                <strong>Store assistant</strong>
                <span>&gt;_ connected to MCP tools</span>
              </div>
              <button className="chat-close" onClick={() => setIsOpen(false)} aria-label="Close chat">×</button>
            </div>

            <div className="chat-messages" ref={scrollRef}>
              {messages.map((m, i) => (
                <div key={i} className={`chat-bubble ${m.role === 'user' ? 'user' : 'assistant'}`}>
                  {m.role === 'assistant' ? renderMessageContent(m.content, `msg-${i}`) : m.content}
                </div>
              ))}

              {isSending && (
                <div className="chat-typing" aria-label="Assistant is typing">
                  <span /><span /><span />
                </div>
              )}

              {error && <div className="chat-error">{error}</div>}
            </div>

            <form className="chat-input-row" onSubmit={sendMessage}>
              <input
                ref={inputRef}
                type="text"
                placeholder="Ask about products, cart, orders…"
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={isSending}
              />
              <button type="submit" className="chat-send" disabled={isSending || !input.trim()}>
                Send
              </button>
            </form>
          </div>
        )}

        <button
          className="chat-launcher"
          onClick={() => setIsOpen(o => !o)}
          aria-label={isOpen ? 'Close chat' : 'Open chat'}
        >
          {hasUnread && !isOpen && <span className="unread-dot" />}
          {isOpen ? '×' : '>_'}
        </button>
      </div>
    </>
  );
}

// ============================================================
// MAIN SHOP
// ============================================================
function MainShop() {
  const { isAuthenticated } = useAuth();
  const { colors, isDark } = useTheme();
  const [activeTab, setActiveTab] = useState('shop');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState(null);
  const [address, setAddress] = useState('123 K8s Mesh Way');
  const [statusMsg, setStatusMsg] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  
  // Auth Modal State
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authIsRegistering, setAuthIsRegistering] = useState(false);

  const openAuth = (isRegister = false) => {
    setAuthIsRegistering(isRegister);
    setIsAuthOpen(true);
  };
  
  const handleOpenCart = () => {
    if (isAuthenticated) {
      refreshCart();
    }
    setIsCartOpen(true);
  };

  useEffect(() => {
    setStatusMsg('');

    api.getProducts()
      .then(data => {
        const productList = Array.isArray(data)
          ? data
          : (data?.products || []);
        setProducts(productList);
      })
      .catch(err => setStatusMsg(err.message));

    if (isAuthenticated) {
      refreshCart();
    } else {
      setCart(null);
    }
  }, [isAuthenticated]);

  const refreshCart = () => {
    api.getCart()
      .then(setCart)
      .catch(err => setStatusMsg(err.message));
  };

  const handleAddToCart = async (productId) => {
    setStatusMsg('');

    if (!isAuthenticated) {
      openAuth(false);
      return;
    }

    try {
      const existingItem = cart?.items?.find(i => i.product_id === productId);

      if (existingItem) {
        await api.updateCartQuantity(productId, existingItem.quantity + 1);
      } else {
        await api.addToCart(productId, 1);
      }

      refreshCart();
      setIsCartOpen(true);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleUpdateQuantity = async (productId, newQuantity) => {
    try {
      if (newQuantity <= 0) {
        await api.removeFromCart(productId);
      } else {
        await api.updateCartQuantity(productId, newQuantity);
      }
      refreshCart();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleRemoveItem = async (productId) => {
    try {
      await api.removeFromCart(productId);
      refreshCart();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleCheckout = async () => {
    try {
      await api.createOrder(address);
      setCart(null);
      setIsCartOpen(false);
      setActiveTab('orders');
      setStatusMsg('Order placed successfully! Viewing order history below.');
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const totalCartCount =
    cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;

  return (
    <div
      className={isDark ? 'store app-dark' : 'store'}
      style={{
        '--page-bg': colors.bg,
        '--card-bg': colors.cardBg,
        '--text': colors.text,
        '--subtext': colors.subText,
        '--border': colors.border,
      }}
    >
      <style>{`
        * { box-sizing: border-box; }

        .store {
          min-height: 100vh;
          width: 100%;
          background: var(--page-bg);
          color: var(--text);
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          transition: background .25s ease, color .25s ease;
          display: flex;
          flex-direction: column;
        }

        .store button,
        .store input {
          font: inherit;
        }

        .site-header {
          position: sticky;
          top: 0;
          z-index: 50;
          width: 100%;
          background: color-mix(in srgb, var(--page-bg) 88%, transparent);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          border-bottom: 1px solid var(--border);
        }

        .header-inner {
          width: 100%;
          padding: 0 40px;
          min-height: 76px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
        }

        .brand {
          border: 0;
          background: transparent;
          color: var(--text);
          display: inline-flex;
          align-items: center;
          gap: 11px;
          cursor: pointer;
          padding: 0;
        }

        .brand-mark {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: var(--text);
          color: var(--page-bg);
          font-size: 14px;
          font-weight: 900;
          letter-spacing: -1px;
        }

        .brand-name {
          font-size: 13px;
          font-weight: 850;
          letter-spacing: .16em;
        }

        .header-right {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .auth-nav-buttons {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .auth-btn-primary {
          border: 0;
          border-radius: 999px;
          padding: 9px 16px;
          background: var(--text);
          color: var(--page-bg);
          font-size: 12px;
          font-weight: 750;
          cursor: pointer;
          transition: transform .2s ease, opacity .2s ease;
        }

        .auth-btn-primary:hover {
          transform: translateY(-1px);
          opacity: 0.9;
        }

        .main-nav {
          display: flex;
          gap: 4px;
          margin-right: 12px;
        }

        .nav-link,
        .icon-button,
        .cart-button,
        .logout-button {
          border: 0;
          cursor: pointer;
          transition: all .2s ease;
        }

        .nav-link {
          background: transparent;
          color: var(--subtext);
          padding: 10px 13px;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 650;
        }

        .nav-link:hover,
        .nav-link.active {
          color: var(--text);
          background: color-mix(in srgb, var(--text) 7%, transparent);
        }

        .icon-button,
        .cart-button {
          min-height: 40px;
          border-radius: 999px;
          padding: 0 13px;
          background: color-mix(in srgb, var(--text) 5%, transparent);
          color: var(--text);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          font-size: 12px;
          font-weight: 700;
          border: 1px solid var(--border);
        }

        .icon-button:hover,
        .cart-button:hover {
          transform: translateY(-1px);
          background: color-mix(in srgb, var(--text) 9%, transparent);
        }

        .cart-icon {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: .08em;
        }

        .cart-count {
          min-width: 20px;
          height: 20px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          padding: 0 5px;
          background: var(--text);
          color: var(--page-bg);
          font-size: 10px;
          font-weight: 900;
        }

        .logout-button {
          background: transparent;
          color: var(--subtext);
          padding: 10px 8px;
          font-size: 12px;
          font-weight: 650;
        }

        .logout-button:hover {
          color: var(--text);
        }

        .store main {
          width: 100%;
          padding: 28px 40px 80px;
          flex: 1;
        }

        .modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 100;
          background: rgba(0,0,0,.45);
          backdrop-filter: blur(6px);
          display: grid;
          place-items: center;
          padding: 20px;
        }

        .auth-modal {
          position: relative;
          width: min(440px, 100%);
          background: var(--card-bg);
          border: 1px solid var(--border);
          border-radius: 24px;
          padding: 32px;
          box-shadow: 0 24px 80px rgba(0,0,0,.2);
          animation: modalIn .2s ease-out;
        }

        @keyframes modalIn {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }

        .modal-close {
          position: absolute;
          right: 20px;
          top: 20px;
        }

        .status-banner {
          margin-bottom: 22px;
        }

        .status-message {
          border: 1px solid var(--border);
          background: var(--card-bg);
          border-radius: 12px;
          padding: 14px 18px;
          font-size: 13px;
          text-align: center;
          color: var(--text);

          /* Keeps visible for 10s, then fades out over 0.5s */
          animation: fadeOut 0.5s forwards 10s;
        }

        @keyframes fadeOut {
          to {
            opacity: 0;
            visibility: hidden;
          }
        }

        .eyebrow {
          display: inline-block;
          font-size: 10px;
          font-weight: 850;
          letter-spacing: .2em;
          text-transform: uppercase;
          color: var(--subtext);
        }

        .page-heading h1 {
          margin: 17px 0 18px;
          font-size: clamp(42px, 5.5vw, 72px);
          line-height: .98;
          letter-spacing: -.055em;
          font-weight: 800;
          color: var(--text);
        }

        .auth-tabs {
          display: flex;
          gap: 24px;
          border-bottom: 1px solid var(--border);
          margin-bottom: 25px;
        }

        .auth-tab {
          position: relative;
          border: 0;
          background: transparent;
          color: var(--subtext);
          cursor: pointer;
          padding: 0 0 15px;
          font-size: 14px;
          font-weight: 700;
        }

        .auth-tab.active {
          color: var(--text);
        }

        .auth-tab.active::after {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          bottom: -1px;
          height: 2px;
          background: var(--text);
        }

        .form-message {
          margin: 0 0 16px;
          font-size: 12px;
          line-height: 1.5;
        }

        .form-message.success { color: #25834a; }
        .form-message.error { color: #c43d3d; }

        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 17px;
        }

        .auth-form label,
        .checkout-label {
          display: flex;
          flex-direction: column;
          gap: 7px;
          color: var(--subtext);
          font-size: 11px;
          font-weight: 750;
          letter-spacing: .02em;
        }

        .auth-form input,
        .checkout-label input {
          width: 100%;
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 13px 14px;
          outline: none;
          transition: border .2s ease, box-shadow .2s ease;
        }

        .auth-form input:focus,
        .checkout-label input:focus {
          border-color: var(--text) !important;
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--text) 8%, transparent);
        }

        .primary-button {
          width: 100%;
          border: 0;
          border-radius: 12px;
          background: var(--text);
          color: var(--page-bg);
          padding: 14px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          cursor: pointer;
          font-size: 12px;
          font-weight: 850;
          transition: transform .2s ease, opacity .2s ease;
        }

        .primary-button:hover {
          transform: translateY(-1px);
          opacity: .9;
        }

        .auth-submit {
          margin-top: 4px;
        }

        .hero {
          position: relative;
          overflow: hidden;
          width: 100%;
          min-height: 430px;
          border-radius: 28px;
          background:
            radial-gradient(circle at 50% 30%, rgba(117,157,255,.35), transparent 45%),
            radial-gradient(circle at 90% 90%, rgba(255,255,255,.09), transparent 35%),
            #121216;
          color: #ffffff;
          padding: clamp(32px, 6vw, 70px);
          display: flex;
          flex-direction: column;
          justify-content: center; /* Center contents vertically */
          align-items: center;     /* Center contents horizontally */
          text-align: center;      /* Center all paragraph/heading text lines */
          margin-bottom: 58px;
          isolation: isolate;
        }

        .hero::before {
          content: "";
          position: absolute;
          width: 480px;
          height: 480px;
          border: 1px solid rgba(255,255,255,.13);
          border-radius: 50%;
          right: -120px;
          top: -160px;
          z-index: -1;
        }

        .hero::after {
          content: "";
          position: absolute;
          width: 310px;
          height: 310px;
          border: 1px solid rgba(255,255,255,.08);
          border-radius: 50%;
          right: 55px;
          top: -75px;
          z-index: -1;
        }

        .hero .eyebrow {
          color: rgba(255,255,255,.55);
        }

        .hero h2 {
          max-width: 900px;
          margin: 16px auto 14px auto; /* Auto left/right margins to center container */
          font-size: clamp(38px, 6vw, 76px);
          line-height: .94;
          letter-spacing: -.06em;
          font-weight: 800;
          color: #ffffff;
        }

        .hero p {
          max-width: 700px;
          margin: 0 auto; /* Auto left/right margins to center container */
          color: rgba(255,255,255,.62);
          font-size: 15px;
          line-height: 1.7;
        }

        .hero-meta {
          display: flex;
          align-items: center;
          justify-content: center; /* Center metadata items horizontally */
          gap: 18px;
          margin-top: 30px;
          font-size: 10px;
          font-weight: 750;
          letter-spacing: .08em;
          text-transform: uppercase;
          color: rgba(255,255,255,.48);
        }

        .hero-meta i {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: rgba(255,255,255,.35);
        }

        .collection-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 23px;
        }

        .collection-title {
          margin: 6px 0 0;
          font-size: 28px;
          letter-spacing: -.035em;
          color: var(--text);
        }

        .collection-count {
          color: var(--subtext);
          font-size: 11px;
          font-weight: 700;
        }

        .product-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 24px;
        }

        .product-card {
          min-width: 0;
          border: 1px solid var(--border);
          border-radius: 20px;
          background: var(--card-bg);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
        }

        .product-card:hover {
          transform: translateY(-5px);
          border-color: color-mix(in srgb, var(--text) 18%, var(--border));
          box-shadow: 0 22px 50px rgba(0,0,0,.08);
        }

        .product-image {
          position: relative;
          height: 300px;
          overflow: hidden;
          background: color-mix(in srgb, var(--text) 4%, var(--card-bg));
        }

        .product-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform .55s cubic-bezier(.2,.8,.2,1);
        }

        .product-card:hover .product-image img {
          transform: scale(1.045);
        }

        .product-badge {
          position: absolute;
          left: 13px;
          top: 13px;
          padding: 7px 9px;
          border-radius: 999px;
          background: var(--card-bg);
          color: var(--text);
          border: 1px solid var(--border);
          font-size: 9px;
          font-weight: 850;
          letter-spacing: .08em;
          text-transform: uppercase;
          backdrop-filter: blur(8px);
        }

        .product-content {
          display: flex;
          flex-direction: column;
          flex: 1;
          padding: 18px;
        }

        .product-category {
          color: var(--subtext);
          font-size: 9px;
          font-weight: 850;
          letter-spacing: .16em;
          text-transform: uppercase;
        }

        .product-name {
          margin: 8px 0 8px;
          color: var(--text);
          font-size: 16px;
          line-height: 1.2;
          letter-spacing: -.025em;
        }

        .product-description {
          margin: 0;
          color: var(--subtext);
          font-size: 11px;
          line-height: 1.55;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .product-footer {
          margin-top: auto;
          padding-top: 22px;
        }

        .product-price-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 12px;
        }

        .product-price {
          font-size: 19px;
          font-weight: 850;
          letter-spacing: -.03em;
          color: var(--text);
        }

        .stock-pill {
          border-radius: 999px;
          padding: 5px 8px;
          font-size: 8px;
          font-weight: 850;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .stock-pill.in {
          background: color-mix(in srgb, #287442 12%, var(--card-bg));
          color: #287442;
        }

        .stock-pill.out {
          background: color-mix(in srgb, #a03c3c 12%, var(--card-bg));
          color: #a03c3c;
        }

        .product-add {
          width: 100%;
          border: 1px solid var(--text);
          border-radius: 10px;
          background: transparent;
          color: var(--text);
          padding: 11px;
          cursor: pointer;
          font-size: 10px;
          font-weight: 850;
          letter-spacing: .08em;
          text-transform: uppercase;
          transition: all .2s ease;
        }

        .product-add:hover:not(:disabled) {
          background: var(--text);
          color: var(--page-bg);
        }

        .product-add:disabled {
          cursor: not-allowed;
          border-color: var(--border);
          color: var(--subtext);
          opacity: .55;
        }

        .drawer-overlay {
          position: fixed;
          inset: 0;
          z-index: 100;
          background: rgba(0,0,0,.42);
          backdrop-filter: blur(4px);
          display: flex;
          justify-content: flex-end;
        }

        .cart-drawer {
          width: min(470px, 100%);
          height: 100%;
          background: var(--card-bg);
          color: var(--text);
          display: flex;
          flex-direction: column;
          box-shadow: -30px 0 80px rgba(0,0,0,.15);
          animation: drawerIn .28s ease-out;
        }

        @keyframes drawerIn {
          from { transform: translateX(30px); opacity: .6; }
          to { transform: translateX(0); opacity: 1; }
        }

        .drawer-header {
          padding: 28px 28px 22px;
          border-bottom: 1px solid var(--border);
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .drawer-header h2 {
          margin: 8px 0 0;
          font-size: 27px;
          letter-spacing: -.045em;
          color: var(--text);
        }

        .close-button {
          width: 36px;
          height: 36px;
          border: 1px solid var(--border);
          border-radius: 50%;
          background: transparent;
          color: var(--text);
          cursor: pointer;
          font-size: 20px;
          line-height: 1;
        }

        .cart-items {
          flex: 1;
          overflow-y: auto;
          padding: 22px 28px;
        }

        .cart-list {
          display: flex;
          flex-direction: column;
        }

        .cart-item {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          padding: 18px 0;
          border-bottom: 1px solid var(--border);
        }

        .cart-item-name {
          font-size: 13px;
          font-weight: 750;
          line-height: 1.35;
          color: var(--text);
        }

        .cart-item-price {
          color: var(--subtext);
          font-size: 12px;
          margin-top: 5px;
        }

        .quantity-control {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        .quantity-control > button:not(.remove-item) {
          width: 27px;
          height: 27px;
          border: 1px solid var(--border);
          border-radius: 7px;
          background: transparent;
          cursor: pointer;
          color: var(--text);
        }

        .quantity-control > span {
          min-width: 22px;
          text-align: center;
          font-size: 12px;
          font-weight: 800;
          color: var(--text);
        }

        .remove-item {
          width: 100%;
          border: 0;
          background: transparent;
          color: #a33d3d;
          cursor: pointer;
          font-size: 9px;
          font-weight: 750;
          text-align: right;
          padding: 2px 0;
        }

        .empty-cart {
          min-height: 55vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .empty-icon {
          width: 56px;
          height: 56px;
          border: 1px solid var(--border);
          border-radius: 50%;
          display: grid;
          place-items: center;
          font-size: 20px;
          margin-bottom: 18px;
          color: var(--text);
        }

        .empty-cart h3 {
          margin: 0 0 6px;
          font-size: 17px;
          color: var(--text);
        }

        .empty-cart p {
          margin: 0;
          color: var(--subtext);
          font-size: 12px;
        }

        .checkout-panel {
          padding: 24px 28px 28px;
          border-top: 1px solid var(--border);
          background: color-mix(in srgb, var(--text) 3%, var(--card-bg));
        }

        .subtotal-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 20px;
          font-size: 13px;
          color: var(--subtext);
        }

        .subtotal-row strong {
          color: var(--text);
          font-size: 20px;
          letter-spacing: -.03em;
        }

        .checkout-label {
          margin-bottom: 13px;
        }

        .checkout-label input {
          margin-top: 1px;
        }

        .checkout-button {
          margin-top: 4px;
        }

        .orders-page {
          width: 100%;
          max-width: 1000px;
          margin: 20px auto 50px;
        }

        .page-heading {
          margin-bottom: 42px;
        }

        .page-heading h1 {
          font-size: clamp(42px, 6vw, 68px);
          margin-bottom: 12px;
          color: var(--text);
        }

        .page-heading p {
          margin: 0;
          color: var(--subtext);
          font-size: 14px;
        }

        .orders-list {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .order-card {
          border: 1px solid var(--border);
          border-radius: 18px;
          padding: 22px;
          background: var(--card-bg);
        }

        .order-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          padding-bottom: 18px;
          border-bottom: 1px solid var(--border);
        }

        .order-number {
          display: block;
          font-size: 14px;
          font-weight: 800;
          color: var(--text);
        }

        .order-date {
          display: block;
          margin-top: 5px;
          color: var(--subtext);
          font-size: 10px;
        }

        .order-status {
          border: 1px solid color-mix(in srgb, #287442 30%, transparent);
          background: color-mix(in srgb, #287442 12%, var(--card-bg));
          color: #287442;
          border-radius: 999px;
          padding: 6px 10px;
          font-size: 8px;
          font-weight: 850;
          letter-spacing: .1em;
        }

        .order-address {
          padding: 18px 0;
        }

        .order-address > span {
          color: var(--subtext);
          text-transform: uppercase;
          letter-spacing: .12em;
          font-size: 8px;
          font-weight: 850;
        }

        .order-address p {
          margin: 7px 0 0;
          font-size: 12px;
          color: var(--text);
        }

        .order-items {
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
          padding: 12px 0;
        }

        .order-item-row {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          padding: 6px 0;
          font-size: 11px;
          color: var(--subtext);
        }

        .order-item-row strong {
          color: var(--text);
        }

        .order-total {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 12px;
          padding-top: 17px;
          font-size: 11px;
          color: var(--subtext);
        }

        .order-total strong {
          color: var(--text);
          font-size: 19px;
        }

        .site-footer {
          border-top: 1px solid var(--border);
          background: color-mix(in srgb, var(--text) 2%, var(--page-bg));
          padding: 60px 40px 30px;
          margin-top: auto;
        }

        .footer-inner {
          display: flex;
          justify-content: space-between;
          gap: 40px;
          padding-bottom: 40px;
          border-bottom: 1px solid var(--border);
        }

        .footer-brand p {
          margin-top: 12px;
          color: var(--subtext);
          font-size: 13px;
          max-width: 300px;
        }

        .footer-links {
          display: flex;
          gap: 60px;
        }

        .footer-col {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .footer-col a {
          color: var(--subtext);
          font-size: 12px;
          cursor: pointer;
          transition: color .2s ease;
        }

        .footer-col a:hover {
          color: var(--text);
        }

        .footer-bottom {
          padding-top: 25px;
          text-align: center;
          color: var(--subtext);
          font-size: 11px;
        }

        .state-message {
          padding: 100px 20px;
          text-align: center;
          color: var(--subtext);
          font-size: 13px;
        }

        .error-text {
          color: #b83d3d;
        }

        @media (max-width: 1050px) {
          .header-inner,
          .store main,
          .site-footer {
            padding-left: 24px;
            padding-right: 24px;
          }
        }

        @media (max-width: 780px) {
          .header-inner,
          .store main,
          .site-footer {
            padding-left: 16px;
            padding-right: 16px;
          }

          .header-inner {
            min-height: 66px;
          }

          .main-nav,
          .logout-button {
            display: none;
          }

          .hero {
            min-height: 390px;
            border-radius: 22px;
            margin-bottom: 42px;
          }

          .hero h2 {
            font-size: 48px;
          }

          .product-image {
            height: 250px;
          }

          .collection-header {
            align-items: flex-start;
          }

          .footer-inner {
            flex-direction: column;
            gap: 30px;
          }
        }

        @media (max-width: 480px) {
          .hide-mobile {
            display: none;
          }

          .header-right {
            gap: 6px;
          }

          .icon-button,
          .cart-button {
            width: 40px;
            padding: 0;
          }

          .hero {
            padding: 30px 24px;
          }

          .hero h2 {
            font-size: 41px;
          }

          .hero-meta {
            flex-wrap: wrap;
            gap: 9px;
          }

          .product-grid {
            grid-template-columns: 1fr;
          }

          .product-image {
            height: 310px;
          }

          .product-card {
            border-radius: 17px;
          }

          .orders-page {
            margin-top: 25px;
          }

          .order-top {
            flex-direction: column;
          }
        }
      `}</style>

      <Navbar
        cartCount={totalCartCount}
        onOpenCart={handleOpenCart}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAuth={openAuth}
      />

      <AuthModal 
        isOpen={isAuthOpen} 
        onClose={() => setIsAuthOpen(false)} 
        initialRegister={authIsRegistering} 
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onCheckout={handleCheckout}
        address={address}
        setAddress={setAddress}
        onOpenAuth={openAuth}
      />

      <main>
        {statusMsg && (
          <div className="status-banner">
            <div className="status-message">{statusMsg}</div>
          </div>
        )}

        {isAuthenticated && activeTab === 'orders' ? (
          <OrdersView />
        ) : (
          <div>
            <section className="hero">
              <span className="eyebrow">DEV DAY / PRIVATE COLLECTION</span>
              <h2>Next-gen gear.<br />No ordinary store.</h2>
              <p>
                A curated developer collection powered by Fastify Gateway,
                Node.js gRPC microservices, and AWS Graviton readiness.
              </p>
              <div className="hero-meta">
                <span>Limited collection</span>
                <i />
                <span>Built for builders</span>
                <i />
                <span>Ships worldwide</span>
              </div>
            </section>

            <div className="collection-header">
              <div>
                <span className="eyebrow">THE COLLECTION</span>
                <h2 className="collection-title">Developer essentials</h2>
              </div>
              <span className="collection-count">
                {products.length} {products.length === 1 ? 'piece' : 'pieces'}
              </span>
            </div>

            <div className="product-grid">
              {Array.isArray(products) && products.map(p => {
                const isOutOfStock =
                  p.stock_status === 'OUT_OF_STOCK' || p.stock_quantity === 0;

                const imageUrl =
                  p.image_url ||
                  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=700&q=85';

                return (
                  <article key={p.id} className="product-card">
                    <div className="product-image">
                      <img src={imageUrl} alt={p.name} loading="lazy" />
                      <span className="product-badge">
                        {isOutOfStock ? 'Unavailable' : 'Available'}
                      </span>
                    </div>

                    <div className="product-content">
                      {p.category && (
                        <span className="product-category">{p.category}</span>
                      )}

                      <h3 className="product-name">{p.name}</h3>

                      {p.description && (
                        <p className="product-description">{p.description}</p>
                      )}

                      <div className="product-footer">
                        <div className="product-price-row">
                          <span className="product-price">${p.price}</span>
                          <span className={isOutOfStock ? 'stock-pill out' : 'stock-pill in'}>
                            {isOutOfStock ? 'Out of stock' : 'In stock'}
                          </span>
                        </div>

                        <button
                          onClick={() => handleAddToCart(p.id)}
                          disabled={isOutOfStock}
                          className="product-add"
                        >
                          {isOutOfStock ? 'Unavailable' : 'Add to bag'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <Footer />
      <ChatWidget onCartUpdate={refreshCart}/>
    </div>
  );
}

// ============================================================
// ENTRY POINT
// ============================================================
export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainShop />
      </AuthProvider>
    </ThemeProvider>
  );
}