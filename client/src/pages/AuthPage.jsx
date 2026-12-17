import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../utils/api";

export function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { signIn } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api(`/auth/${isRegister ? "register" : "login"}`, { method: "POST", body: form });
      signIn(data);
      navigate(params.get("next") || (data.user.role === "admin" ? "/admin" : "/account"));
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <main className="auth-standalone">
      <div className="auth-brand-block">
        <Link to="/" className="brand"><span className="brand-mark">K</span><span>KROYA<small>CASHEW</small></span></Link>
        <p>From Cambodia's farms to your table.</p>
      </div>
      <section className="auth-card">
        <p className="auth-site-note">PREMIUM CAMBODIAN CASHEWS · GROWN WITH CARE</p>
        <p className="eyebrow">{isRegister ? "A PLACE AT OUR TABLE" : "WELCOME BACK"}</p>
        <h1>{isRegister ? "Come on in." : "Lovely to see you."}</h1>
        <p>{isRegister ? "Create an account to save your details and follow your orders." : "Sign in to find your orders and favorite pantry things."}</p>
        {error && <div className="notice error">{error}</div>}
        <form onSubmit={submit}>
          {isRegister && <label>Your name<input required minLength="2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}
          <label>Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Password<input required type="password" minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <button className="button button-dark checkout-button" disabled={busy}>{busy ? "One moment\u2026" : isRegister ? "Create your account" : "Sign in"} <ArrowRight size={16} /></button>
        </form>
        <p className="auth-switch">{isRegister ? "Already have a little spot here?" : "New to our table?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
        <p className="auth-security">Your password is protected using a one-way password hash. We use your account to keep your order history together; never share your password with anyone.</p>
      </section>
      <Link to="/" className="auth-back-link">Back to the website</Link>
    </main>
  );
}