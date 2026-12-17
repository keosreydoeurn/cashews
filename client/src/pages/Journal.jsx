import { useLayoutEffect, useRef, useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ArrowLeft } from "lucide-react";
import { NotFound } from "./NotFound";
import { cashewImage } from "../utils/imageUtils";

const PHOTOS = {
  butter: "/images/cashew-butter.jpg"
};

const journalEntries = [
  {
    slug: "cashew-nutrition",
    category: "CASHEW NUTRITION",
    topic: "Nutrition",
    title: "A little nut, a whole lot of goodness",
    description: "Get to know cashews' nutrients, serving ideas and what to check on the label.",
    image: "/images/cashew-unpeeled.jpg",
    date: "A note from our kitchen",
    minutes: 3,
    sections: [
      { heading: "What's in a cashew?", paragraphs: ["Cashews provide plant-based protein, dietary fat and carbohydrates, along with nutrients such as copper and magnesium. The amount in a serving depends on the portion, variety and how the cashews are prepared.", "Roasting, added oil, salt, sugar, honey or other seasonings can change the nutrition information. For accurate numbers, use the nutrition panel on the package you have rather than a general estimate."] },
      { heading: "Make the portion work for you", paragraphs: ["A small handful can add crunch to breakfast, salads, noodles or grain bowls. Pairing cashews with fruit or vegetables is an easy way to make a snack feel more filling and varied.", "If you are comparing products, check the serving size as well as the calories and nutrients per serving. A package may list values for a portion that differs from how much you usually eat."] },
      { heading: "A note about allergies", paragraphs: ["Cashews are tree nuts and can cause serious allergic reactions. Read the allergen statement every time, especially on mixed or flavored products, and follow advice from your healthcare professional. Nutrition information is general and is not personal medical advice."] }
    ]
  },
  {
    slug: "cambodian-cashew-agriculture",
    category: "CAMBODIAN AGRICULTURE",
    topic: "Cambodian agriculture",
    title: "Where our Cambodian harvest begins",
    description: "A closer look at the cashew tree, the harvest journey and the details that make an origin story trustworthy.",
    image: "/images/cashew-fruit.jpg",
    date: "Stories from home",
    minutes: 4,
    sections: [
      { heading: "From tree to kernel", paragraphs: ["Cashews grow on cashew trees. The nut develops outside the cashew apple, attached beneath it. After harvest, the nuts need careful processing before the familiar edible kernel is ready to eat.", "The journey from harvest to pantry can include drying, sorting, shelling, grading and packing. Each step affects quality and requires care; the exact process depends on the grower and processor."] },
      { heading: "Celebrating Cambodia with care", paragraphs: ["Cambodia has a strong agricultural tradition, and Cambodian cashews are an important part of the country's food and farming story. Supporting local producers can help bring more attention to the people and skills behind the harvest.", "A meaningful origin claim should be backed by traceable supplier and batch information. We want customers to be able to learn where a product was grown and processed, so specific farm, province and sourcing details should be confirmed for each batch rather than assumed from a general brand story."] },
      { heading: "What to look for", paragraphs: ["Look for clear origin information, a named producer or importer, and a way to contact the seller with questions. For wholesale purchases, buyers can ask about harvest timing, processing, food-safety documentation and export requirements before placing an order.", "Wholesale minimums, case packs, pricing, lead times and export arrangements are confirmed individually. International shipping and import requirements depend on the destination and are not quoted automatically."] }
    ]
  },
  {
    slug: "cashew-butter-breakfast",
    category: "CASHEW RECIPES",
    topic: "Recipes",
    title: "The simplest cashew butter breakfast",
    description: "Make a quick banana and cashew butter toast, with a little crunch on top.",
    image: PHOTOS.butter,
    date: "A little recipe",
    minutes: 2,
    sections: [
      { heading: "What you'll need", paragraphs: ["Makes one serving. Gather one slice of toast, one tablespoon of cashew butter, half a banana and one teaspoon of chopped cashews. Cinnamon is optional; a small drizzle of honey is optional too."] },
      { heading: "Put it together", items: ["Toast the bread until it is as crisp as you like.", "Spread the cashew butter over the warm toast.", "Add sliced banana and sprinkle with chopped cashews.", "Finish with cinnamon or a little honey, if you like, and enjoy straight away."] },
      { heading: "Easy variations", paragraphs: ["Try sliced pear instead of banana, add a spoonful of plain yogurt on the side, or stir cashew butter into warm oats. For a savory option, skip the fruit and pair the spread with toast and sliced cucumber.", "Cashews are tree nuts. Check product packaging for allergen warnings, ingredients and storage instructions; use a clean utensil when serving from the jar."] }
    ]
  },
  {
    slug: "everyday-cashew-ideas",
    category: "HEALTHY LIVING",
    topic: "Healthy living",
    title: "A few easy ways to enjoy cashews",
    description: "Simple snack and meal ideas for adding cashews to everyday cooking.",
    image: "/images/cashew-hand.jpg",
    date: "Everyday ideas",
    minutes: 3,
    sections: [
      { heading: "Add crunch to familiar meals", paragraphs: ["Scatter chopped roasted cashews over roasted vegetables, rice bowls or noodle dishes just before serving. A small amount adds texture and a mild, buttery flavor.", "For a quick snack, combine cashews with dried fruit or plain popcorn. Keep portions in mind, and check the labels on every ingredient if you are managing an allergy or dietary restriction."] },
      { heading: "Blend into sauces and spreads", paragraphs: ["Soaked cashews can be blended with water and seasonings to make a creamy base for sauces. Adjust the texture gradually and refrigerate leftovers promptly in a clean, covered container.", "Cashew butter is an easy addition to oatmeal, smoothies and toast. Stir the jar if natural oil has separated, and follow the package directions after opening."] },
      { heading: "Keep it balanced and safe", paragraphs: ["Cashews can be one part of a varied diet; no single food is a shortcut to health. Choose plain or seasoned varieties based on your preferences, and compare the ingredient and nutrition panels when that matters to you.", "Tree-nut allergies can be serious. Avoid cashews if you have been told to do so, and take cross-contact warnings on packaging seriously."] }
    ]
  },
  {
    slug: "read-a-cashew-label",
    category: "BRAND NOTES",
    topic: "Brand notes",
    title: "What to look for on a cashew label",
    description: "A practical guide to ingredients, allergens, pack sizes, dates and storage details.",
    image: "/images/cashew-salted.jpg",
    date: "From the KROYA pantry",
    minutes: 3,
    sections: [
      { heading: "Start with the ingredients", paragraphs: ["A short ingredient list makes it easier to see what is in the pack. Plain cashews may list just cashews; flavored varieties can include salt, honey, spices, cacao, sweeteners or oils.", "Check the allergen statement even when a product looks familiar. Recipes and manufacturing processes can change, and some products may be made in facilities that also handle other allergens."] },
      { heading: "Check the details before buying", items: ["Net weight and package size, so you can compare value fairly.", "Best-before date and any batch or lot code.", "Nutrition information per serving, including the serving size.", "Storage instructions, particularly after opening.", "Seller or manufacturer contact details for questions or concerns."] },
      { heading: "A transparent note from KROYA", paragraphs: ["Product descriptions and nutrition examples on this website are starter catalog information. Always treat the current physical package as the source of truth for ingredients, allergens, nutrition, origin and dates. If any product detail is missing or unclear, contact the seller before eating or ordering."] }
    ]
  }
];

