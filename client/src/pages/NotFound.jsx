import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export function NotFound() {
  return (
    <div className="section empty-state"><span>✳</span><h1>A little detour.</h1><p>We couldn't find that page. You can check your order updates and delivery progress from your orders.</p><Link className="button button-dark" to="/orders">Track an order <ArrowRight size={16} /></Link></div>
  );
}
