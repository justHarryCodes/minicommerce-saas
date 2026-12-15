// ═══════════════════════════════════════════
// Global TypeScript Types
// Storefront components receive raw DB rows (snake_case).
// Dashboard components receive toCamel'd rows (camelCase).
// Both sets of field names are typed as optional to allow both usage patterns.
// ═══════════════════════════════════════════

export interface Store {
  id: string
  // camelCase (from toCamel / dashboard)
  ownerId?: string
  userId?: string
  name: string
  slug: string
  description?: string
  logoUrl?: string
  logo_url?: string   // raw DB (storefront)
  phone?: string
  whatsapp?: string
  primaryCategory?: string
  primary_category?: string
  // Theme — camelCase
  themeMode?: 'light' | 'dark' | 'both'
  accentColor?: string
  storefrontThemeMode?: 'light' | 'dark' | 'both'
  storefrontAccentColor?: string
  // Theme — snake_case (raw DB / storefront)
  theme_mode?: 'light' | 'dark' | 'both'
  accent_color?: string
  storefront_theme_mode?: 'light' | 'dark' | 'both'
  storefront_accent_color?: string
  // Theme presets — font + card style (flat columns, same pattern as accent color)
  storefrontFont?: string
  storefront_font?: string
  storefrontCardStyle?: 'rounded' | 'sharp'
  storefront_card_style?: 'rounded' | 'sharp'
  // Full storefront theme (src/lib/themes) + merchant overrides
  storefrontThemeId?: string | null
  storefront_theme_id?: string | null
  storefrontCustomization?: unknown
  storefront_customization?: unknown
  // AI shopping assistant opt-in
  aiAssistantEnabled?: boolean
  ai_assistant_enabled?: boolean
  // Payment — camelCase
  paymentPreference?: 'paystack' | 'bank_transfer' | 'both'
  paymentMethods?: ('paystack' | 'transfer')[]
  bankName?: string
  accountNumber?: string
  accountName?: string
  bankAccountNumber?: string
  bankAccountName?: string
  paystackPublicKey?: string
  // Payment — snake_case (raw DB / storefront)
  payment_preference?: 'paystack' | 'bank_transfer' | 'both'
  bank_name?: string
  bank_account_number?: string
  bank_account_name?: string
  paystack_public_key?: string
  /** Checkout switches (Settings → Payments) */
  duka_pay_enabled?: boolean
  dukaPayEnabled?: boolean
  bank_transfer_enabled?: boolean
  bankTransferEnabled?: boolean
  isActive?: boolean
  is_active?: boolean
  // Subscription / billing
  status?: string
  subscriptionStatus?: string
  subscription_status?: string
  setupFeePaidAt?: string | null
  setup_fee_paid_at?: string | null
  subscriptionExpiresAt?: string | null
  subscription_expires_at?: string | null
  createdAt?: string
  created_at?: string
  updatedAt?: string
  updated_at?: string
  // Storefront customisation
  banner_images?: string[]
  bannerImages?: string[]
  featured_product_ids?: string[]
  featuredProductIds?: string[]
  // Delivery estimate shown to shoppers, e.g. "1–3 business days"
  delivery_time_frame?: string | null
  deliveryTimeFrame?: string | null
  // Checkout: delivery zones / pickup, pay on delivery, customer messages
  delivery_zones?: unknown
  deliveryZones?: unknown
  free_delivery_threshold?: number | null
  freeDeliveryThreshold?: number | null
  pickup_enabled?: boolean
  pickupEnabled?: boolean
  pickup_address?: string | null
  pickupAddress?: string | null
  pod_enabled?: boolean
  podEnabled?: boolean
  pod_deposit_percent?: number
  podDepositPercent?: number
  customer_notifications_enabled?: boolean
  customerNotificationsEnabled?: boolean
  low_stock_threshold?: number
  lowStockThreshold?: number
  custom_domain?: string | null
  customDomain?: string | null
  // Opening hours & food operations
  opening_hours?: unknown
  openingHours?: unknown
  allow_preorders?: boolean
  allowPreorders?: boolean
  minimum_order?: number | null
  minimumOrder?: number | null
  prep_time_minutes?: number | null
  prepTimeMinutes?: number | null
  // Return policy
  return_policy?: string
  returnPolicy?: string
  // Referral
  referral_code?: string
  referralCode?: string
  referral_credits?: number
  referralCredits?: number
}

export interface Category {
  id: string
  storeId?: string
  store_id?: string
  parentId?: string | null
  parent_id?: string | null
  name: string
  slug: string
  sortOrder?: number
  sort_order?: number
  subcategories?: Category[]
  createdAt?: string
  created_at?: string
}

