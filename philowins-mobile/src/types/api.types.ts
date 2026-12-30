export type UserRole = 'customer' | 'seller';
export type CatalogSegment = 'womens' | 'mens' | 'girls' | 'boys' | 'electronics';

export interface AuthUser {
  role: UserRole;
  mobile: string;
  email: string;
  userName?: string;
}

export interface ProductCardItem {
  categoryId: string;
  segment: CatalogSegment;
  categoryName: string;
  productName: string;
  brandName: string;
  price: number;
  finalPrice: number;
  discount: number;
  dealLabel: string;
  gender: string;
  pattern: string;
  style: string;
  imageUrl: string;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetSegment: CatalogSegment;
  accentColor: string;
  backgroundColor: string;
}

export interface PromoStrip {
  id: string;
  title: string;
  highlight: string;
  ctaLabel: string;
  targetSegment: CatalogSegment;
  badgeBg: string;
  stripBg: string;
}

export interface QuickCategory {
  id: CatalogSegment;
  label: string;
  icon: string;
}

export interface BentoSection {
  id: string;
  title: string;
  segment: CatalogSegment;
  items: ProductCardItem[];
}

export interface CarouselSection {
  id: string;
  title: string;
  segment: CatalogSegment;
  items: ProductCardItem[];
}

export interface TrustBadge {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
}

export interface HomeFeedResponse {
  quickCategories: QuickCategory[];
  heroSlides: HeroSlide[];
  promoStrips: PromoStrip[];
  bentoSections: BentoSection[];
  electronicsShowcase: CarouselSection;
  carousels: CarouselSection[];
  browseHistory: ProductCardItem[];
  trustBadges: TrustBadge[];
}

export interface ProductSizeStock {
  size: string;
  available: boolean;
  stock: number;
}

export interface ProductReviewItem {
  id?: number;
  Id?: number;
  ratingValue?: number;
  RatingValue?: number;
  reviewMessage?: string;
  ReviewMessage?: string;
  reviewerEmail?: string;
  ReviewCustomerEmailid?: string;
  createdDate?: string;
  CreatedDate?: string;
}

export interface ProductDetail {
  categoryId: string;
  segment: CatalogSegment;
  categoryName: string;
  productName: string;
  brandName: string;
  color: string;
  price: number;
  finalPrice: number;
  discount: number;
  dealLabel: string;
  description: string;
  isAvailable: string;
  isActive: string;
  ownerEmail: string;
  totalStock: number;
  sizes: ProductSizeStock[];
  specs: Record<string, string | undefined>;
  images: string[];
  ratingSummary: {
    averageRating: number;
    totalReviews: number;
  };
  recentReviews: ProductReviewItem[];
}

export interface DeliveryAddress {
  id: number;
  date: string;
  email: string;
  mobileNo: string;
  name: string;
  houseNo: string;
  street: string;
  village: string;
  city: string;
  district: string;
  state: string;
  country: string;
  phone1: string;
  phone2: string;
  pincode: string;
  isDefault: boolean;
}

export interface CartItem {
  cartId: number;
  categoryId: string;
  productTitle: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  size: string;
  color: string;
  ownerEmail: string;
  imageUrl: string;
}

export interface CartResponse {
  items: CartItem[];
  grandTotal: number;
}

export interface OrderLineItem {
  id: number;
  createdOn: string;
  orderId: string;
  productTitle: string;
  categoryId: string;
  size: string;
  color: string;
  quantity: number;
  amount: number;
  paymentMode: string;
  paymentStatus: string;
  paymentDisplayStatus?: string;
  message: string;
  totalDeliveryCharges: number;
  totalAmount: number;
  packingStatus: string;
  packingDate: string | null;
  orderVerification: string | null;
  orderSendDate: string | null;
  deliveryAddress: {
    name: string;
    houseNo: string;
    city: string;
    district: string;
    state: string;
    country: string;
    pincode: string;
  };
  imageUrl: string | null;
}

export interface SellerDashboardResponse {
  date: string;
  kpis: {
    totalSales: number;
    totalOrders: number;
    dailySales: number;
    dailyOrders: number;
    pendingOrders: number;
    notPackedOrders: number;
    todayProductsSold: number;
  };
  activeProducts: {
    womens: number;
    mens: number;
    femaleKids: number;
    maleKids: number;
    electronics: number;
    total: number;
  };
  orderStatusChart: Array<{ status: string; count: number }>;
}

export interface SellerProductSummary {
  categoryId: string;
  productName: string;
  brandName: string;
  categoryName: string;
  price: number;
  discount: number;
  finalPrice: number;
  totalStock: number;
  dateAdded: string;
  imageUrl: string;
}
