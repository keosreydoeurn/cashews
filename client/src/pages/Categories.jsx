import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { api, asArray } from "../utils/api";
import { useReveal } from "../hooks/useReveal";

export function Categories() {
  const [categories, setCategories] = useState([]);
  const [categoryGridRef, categoryInView] = useReveal();

  useEffect(() => { api("/marketing/categories").then((result) => setCategories(asArray(result, "categories"))).catch(console.error); }, []);

  const imageForCategory = (name) => name.toLowerCase().includes("butter") ? "/images/cashew-butter.jpg" : name.toLowerCase().includes("gift") ? "/images/cashew-box.jpg" : "/images/cashew-raw-bowl.jpg";

  return (
    <div className="page-shell categories-page">
      <section className="page-intro categories-intro">
        <div>
          <p className="eyebrow">FIND YOUR PANTRY FAVORITE</p>
          <h1>Shop by <em>category.</em></h1>
          <p>Explore the KROYA range by the way you like to enjoy cashews.</p>
        </div>
        <Link className="categories-browse" to="/shop">Browse every product <ArrowRight size={15} /></Link>
      </section>
      <section className="section category-page-grid">
        <div ref={categoryGridRef} className={`category-grid${categoryInView ? " is-visible" : ""}`}>
          {categories.map((category, index) => (
            <Link className="category-tile" to={`/shop?category=${encodeURIComponent(category.name)}`} key={category.name}>
              <span className="category-media">
                <img src={imageForCategory(category.name)} alt={`${category.name} cashews`} />
                <span className="category-number">0{index + 1} / {String(categories.length).padStart(2, "0")}</span>
              </span>
              <div className="category-body">
                <h3>{category.name}</h3>
                <p>{category.description || "Explore products in this collection."}</p>
                <span className="category-cta">Explore the collection <ArrowRight size={14} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
