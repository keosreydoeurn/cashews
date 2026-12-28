import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api, asArray } from "../utils/api";
import { OrderHistory } from "../components/OrderHistory";

export function Account() {
  const { user, signOut, updateUser } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState({ name: user?.name ?? "", email: user?.email ?? "" });
  const [profileMessage, setProfileMessage] = useState("");
  const [addressMessage, setAddressMessage] = useState("");
  const [addressForm, setAddressForm] = useState({ recipient: "", phone: "", address: "", city: "", country: "Cambodia", postalCode: "", isDefault: false });
  const [busy, setBusy] = useState(false);

  async function loadAddresses() {
    const result = await api("/auth/me/addresses");
    setAddresses(asArray(result, "addresses"));
  }

  useEffect(() => {
    if (!user) return;
    setProfile({ name: user.name, email: user.email });
    api("/auth/me/addresses")
      .then((result) => setAddresses(asArray(result, "addresses")))
      .catch((e) => setError(e.message));
  }, [user?.id]);

  if (!user) return <div className="section empty-state"><h2>Your account is just around the corner.</h2><Link to="/login" className="button button-dark">Sign in</Link></div>;

  async function updateProfile(event) {
    event.preventDefault();
    setError("");
    setProfileMessage("");
    try {
      const { user: saved } = await api("/auth/me", { method: "PATCH", body: profile });
      updateUser(saved);
      setProfileMessage("Your profile has been updated.");
    } catch (e) { setError(e.message); }
  }

  async function addAddress(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setAddressMessage("");
    try {
      await api("/auth/me/addresses", { method: "POST", body: addressForm });
      await loadAddresses();
      setAddressForm({ recipient: "", phone: "", address: "", city: "", country: "Cambodia", postalCode: "", isDefault: false });
      setAddressMessage("Your delivery address has been saved.");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function makeDefault(address) {
    try {
      await api(`/auth/me/addresses/${address.id}`, { method: "PATCH", body: { isDefault: true } });
      await loadAddresses();
    } catch (e) { setError(e.message); }
  }

  async function deleteAddress(address) {
    try {
      await api(`/auth/me/addresses/${address.id}`, { method: "DELETE" });
      await loadAddresses();
    } catch (e) { setError(e.message); }
  }

  return (
    <div className="section account-page">
      <div className="account-heading">
        <div><p className="eyebrow">YOUR LITTLE CORNER</p><h1>Good to see you, <em>{user.name.split(" ")[0]}.</em></h1><p>{user.email}</p></div>
        <div className="account-heading-actions"><Link to="/orders" className="button button-outline">View orders</Link><button className="button button-outline" onClick={() => { signOut(); window.location.href = "/"; }}>Sign out</button></div>
      </div>
      <div className="account-summary"><div><span>Account name</span><strong>{user.name}</strong></div><div><span>Email for order updates</span><strong>{user.email}</strong></div></div>
      {error && <div className="notice error">{error}</div>}
      <section className="account-panel"><h2>Your profile</h2>{profileMessage && <div className="notice success">{profileMessage}</div>}<form className="account-profile-form" onSubmit={updateProfile}><label>Your name<input required minLength="2" maxLength="100" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label>Email address<input required type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label><button className="button button-outline">Save profile</button></form></section>
      <section className="account-panel"><h2>Delivery addresses</h2><p className="account-help">Save an address to select it quickly at checkout. Cambodia delivery is active; international addresses can be saved but need a manual shipping quote.</p>{addressMessage && <div className="notice success">{addressMessage}</div>}{addresses.length > 0 && <div className="saved-addresses">{addresses.map((address) => <article key={address.id}><div><strong>{address.recipient}{address.isDefault && <span className="default-label">Default</span>}</strong><p>{address.address}, {address.city}, {address.country} {address.postalCode}</p>{address.phone && <small>{address.phone}</small>}</div><div>{!address.isDefault && <button className="remove-link" onClick={() => makeDefault(address)}>Make default</button>}<button className="remove-link" onClick={() => deleteAddress(address)}>Remove</button></div></article>)}</div>}<form className="admin-form address-form" onSubmit={addAddress}><h3>Add a delivery address</h3><div className="form-grid"><label>Recipient<input required maxLength="100" value={addressForm.recipient} onChange={(event) => setAddressForm({ ...addressForm, recipient: event.target.value })} /></label><label>Phone<input type="tel" maxLength="40" value={addressForm.phone} onChange={(event) => setAddressForm({ ...addressForm, phone: event.target.value })} /></label><label className="full">Street address<input required maxLength="250" value={addressForm.address} onChange={(event) => setAddressForm({ ...addressForm, address: event.target.value })} /></label><label>City / province<input required maxLength="100" value={addressForm.city} onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })} /></label><label>Country<input required maxLength="100" value={addressForm.country} onChange={(event) => setAddressForm({ ...addressForm, country: event.target.value })} /></label><label>Postal code<input maxLength="30" value={addressForm.postalCode} onChange={(event) => setAddressForm({ ...addressForm, postalCode: event.target.value })} /></label></div><label className="save-address-choice"><input type="checkbox" checked={addressForm.isDefault} onChange={(event) => setAddressForm({ ...addressForm, isDefault: event.target.checked })} /> Make this my default address</label><button className="button button-dark" disabled={busy}>{busy ? "Saving\u2026" : "Save address"} <ArrowRight size={16} /></button></form></section>
      <OrderHistory orders={[]} loading={false} />
    </div>
  );
}
