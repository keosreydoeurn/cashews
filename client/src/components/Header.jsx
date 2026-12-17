import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ChevronDown, ShoppingBag, ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useCurrency } from "../context/CurrencyContext";
import { useTranslation } from "../context/TranslationContext";

export function Header() {
  const { user } = useAuth();
  const { count } = useCart();
  const { currency, setCurrency } = useCurrency();
  const { language, choose, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isNavActive = (path) =>
    pathname === path ||
    (path === "/shop" && (pathname.startsWith("/product/") || pathname === "/categories")) ||
    (path !== "/" && pathname.startsWith(`${path}/`));
  
  const navItems = [
    { path: "/", label: t("home") },
    { path: "/shop", label: t("shop") },
    { path: "/about", label: t("about") },
    { path: "/wholesale", label: t("wholesale") },
    { path: "/journal", label: t("journal") },
    { path: "/contact", label: t("contact") }
  ];

  const userNavItems = user?.role === "customer" ? [{ path: "/orders", label: t("orders") }] : [];
  const adminNavItems = user?.role === "admin" ? [{ path: "/admin", label: t("admin") }] : [];

  return (
    <>
      <div className="announcement">{t("announcement")} <span>✳</span></div>
      <header className="header">
        <button className="icon-btn mobile-menu" aria-label={t("categories")} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <Link to="/" className="brand"><span className="brand-mark">K</span><span>KROYA<small>CASHEW</small></span></Link>
        
        <nav className={`main-nav ${open ? "nav-open" : ""}`} role="navigation" aria-label={t("categories")}>
          {navItems.map((item) => (
            <NavLink key={item.path} to={item.path} end={item.path === "/"} className={() => (isNavActive(item.path) ? "active" : "")} onClick={() => setOpen(false)}>{item.label}</NavLink>
          ))}
          {userNavItems.map((item) => (
            <NavLink key={item.path} to={item.path} end={item.path === "/"} className={() => (isNavActive(item.path) ? "active" : "")} onClick={() => setOpen(false)}>{item.label}</NavLink>
          ))}
          {adminNavItems.map((item) => (
            <NavLink key={item.path} to={item.path} end={item.path === "/"} className={() => (isNavActive(item.path) ? "active" : "")} onClick={() => setOpen(false)}>{item.label}</NavLink>
          ))}
        </nav>
        
        <div className="header-tools">
          <label className="select-wrap">
            <span className="sr-only">{t("language")}</span>
            <select value={language} onChange={(e) => choose(e.target.value)} aria-label={t("language")}>
              <option value="en">EN</option>
              <option value="km">KM</option>
            </select>
            <ChevronDown size={12} />
          </label>
          <label className="select-wrap currency-select">
            <span className="sr-only">{t("currency")}</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label={t("currency")}>
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
            <ChevronDown size={12} />
          </label>
          <button 
            className={`text-icon account-link ${user?.role === "admin" ? "admin-return-link" : ""}`} 
            aria-label={user?.role === "admin" ? t("backToAdmin") : undefined} 
            onClick={() => navigate(user?.role === "admin" ? "/admin" : user ? "/account" : "/login")}
          >
            {user?.role === "admin" ? t("backToAdmin") : user ? user.name.split(" ")[0] : t("signIn")}
          </button>
          <Link to="/cart" className="bag-link" aria-label={`${t("cart")}, ${count} items`}>
            <ShoppingBag size={19} /><span>{count}</span>
          </Link>
        </div>
      </header>
    </>
  );
}
