import { createContext, useContext, useMemo, useState } from "react";
import { cashewImage } from "./api";

const AuthContext = createContext(null);
const CartContext = createContext(null);
const CurrencyContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("kroya_user")); } catch { return null; }
  });
  const signIn = ({ token, user: nextUser }) => {
    localStorage.setItem("kroya_token", token);
    localStorage.setItem("kroya_user", JSON.stringify(nextUser));
    setUser(nextUser);
  };
  const signOut = () => {
    localStorage.removeItem("kroya_token");
    localStorage.removeItem("kroya_user");
    setUser(null);
  };
  const updateUser = (nextUser) => {
    localStorage.setItem("kroya_user", JSON.stringify(nextUser));
    setUser(nextUser);
  };
  return <AuthContext.Provider value={{ user, signIn, signOut, updateUser }}>{children}</AuthContext.Provider>;
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return (JSON.parse(localStorage.getItem("kroya_cart")) ?? []).map((item) => ({
        ...item,
        image: item.image ?? cashewImage(item)
      }));
    } catch { return []; }
  });
  const [discount, setDiscountState] = useState(() => {
    try { return JSON.parse(localStorage.getItem("kroya_discount")) ?? null; } catch { return null; }
  });
  const save = (next) => {
    setItems(next);
    localStorage.setItem("kroya_cart", JSON.stringify(next));
  };
  const setDiscount = (next) => {
    setDiscountState(next);
    if (next) localStorage.setItem("kroya_discount", JSON.stringify(next));
    else localStorage.removeItem("kroya_discount");
  };
  const add = (product, packageSize = product.packageSizes?.[0] ?? "250g", quantity = 1) => {
    const key = `${product.id}:${packageSize}`;
    const found = items.find((item) => item.key === key);
    const price = Number(product.discountPrices?.[packageSize] ?? product.packagePrices?.[packageSize] ?? product.price);
    const availableStock = Number(product.availableStock ?? product.stock);
    save(found
    ? items.map((item) => item.key === key ? { ...item, price, image: cashewImage(product), stock: availableStock, quantity: Math.min(item.quantity + quantity, availableStock) } : item)
    : [...items, { key, productId: product.id, slug: product.slug, category: product.category, name: product.name, price, image: cashewImage(product), stock: availableStock, packageSize, quantity: Math.min(quantity, availableStock) }]);
  };
  const update = (key, quantity) => save(items.map((item) => item.key === key ? { ...item, quantity: Math.max(1, Math.min(Number(quantity) || 1, item.stock)) } : item));
  const remove = (key) => {
    const next = items.filter((item) => item.key !== key);
    save(next);
    if (!next.length) setDiscount(null);
  };
  const clear = () => { save([]); setDiscount(null); };
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return <CartContext.Provider value={{ items, add, update, remove, clear, subtotal, discount, setDiscount, count: items.reduce((n, item) => n + item.quantity, 0) }}>{children}</CartContext.Provider>;
}

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(() => localStorage.getItem("kroya_currency") ?? "USD");
  const chooseCurrency = (next) => {
    localStorage.setItem("kroya_currency", next);
    setCurrency(next);
  };
  const format = (usd) => currency === "KHR"
    ? `${Math.round(Number(usd) * 4100).toLocaleString("en-US")} ៛`
    : `$${Number(usd).toFixed(2)}`;
  const value = useMemo(() => ({ currency, setCurrency: chooseCurrency, format }), [currency]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
export const useCart = () => useContext(CartContext);
export const useCurrency = () => useContext(CurrencyContext);
