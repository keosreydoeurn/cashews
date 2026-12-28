import { Layout } from "./components";
import { Home, Shop, Categories, ProductDetail, Cart, Checkout, AuthPage, OrdersPage, Account, OrderTracking, Wholesale, Contact, About, Journal, JournalArticle, Admin, NotFound } from "./pages";
import { Routes, Route } from "react-router-dom";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/product/:slug" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/account" element={<Account />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/track-order/:id" element={<OrderTracking />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/wholesale" element={<Wholesale />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/journal/:slug" element={<JournalArticle />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