export function Journal() {
  const [activeTopic, setActiveTopic] = useState("All notes");
  const pageRef = useRef(null);

  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return undefined;
    const targets = root.querySelectorAll(".journal-intro .eyebrow, .journal-intro h1, .journal-intro>p:not(.eyebrow), .journal-header-cta, .journal-featured, .journal-card-modern, .journal-disclaimer");
    targets.forEach((el) => el.classList.add("pop"));
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-visible", entry.isIntersecting));
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  const topics = ["All notes", ...new Set(journalEntries.map((entry) => entry.topic))];
  const filtered = activeTopic === "All notes" ? journalEntries : journalEntries.filter((entry) => entry.topic === activeTopic);
  const [featured, ...rest] = filtered;

  return (
    <div className="page-shell journal-page" ref={pageRef}>
      <section className="page-intro journal-intro">
        <p className="eyebrow">NOTES FROM OUR TABLE</p>
        <h1>A little more <em>good to know.</em></h1>
        <p>Stories, simple recipes and little things we've learned along the way.</p>
        <div className="journal-filters" role="group" aria-label="Filter articles by topic">
          {topics.map((topic) => (
            <button type="button" key={topic} className={activeTopic === topic ? "is-active" : ""} aria-pressed={activeTopic === topic} onClick={() => setActiveTopic(topic)}>{topic}</button>
          ))}
        </div>
        {featured && <Link className="shared-hero-cta journal-header-cta" to={`/journal/${featured.slug}`}>Read the featured story <ArrowRight size={16} /></Link>}
      </section>
      {featured && (
        <div className="journal-featured-wrap">
          <Link className="journal-featured" to={`/journal/${featured.slug}`}>
            <span className="journal-featured-media"><img src={featured.image} alt={featured.title} /></span>
            <span className="journal-featured-body">
              <p className="eyebrow">{featured.category}</p>
              <h2>{featured.title}</h2>
              <p className="journal-featured-desc">{featured.description}</p>
              <span className="journal-meta">{featured.minutes} min read · {featured.date}</span>
              <span className="journal-cta">Read full article <ArrowRight size={15} /></span>
            </span>
          </Link>
        </div>
      )}
      {rest.length > 0 && (
        <section className="section journal-grid journal-grid-modern">
          {rest.map((entry) => (
            <Link className="journal-card journal-card-modern" key={entry.slug} to={`/journal/${entry.slug}`}>
              <span className="journal-card-media"><img src={entry.image} alt={entry.title} /><span className="journal-card-pill">{entry.category}</span></span>
              <span className="journal-meta">{entry.minutes} min read · {entry.date}</span>
              <h2>{entry.title}</h2>
              <p>{entry.description}</p>
              <span className="journal-read">Read full article <ArrowRight size={14} /></span>
            </Link>
          ))}
        </section>
      )}
      <p className="journal-disclaimer">General food information only. Nutrition and allergen details vary by product; check the current packaging and consult a qualified health professional for personal dietary guidance.</p>
    </div>
  );
}

