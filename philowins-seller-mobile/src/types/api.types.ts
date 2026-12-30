export type UserRole = 'customer' | 'seller';
export type CatalogSegment = 'womens' | 'mens' | 'girls' | 'boys' | 'electronics';
export type SellerSegmentFilter = 'all' | CatalogSegment;
export type SellerApprovalStatus =
  | 'NOT_SUBMITTED'
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Suspended'
  | string;

export interface AuthUser {
  role: UserRole;
  mobile: string;
  email: string;
  userName?: string;
  approvalStatus?: SellerApprovalStatus;
  hasBusinessDetails?: boolean;
  businessTableSupported?: boolean;
  hasProfilePhoto?: boolean;
  profilePhotoUrl?: string | null;
  profilePhotoUpdatedAt?: string | null;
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
  productGrouping?: string;
  totalQuantity?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  ownerEmail?: string;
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

export interface BusinessRegistrationRecord {
  businessRegistrationId: number;
  businessName: string;
  businessRegistrationAddress: string;
  officeAddress: string;
  businessType: string;
  businessRegistrationNumber: string;
  gstin: string | null;
  businessPAN: string;
  yearOfEstablishment: string;
  businessCategory: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  createdDate: string | null;
  sellerEmail: string;
  approvalStatus: SellerApprovalStatus;
  rejectionReason: string | null;
  reviewedDate: string | null;
}

export interface BusinessRegistrationFieldOptions {
  businessTypes: Array<{ label: string; count?: number }>;
  businessCategories: Array<{ label: string; count?: number }>;
  bankNames: Array<{ label: string; count?: number }>;
  yearsOfEstablishment: Array<{ label: string; count?: number }>;
}

export interface SellerBusinessRegistrationState {
  seller: {
    id?: number | null;
    userName: string;
    email: string;
    mobile: string;
    registrationDate?: string;
    activeStatus: string;
    hasProfilePhoto?: boolean;
    profilePhotoUrl?: string | null;
    profilePhotoUpdatedAt?: string | null;
  };
  photoTableSupported?: boolean;
  hasProfilePhoto?: boolean;
  profilePhotoUrl?: string | null;
  profilePhotoUpdatedAt?: string | null;
  tableSupported: boolean;
  hasApprovalColumns: boolean;
  approvalStatus: SellerApprovalStatus;
  rejectionReason: string | null;
  reviewedDate: string | null;
  businessRegistration: BusinessRegistrationRecord | null;
}

export interface BusinessRegistrationSubmitPayload {
  businessName: string;
  businessRegistrationAddress: string;
  officeAddress: string;
  businessType: string;
  businessRegistrationNumber: string;
  gstin?: string | null;
  businessPAN: string;
  yearOfEstablishment: string;
  businessCategory: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
}

export interface SellerProfileResponse {
  id: number;
  userName: string;
  email: string;
  mobile: string;
  registrationDate: string;
  activeStatus: string;
  extendedProfileSupported: boolean;
  approvalStatus?: SellerApprovalStatus;
  rejectionReason?: string | null;
  reviewedDate?: string | null;
  businessRegistration?: BusinessRegistrationRecord | null;
  photoTableSupported?: boolean;
  hasProfilePhoto?: boolean;
  profilePhotoUrl?: string | null;
  profilePhotoUpdatedAt?: string | null;
  profilePhotoFileName?: string | null;
  profilePhotoContentType?: string | null;
  missingTablesNote: string;
}

export interface SellerProfilePhotoResponse {
  sellerId: number;
  photoTableSupported: boolean;
  hasProfilePhoto: boolean;
  profilePhotoUrl: string | null;
  profilePhotoUpdatedAt: string | null;
  profilePhotoFileName?: string | null;
  profilePhotoContentType?: string | null;
  removed?: boolean;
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
    refunds?: number;
    returns?: number;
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

export interface SellerSizeStockMap {
  XS: number;
  S: number;
  M: number;
  L: number;
  XL: number;
  XXL: number;
  XXXL: number;
  XXXXL: number;
}

export interface SellerSizeFlagMap {
  XS: string;
  S: string;
  M: string;
  L: string;
  XL: string;
  XXL: string;
  XXXL: string;
  XXXXL: string;
}

export type ProductApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Suspended' | string;

export interface SellerProductApprovalSummary {
  pending: number;
  approved: number;
  rejected: number;
  suspended: number;
}

export interface SellerProductSummary {
  segment?: CatalogSegment;
  categoryId: string;
  productId?: string;
  productName: string;
  brandName: string;
  categoryName: string;
  categoryType?: string;
  material?: string;
  color?: string;
  size?: string;
  pattern?: string;
  style?: string;
  price: number;
  mrpPrice?: number;
  discount: number;
  finalPrice: number;
  isAvailable?: string;
  dateAdded: string;
  createdDate?: string;
  description?: string;
  isActive?: string;
  approvalStatus?: ProductApprovalStatus;
  submissionType?: string;
  rejectionReason?: string | null;
  submittedDate?: string | null;
  reviewedBy?: string | null;
  reviewedDate?: string | null;
  approvalTableSupported?: boolean;
  gender?: string;
  fitType?: string;
  pantLength?: string;
  sleeveType?: string;
  neckStyle?: string;
  closureType?: string;
  ownerEmail?: string;
  manufacturer?: string;
  packer?: string;
  itemWeight?: string;
  includedComponents?: string;
  genericName?: string;
  rank?: string;
  sizeFlags?: SellerSizeFlagMap | null;
  stockBySize?: SellerSizeStockMap | null;
  rawStockBySize?: Record<keyof SellerSizeStockMap, string> | null;
  totalStock: number;
  modelNumber?: string;
  modelName?: string;
  boxContents?: string;
  ageRange?: string;
  country?: string;
  numberOfItems?: string;
  globalTradeIdentificationNumber?: string;
  importerContactInformation?: string;
  manufacturerContactInformation?: string;
  packerContactInformation?: string;
  itemTypeName?: string;
  warranty?: string;
  warrantyDescription?: string;
  headphonesEarPlacement?: string;
  headphoneFormFactor?: string;
  earpieceShape?: string;
  controlType?: string;
  controlMethod?: string;
  batteryCharge?: string;
  batteryAverage?: string;
  impedanceUnitOfMeasure?: string;
  noiseControl?: string;
  frequencyRange?: string;
  audioDriverType?: string;
  audioDriverSize?: string;
  headphoneJack?: string;
  networkConnectivityTechnology?: string;
  wirelessTechnologyType?: string;
  bluetoothRange?: string;
  bluetoothVersion?: string;
  normalizeProductName?: string;
  productList?: string;
  productType?: string;
  soundMode?: string;
  outputPower?: string;
  loudSpeakerFrequencyRange?: string;
  imageUrl: string;
  imageSlots?: Array<{ slot: number; imageUrl: string }>;
}
