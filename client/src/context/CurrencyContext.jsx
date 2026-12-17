import { createContext, useContext, useState, useMemo } from "react";

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(() => localStorage.getItem("kroya_currency") ?? "USD");

  const chooseCurrency = (next) => {
    localStorage.setItem("kroya_currency", next);
    setCurrency(next);
  };

  const format = (usd) => currency === "KHR"
    ? `${Math.round(Number(usd) * 4100).toLocaleString("en-US")} \u17DB`
    : `$${Number(usd).toFixed(2)}`;

  const value = useMemo(() => ({ currency, setCurrency: chooseCurrency, format }), [currency]);

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export const useCurrency = () => useContext(CurrencyContext);