export function JournalArticle() {
  const { slug } = useParams();
  const entry = journalEntries.find((item) => item.slug === slug);
  if (!entry) return <NotFound />;
  
  const [progress, setProgress] = useState(0);
  const articleRef = useRef(null);
  
  useLayoutEffect(() => {
    const root = articleRef.current;
    if (!root) return undefined;
    const targets = root.querySelectorAll(".article-hero, .article-cover, .article-section, .article-note-simple, .article-footer .eyebrow, .article-footer h2, .article-related-card");
    targets.forEach((el) => el.classList.add("pop"));
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-visible", entry.isIntersecting));
    }, { threshold: 0.1, rootMargin: "0px 0px -8% 0px" });
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  
  useEffect(() => {
    const onScroll = () => {
      const article = articleRef.current;
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const articleHeight = rect.height;
      const scrollableHeight = articleHeight - viewportHeight;
      if (scrollableHeight <= 0) return;
      const progressValue = Math.max(0, Math.min(1, -rect.top / scrollableHeight));
      setProgress(progressValue);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  
  const related = journalEntries.filter((item) => item.slug !== entry.slug).slice(0, 3);
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  
  return (
    <div className="journal-article-page" ref={articleRef}>
      <div className="progress-bar" style={{ width: `${progress * 100}%` }} aria-hidden="true" />
      <Link className="article-back underlined" to="/journal"><ArrowLeft size={14} /> Back to Notes from our table</Link>
      <article>
        <header className="article-hero">
          <span className="article-category-pill">{entry.category}</span>
          <h1>{entry.title}</h1>
          <p className="article-deck">{entry.description}</p>
        </header>
        <figure className="article-cover">
          <img src={entry.image} alt={entry.title} />
        </figure>
        <div className="article-body article-sections-row">
          {entry.sections.map((section, sectionIndex) => (
            <section key={section.heading} className={`article-section${section.heading === "A note about allergies" ? " article-section-allergy" : ""}`}>
              <h2>{section.heading}</h2>
              {section.paragraphs?.map((paragraph, pIndex) => (
                <p key={pIndex}>{paragraph}</p>
              ))}
              {section.items && (
                <ul className="article-simple-list">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        <aside className="article-note-simple">
          <strong>General food information only.</strong>
          <p>Nutrition and allergen details vary by product; check the current packaging and consult a qualified health professional for personal dietary guidance.</p>
        </aside>
      </article>
      <footer className="article-footer">
        <p className="eyebrow">MORE FROM OUR TABLE</p>
        <h2>Keep reading <em>something good.</em></h2>
        <div className="article-related-grid">
          {related.map((item) => (
            <Link key={item.slug} to={`/journal/${item.slug}`} className="article-related-card">
              <span className="related-media"><img src={item.image} alt={item.title} /></span>
              <span className="related-pill">{item.topic}</span>
              <strong>{item.title}</strong>
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