export interface Product {
  id: string
  storeId?: string
  store_id?: string
  categoryId?: string
  category_id?: string
  subcategoryId?: string
  subcategory_id?: string
  name: string
  slug: string
  description?: string
  shortDescription?: string
  short_description?: string
  price: number
  comparePrice?: number
  compare_price?: number
  stockQuantity?: number
  stock_quantity?: number
  imageUrl?: string
  image_url?: string
  images?: string[]
  isActive?: boolean
  is_active?: boolean
  isFeatured?: boolean
  is_featured?: boolean
  sortOrder?: number
  sort_order?: number
  hasSizes?: boolean
  has_sizes?: boolean
  sizes?: ProductSize[]
  option_names?: string[]
  optionNames?: string[]
  low_stock_threshold?: number | null
  lowStockThreshold?: number | null
  // Services (bookable by time slot)
  is_bookable?: boolean
  isBookable?: boolean
  duration_minutes?: number | null
  durationMinutes?: number | null
  // Food: unavailable through this Lagos date (YYYY-MM-DD)
  sold_out_until?: string | null
  /** Computed on the server for listing pages */
  sold_out_today?: boolean
  soldOutUntil?: string | null
  // Clothing: size chart
  size_guide?: unknown
  sizeGuide?: unknown
  // Joined fields
  category_name?: string
  category_slug?: string
  createdAt?: string
  created_at?: string
  updatedAt?: string
  updated_at?: string
}

// A single size/variant of a product (e.g. "M", "42", "One Size") with its
// own stock count. See migrations/product_sizes.sql for the design notes.
export interface ProductSize {
  id?: string
  productId?: string
  product_id?: string
  label: string
  stockQuantity?: number
  stock_quantity?: number
  sortOrder?: number
  sort_order?: number
  /** Variant option values, e.g. { Size: "M", Colour: "Red" } (empty for legacy size-only rows) */
  options?: Record<string, string>
  /** Price override; null/undefined → product price */
  price?: number | null
  imageUrl?: string | null
  image_url?: string | null
  sku?: string | null
}

export interface ReelProduct {
  product_id: string
  name: string
  price: number
  image_url: string | null
  slug: string | null
  stock_quantity: number
  has_sizes?: boolean
}

export interface Reel {
  id: string
  store_id: string
  title: string | null
  description: string | null
  cloudinary_public_id: string
  video_url: string
  thumbnail_url: string | null
  duration_seconds: number | null
  view_count: number
  share_count: number
  is_active: boolean
  is_featured: boolean
  created_at: string
  updated_at: string
  // Joined
  products?: ReelProduct[]
  store_name?: string
  store_slug?: string
  store_logo?: string | null
}

export interface OrderItem {
  id: string
  orderId?: string
  order_id?: string
  productId?: string
  product_id?: string
  productName?: string
  product_name?: string
  productImage?: string
  product_image?: string
  size?: string | null
  price: number
  quantity: number
  subtotal: number
}

export interface Order {
  id: string
  storeId?: string
  store_id?: string
  orderNumber?: string
  order_number?: string
  customerName?: string
  customer_name?: string
  customerEmail?: string
  customer_email?: string
  customerPhone?: string
  customer_phone?: string
  deliveryAddress?: string
  delivery_address?: string
  deliveryCity?: string
  delivery_city?: string
  deliveryState?: string
  delivery_state?: string
  deliveryNote?: string
  delivery_note?: string
  subtotal?: number
  deliveryFee?: number
  delivery_fee?: number
  totalAmount?: number
  total_amount?: number
  total?: number
  paymentMethod?: string
  payment_method?: string
  paymentStatus?: string
  payment_status?: string
  paymentReference?: string
  payment_reference?: string
  orderStatus?: string
  order_status?: string
  delivery_method?: string
  delivery_zone?: string | null
  deposit_amount?: number
  access_token?: string | null
  scheduled_for?: string | null
  coupon_code?: string | null
  discount_amount?: number
  notes?: string
  items?: OrderItem[]
  createdAt?: string
  created_at?: string
  updatedAt?: string
  updated_at?: string
}

// Cart (client-side only)
export interface CartItem {
  product_id: string
  name: string
  price: number
  image_url?: string
  stock_quantity: number
  quantity: number
  /** Selected size label, e.g. "M" or "42" — undefined/null for products without sizes. */
  size?: string | null
  /** Bookable services: the reserved slot (quantity is always 1) */
  booking?: { startsAt: string; staffId?: string | null; staffName?: string | null } | null
}

// API responses
export interface ApiResponse<T> {
  data?: T
  error?: string
  message?: string
}

export const PRIMARY_CATEGORIES = [
  'Fashion and Clothing',
  'Shoes and Sneakers',
  'Bags and Accessories',
  'Beauty and Makeup',
  'Hair and Wigs',
  'Food and Catering',
  'Electronics and Gadgets',
  'Phones and Accessories',
  'Laptops and Computing',
  'Furniture and Home',
  'Artwork and Paintings',
  'Jewelry and Watches',
  'Books and Stationery',
  'Other',
] as const

export type PrimaryCategory = typeof PRIMARY_CATEGORIES[number]

export interface SessionUser {
  firebaseUid: string
  email: string
  displayName?: string
}

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
export type PaymentStatus = 'pending' | 'pending_confirmation' | 'deposit_paid' | 'paid' | 'failed' | 'refunded' | 'rejected'

