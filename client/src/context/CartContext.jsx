import { createContext, useContext, useState } from "react";
import { cashewImage } from "../utils/imageUtils";
import { asArray } from "../utils/api";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return asArray(JSON.parse(localStorage.getItem("kroya_cart"))).filter((item) => item && typeof item === "object").map((item) => ({
        ...item,
        image: item.image ?? cashewImage(item)
      }));
    } catch {
      return [];
    }
  });

  const [discount, setDiscountState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("kroya_discount")) ?? null;
    } catch {
      return null;
    }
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

  return (
    <CartContext.Provider value={{ items, add, update, remove, clear, subtotal, discount, setDiscount, count: items.reduce((n, item) => n + item.quantity, 0) }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
