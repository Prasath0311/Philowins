# React Native Architecture & UI Alignment (`philowins-mobile`)

## 1. Stack & Structure
- **Framework:** React Native with **Expo** & **TypeScript** (strict mode)
- **Navigation:** React Navigation v7 (`NativeStackNavigator` + `BottomTabNavigator`)
- **Networking & Storage:** `axios` (JWT request interceptor + 401 handler) + `expo-secure-store` (token & user role persistence)
- **Strict Separation:** Communicates exclusively with `philowins-backend` REST APIs via `EXPO_PUBLIC_API_URL`. Never connects directly to SQL Server.

```text
philowins-mobile/
├── App.tsx
├── app.json
├── package.json
├── tsconfig.json
└── src/
    ├── api/                  # Axios client + typed endpoints (auth, products, cart, orders, customer, seller)
    ├── context/              # AuthContext (SecureStore + role switch) & CartContext (live cart count)
    ├── theme/                # Brand palette (#131921/#232F3E slate, #FEBD69/#FFA41C amber, Philowins gold)
    ├── components/
    │   ├── common/           # MobileHeader, SearchBar, DeliveryLocationBar, TrustAssurancesGrid, EmptyState
    │   ├── home/             # HeroBannerCarousel, PromoBannerStrip, GoldenBento2x2Card, ProductCarouselSection, ElectronicsShowcaseSection
    │   ├── product/          # ProductCard, SizeSelector, ImageGalleryPager, RatingBadge
    │   └── seller/           # KpiCard, StatusChartCard, SellerOrderCard
    ├── navigation/           # RootNavigator, BuyerTabs, SellerTabs, AuthStack
    ├── screens/              # Auth, Buyer (Home..Orders), Seller (Dashboard..Orders)
    ├── types/                # Shared TypeScript API models
    └── utils/                # Currency formatter (INR), validation rules matching SQL field caps
```

## 2. Homepage UI Alignment Corrections (Demo Screenshots -> Native Mobile)

1. **Multi-Tier Amazon-Inspired Header:** Separates the top logo/cart/account strip (`#131921`), full-width rounded search bar with `#FEBD69` search CTA, full-width tappable **Delivery Location Bar** (`#232F3E` opening saved addresses), and crisp horizontal category tile strip (`Women`, `Men`, `Girls`, `Boys`, `Electronics`) so text and icons never collide.
2. **Hero Carousel & Promo Strips:** Fixed `16:9` hero slider with pagination dots followed by structured 55/45 split promo banners so CTA buttons never overlap garment artwork.
3. **Full-Width Golden 2x2 Category Bento Cards (`Kids`, `Women`, `Boys`, `Men`):** Fixes the single left-column stacking issue from the wide screenshot by rendering full-width Philowins gold cards on phones with uniform `2x2` inner white tiles (`10px` gap, red deal pill, centered `contain` image, crisp 1-line title), and a balanced 2-column grid on tablets.
4. **Electronics Showcase:** Replaces the uneven 5-card grid (which left an orphan blank slot) with a balanced 2x2 (4-card) grid + `"See all Electronics ->"` CTA link (and horizontal carousel view on detail).
5. **Aligned Horizontal Product Carousels:** Fixed `160px` snap-aligned cards inside gold-gradient containers with fixed `144x144` image boxes, 2-line clamped titles (`minHeight: 34`), and bottom-aligned price/MRP rows so sibling cards never misalign or clip mid-text.
6. **"Based on your browsing activity":** Horizontal scrollable card strip (`144px` cards) so 1, 2, 3, or more viewed items align cleanly without awkward empty grid cells (hidden automatically for guests or when empty).
7. **Trust Assurances & Native Bottom Tabs:** Symmetrical `2x2` Trust Assurance grid (`Secure Payment`, `Fast Delivery`, `24/7 Support`, `Easy Returns`) and native **5-Tab Bottom Navigation Bar** replacing the dense desktop multi-column web footer (Account/Policy links housed cleanly inside the Account screen).

## 3. Portal Scope Assessment
- **Buyer Portal:** Fully implemented across supported SQL operations (Home, Category Browse, Deep Search, Product Detail + Gallery + Size Stock, Reviews Display, Browse History, Cart, Address Book List/Add, Checkout & Payment Confirmation, Order History & Detail). Unsupported features (`Wishlist`, cart decrement/edit, address edit/delete, review submit on string `WPID*` IDs) display clear status notes pending DB SP approval.
- **Seller Portal:** Implemented across supported SQL operations (Seller Auth/OTP, Dashboard KPIs + Status Chart, Paged Products, Create Product + 1..5 Image Uploads, Paged Paid/Pending/Unpacked Orders). Product edit/deactivate & order packing mutation actions indicate DB SP approval requirement cleanly.
- **Super Admin Portal:** **Excluded** because zero admin tables, admin accounts, roles, or approval procedures exist in any of the 4 databases.
