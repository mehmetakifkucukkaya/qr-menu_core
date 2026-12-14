/**
 * Public menu UI copy dictionary (TR / EN).
 *
 * Kept dependency-free (no `@/` imports) so Node's `--import tsx --test`
 * runner can verify every key without path alias resolution.
 *
 * All Turkish strings match the existing UI labels verbatim so E2E tests
 * and screen-reader assertions stay 100% intact.
 */

export interface PublicCopy {
  selectLanguage: string;
  categories: string;
  menuSections: string;
  itemCount: (n: number) => string;
  badgeFeatured: string;
  badgePopular: string;
  badgeNew: string;
  noTranslation: string;
  containsPrefix: string;
  spiceLevel: (n: number) => string;
  addToCart: string;
  addToCartItem: (name: string) => string;
  decrease: string;
  increase: string;
  itemQuantity: (name: string) => string;
  myCart: string;
  myCartWithCount: (n: number) => string;
  orderSummary: string;
  emptyCart: string;
  emptyCartTitle: string;
  emptyCartHint: string;
  total: string;
  unitPrice: string;
  vatIncluded: string;
  goToCart: string;
  placeOrder: string;
  ordersDisabled: string;
  removeFromCart: string;
  removeFromCartAria: (name: string) => string;
  directions: string;
  call: string;
  signIn: string;
  signInAria: string;
  myAccount: string;
  loyaltyPointsAria: (points: number) => string;
  itemDetails: string;
  itemFacts: string;
  noDescription: string;
  halal: string;
  notHalal: string;
  alcoholWarning: string;
  containsAlcohol: string;
  legalWarning: string;
  legalNote: string;
  allergens: string;
  dietaryTags: string;
  ingredients: string;
  emptyMenuTitle: string;
  emptyMenuMessage: string;
  searchPlaceholder: string;
  searchLabel: string;
  clearSearch: string;
  clearFilters: string;
  noResultsTitle: string;
  noResultsMessage: string;
  showingResults: (n: number) => string;
}

const TR_COPY: PublicCopy = {
  selectLanguage: "Dil seçimi",
  categories: "Kategoriler",
  menuSections: "Menü bölümleri",
  itemCount: (n) => `${n} ürün`,
  badgeFeatured: "İmza",
  badgePopular: "Popüler",
  badgeNew: "Yeni",
  noTranslation: "Bu dilde çeviri yok",
  containsPrefix: "İçerir:",
  spiceLevel: (n) => `Acı seviyesi ${n}`,
  addToCart: "Sepete Ekle",
  addToCartItem: (name) => `Sepete Ekle: ${name}`,
  decrease: "Azalt",
  increase: "Arttır",
  itemQuantity: (name) => `${name} adedi`,
  myCart: "Sepetim",
  myCartWithCount: (n) => `Sepetim — ${n} ürün`,
  orderSummary: "Adisyon Özeti",
  emptyCart: "Henüz sepete ürün eklemediniz.",
  emptyCartTitle: "Sepetiniz boş",
  emptyCartHint:
    'Menüden beğendiğiniz ürünleri ekleyin, "Sipariş Ver" ile tamamlayalım.',
  total: "Toplam",
  unitPrice: "Birim",
  vatIncluded: "KDV dahil",
  goToCart: "Sepete Git",
  placeOrder: "Sipariş Ver",
  ordersDisabled: "Sipariş verme bu pakete dahil değil.",
  removeFromCart: "Çıkar",
  removeFromCartAria: (name) => `${name} sepetten çıkar`,
  directions: "Yol tarifi",
  call: "Ara",
  signIn: "Giriş Yap",
  signInAria: "Hesabınıza giriş yapın",
  myAccount: "Hesabım",
  loyaltyPointsAria: (points) => `Sadakat puanım: ${points}`,
  itemDetails: "Ürün detayı",
  itemFacts: "Ürün bilgileri",
  noDescription: "Açıklama bulunmuyor.",
  halal: "Helal",
  notHalal: "Helal değil",
  alcoholWarning: "Alkol uyarısı",
  containsAlcohol: "Alkol içerir",
  legalWarning: "Yasal uyarı",
  legalNote: "Yasal not",
  allergens: "Alerjenler",
  dietaryTags: "Diyet etiketleri",
  ingredients: "İçindekiler",
  emptyMenuTitle: "Henüz yayınlanmış ürün yok.",
  emptyMenuMessage: "İşletme sahibi menüyü yayınladığında burada görünecek.",
  searchPlaceholder: "Menüde ara...",
  searchLabel: "Menüde ürün ara",
  clearSearch: "Aramayı temizle",
  clearFilters: "Filtreleri temizle",
  noResultsTitle: "Eşleşen ürün bulunamadı.",
  noResultsMessage: "Arama terimini değiştirin veya aktif filtreleri temizleyin.",
  showingResults: (n) => `${n} ürün gösteriliyor`,
};

const EN_COPY: PublicCopy = {
  selectLanguage: "Select language",
  categories: "Categories",
  menuSections: "Menu sections",
  itemCount: (n) => `${n} ${n === 1 ? "item" : "items"}`,
  badgeFeatured: "Signature",
  badgePopular: "Popular",
  badgeNew: "New",
  noTranslation: "Not translated in this language",
  containsPrefix: "Contains:",
  spiceLevel: (n) => `Spice level ${n}`,
  addToCart: "Add to Cart",
  addToCartItem: (name) => `Add to Cart: ${name}`,
  decrease: "Decrease",
  increase: "Increase",
  itemQuantity: (name) => `${name} quantity`,
  myCart: "My Cart",
  myCartWithCount: (n) => `My Cart — ${n} ${n === 1 ? "item" : "items"}`,
  orderSummary: "Order Summary",
  emptyCart: "Your cart is empty.",
  emptyCartTitle: "Your cart is empty",
  emptyCartHint:
    'Add your favourite dishes from the menu, then tap "Place Order".',
  total: "Total",
  unitPrice: "Unit",
  vatIncluded: "VAT included",
  goToCart: "View Cart",
  placeOrder: "Place Order",
  ordersDisabled: "Online ordering is not enabled on this plan.",
  removeFromCart: "Remove",
  removeFromCartAria: (name) => `Remove ${name} from cart`,
  directions: "Directions",
  call: "Call",
  signIn: "Sign In",
  signInAria: "Sign in to your account",
  myAccount: "My Account",
  loyaltyPointsAria: (points) => `My loyalty points: ${points}`,
  itemDetails: "Item details",
  itemFacts: "Item facts",
  noDescription: "No description available.",
  halal: "Halal",
  notHalal: "Not halal",
  alcoholWarning: "Alcohol warning",
  containsAlcohol: "Contains alcohol",
  legalWarning: "Legal notice",
  legalNote: "Legal note",
  allergens: "Allergens",
  dietaryTags: "Dietary tags",
  ingredients: "Ingredients",
  emptyMenuTitle: "No published items yet.",
  emptyMenuMessage: "Items will appear here once the venue publishes its menu.",
  searchPlaceholder: "Search menu...",
  searchLabel: "Search menu items",
  clearSearch: "Clear search",
  clearFilters: "Clear filters",
  noResultsTitle: "No matching items found.",
  noResultsMessage: "Try another search term or clear active filters.",
  showingResults: (n) => `Showing ${n} ${n === 1 ? "item" : "items"}`,
};

export function getPublicCopy(locale?: string | null): PublicCopy {
  return locale === "en" ? EN_COPY : TR_COPY;
}
