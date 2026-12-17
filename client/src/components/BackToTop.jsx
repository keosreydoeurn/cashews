import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 360);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  function scrollToTop() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <button className={`back-to-top${visible ? " is-visible" : ""}`} type="button" onClick={scrollToTop} aria-label="Back to top" tabIndex={visible ? 0 : -1} aria-hidden={!visible}>
      <ArrowUp size={18} strokeWidth={2.2} />
    </button>
  );
}
