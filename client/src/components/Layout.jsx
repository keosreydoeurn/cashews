import { useLocation } from "react-router-dom";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { BackToTop } from "./BackToTop";

export function Layout({ children }) {
  const location = useLocation();
  if (location.pathname.startsWith("/admin") || ["/login", "/register"].includes(location.pathname)) return children;
  return <><Header /><main>{children}</main><Footer /><BackToTop /></>;
}
