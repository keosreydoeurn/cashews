import { assetUrl } from "./api";

const IMAGE_BY_SLUG = {
  "kampong-thom-raw-cashews": "cashew-raw-closeup.jpg",
  "honey-roasted-cashews": "cashew-honey.jpg",
  "sea-salt-cashews": "cashew-salted.jpg",
  "creamy-cashew-butter": "cashew-butter.jpg",
  "crunchy-cashew-butter": "cashew-butter-creamy.jpg",
  "cambodian-gift-box": "cashew-box.jpg",
  "chocolate-cashew-butter": "cashew-cacao.jpg",
  "family-snack-box": "cashew-family.jpg"
};

export function cashewImage(product = {}) {
  if (product.images?.[0]) return assetUrl(product.images[0]);
  if (product.image) return assetUrl(product.image);
  const image = IMAGE_BY_SLUG[product.slug] ?? (
    product.category === "Cashew Butter" ? "cashew-butter.jpg" :
    product.category === "Gift Sets" ? "cashew-gift.jpg" : "cashew-raw-bowl.jpg"
  );
  return `/images/${image}`;
}