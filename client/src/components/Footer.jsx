import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer>
      <div className="footer-main">
        <div className="footer-brand">
          <Link to="/" className="brand brand-light"><span className="brand-mark">K</span><span>KROYA<small>CASHEW</small></span></Link>
          <p>Good food, grown with care.<br />From Cambodia's farms to your table.</p>
        </div>
        <div>
          <h4>Explore</h4>
          <Link to="/shop">Shop all</Link>
          <Link to="/about">Our story</Link>
          <Link to="/journal">Journal & recipes</Link>
          <Link to="/wholesale">Wholesale</Link>
        </div>
        <div>
          <h4>Help</h4>
          <Link to="/contact">Contact us</Link>
          <Link to="/contact">Shipping information</Link>
          <Link to="/contact">Returns & care</Link>
          <Link to="/account">My account</Link>
        </div>
        <div>
          <h4>Find us</h4>
          <p>Phnom Penh, Cambodia</p>
          <a href="mailto:hello@kroyacashew.com">hello@kroyacashew.com</a>
          <p className="socials">Instagram&nbsp;&nbsp; Pinterest&nbsp;&nbsp; Facebook</p>
        </div>
      </div>
      <div className="footer-bottom"><span>© 2025 KROYA CASHEW · Proudly Cambodian</span><span>Privacy · Terms · Made with care</span></div>
    </footer>
  );
}
