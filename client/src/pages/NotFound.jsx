import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export function NotFound() {
  return (
    <div className="section empty-state"><span>✳</span><h1>A little detour.</h1><p>We couldn't find that page, but there's something lovely in the shop.</p><Link className="button button-dark" to="/shop">Find your way back <ArrowRight size={16} /></Link></div>
  );
}