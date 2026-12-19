import type { DesignDocument, PageSpec } from '@cal/design-core';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  tagline?: string;
  image_url: string | null;
  is_featured?: boolean;
  sort_order?: number;
  seo_title?: string;
  seo_description?: string;
}

export interface NavLink {
  label: string;
  href: string;
  enabled?: boolean;
  children?: NavLink[];
}

export interface FooterColumn {
  title: string;
  links: NavLink[];
}

export interface SiteSettings {
  brand_name: string;
  tagline: string;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string;
  accent_color: string;
  background_color: string;
  support_email: string;
  support_phone: string;
  whatsapp_number: string;
  business_address: string;
  social_links: Record<string, string>;
  announcement: string;
  footer_text: string;
  seo_title: string;
  seo_description: string;
  price_note: string;
  rights_declaration: string;
  /** Customer message channels switched on (whatsapp, email). */
  notification_channels?: string[];
  /** True when WhatsApp is the only channel: order updates on WhatsApp are part of ordering. */
  whatsapp_updates_required?: boolean;
  /** Customer sign-in methods switched on. */
  login_methods?: ('google' | 'phone')[];
  /** Public OAuth client ID; empty when Google sign-in is off. */
  google_client_id?: string;
  photo_retention_note: string;
  announcements: Banner[];
  listing_banners?: Banner[];
  categories: Category[];
  og_image_url?: string | null;
  calendar_year?: number;
  navigation?: NavLink[];
  header_cta_label?: string;
  header_cta_href?: string;
  footer_columns?: FooterColumn[];
  gstin?: string;
  city?: string;
  region?: string;
  postal_code?: string;
  service_area?: string;
  google_business_url?: string;
  google_site_verification?: string;
}

export interface ProductSummary {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  product_type: string;
  category: string;
  category_name: string;
  image: { url: string; alt: string } | null;
  price_from: string | null;
  compare_at_price: string | null;
  availability: string;
  is_featured: boolean;
  is_bestseller: boolean;
  is_gift_pick: boolean;
  production_days_min: number;
  production_days_max: number;
  /** Template shown as the live design preview (real template artwork) */
  preview_template: { slug: string; name: string; format_code: string; preview_image_url: string | null } | null;
  collections: { slug: string; name: string }[];
}

export interface Variant {
  id: number;
  name: string;
  sku: string;
  format_code: string;
  price: string;
  compare_at_price: string | null;
  paper_type: string;
  is_default: boolean;
  page: PageSpec;
  orientation?: 'portrait' | 'landscape';
  format?: { code: string; name: string; orientation: 'portrait' | 'landscape'; description: string; width_mm: string; height_mm: string; preview_image_url: string | null } | null;
}

/** A published product format (GET /catalog/formats/). */
export interface ProductFormat {
  id: number;
  code: string;
  name: string;
  slug: string;
  orientation: 'portrait' | 'landscape';
  width_mm: string;
  height_mm: string;
  dpi: number;
  bleed_mm: string;
  safe_margin_mm: string;
  binding_clearance_mm: string;
  binding_position: 'top' | 'left' | 'none';
  default_page_count: number;
  supported_years: number[];
  description: string;
  preview_image_url: string | null;
  mockup_config: Record<string, unknown>;
  page: PageSpec;
  pixels: { trim: [number, number]; bleed: [number, number] };
  production_specs: Record<string, unknown> | null;
  sort_order: number;
}

export interface AddOn {
  id: number;
  code: string;
  name: string;
  description: string;
  price: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  highlights: string[];
  paper_type: string;
  binding_type: string;
  page_count: number;
  images: ProductImage[];
  variants: Variant[];
  addons: AddOn[];
  rating: { average: number | null; count: number };
  seo_title: string;
  seo_description: string;
  overview: string;
  features: { title: string; body?: string }[];
  customization_options: string[];
  specifications: { label: string; value: string }[];
  size_material: string;
  delivery_info: string;
  faqs: { question: string; answer: string }[];
}

export type ImageKind = 'product' | 'mockup' | 'detail' | 'design' | 'lifestyle' | 'packaging' | 'month' | 'typography' | 'photo';

export interface ProductImage {
  id: number;
  url: string;
  alt_text: string;
  kind?: ImageKind;
}

export interface TemplateSummary {
  id: number;
  name: string;
  slug: string;
  description: string;
  format_code: string;
  category: { id: number; name: string; slug: string };
  preview_image_url: string | null;
  current_version_id: number | null;
  is_featured: boolean;
  palette: string[];
  fonts: string[];
  design_style?: string;
  orientation?: 'portrait' | 'landscape';
}

export interface TemplateDetail extends TemplateSummary {
  document: DesignDocument;
  version: number;
}

export interface TemplatePage extends TemplateDetail {
  design_style_label: string;
  overview: string;
  features: string[];
  images: ProductImage[];
  seo_title: string;
  seo_description: string;
  products: {
    slug: string;
    name: string;
    tagline: string;
    variant_id: number;
    variant_name: string;
    price: string;
    compare_at_price: string | null;
    availability: string;
    width_mm?: number;
    height_mm?: number;
    page_count?: number;
    paper_type?: string;
    binding_type?: string;
    production_days_min?: number;
    production_days_max?: number;
  }[];
  related: TemplateSummary[];
}

export interface AssetInfo {
  id: string;
  width: number;
  height: number;
  editorWidth: number;
  editorHeight: number;
  editorUrl: string;
  thumbUrl: string;
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DesignSummary {
  id: string;
  title: string;
  status: string;
  revision: number;
  kind: 'customer' | 'studio';
  category: string;
  product_name: string;
  product_slug: string;
  variant_name: string;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DesignDetail extends DesignSummary {
  document: DesignDocument;
  product: { id: number; slug: string; name: string; type: string } | null;
  variant: { id: number; name: string; formatCode: string; price: string; page: PageSpec } | null;
  assets: Record<string, AssetInfo>;
  is_template_draft: boolean;
}

export interface Quote {
  subtotal: string;
  addons_total: string;
  item_count: number;
  automatic_discount: string;
  automatic_discount_name: string;
  coupon_code: string | null;
  coupon_discount: string;
  coupon_error: string | null;
  discount_total: string;
  shipping: string;
  shipping_configured: boolean;
  shipping_name: string;
  shipping_days: [number, number];
  total: string;
}

export interface CartItem {
  id: number;
  quantity: number;
  design: { id: string; title: string; thumbnail_url: string | null };
  product: { id: number; name: string; slug: string };
  variant: { id: number; name: string; compare_at_price?: string | null };
  addons: AddOn[];
  available_addons: AddOn[];
  unit_price: string;
  addons_unit: string;
  line_total: string;
}

export interface Cart {
  items: CartItem[];
  coupon: string | null;
  quote: Quote;
}

export interface Me {
  public_id: string;
  /** Null for customers who signed in with Google. */
  phone: string | null;
  email: string;
  full_name: string;
  is_staff: boolean;
  staff_role: string;
  permissions: string[];
  whatsapp_opt_in: boolean;
  /** True once the customer has said yes or no to WhatsApp updates. */
  whatsapp_opt_in_decided?: boolean;
  marketing_opt_in: boolean;
}

export interface Address {
  id: number;
  full_name: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export interface CheckoutPayment {
  provider: 'razorpay' | 'mock';
  key_id: string;
  provider_order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_number: string;
  prefill: { name: string; email: string; contact: string };
  test_mode: boolean;
}

export interface OrderSummary {
  number: string;
  status: string;
  status_label: string;
  payment_status: string;
  payment_status_label: string;
  total: string;
  placed_at: string;
  item_count: number;
}

export interface OrderDetail extends OrderSummary {
  tracking_token: string;
  customer_name: string;
  email: string;
  phone: string;
  subtotal: string;
  addons_total: string;
  discount_total: string;
  shipping_total: string;
  coupon_code: string;
  items: {
    id: number;
    product_name: string;
    variant_name: string;
    quantity: number;
    unit_price: string;
    addons: { name: string; price: string }[];
    line_total: string;
    design_title: string;
    design_id: string | null;
    thumbnail_url: string | null;
  }[];
  address: Omit<Address, 'id' | 'is_default'>;
  history: { to_status: string; label: string; created_at: string }[];
  payment: { status: string; payment_id: string | null; method: string; captured_at: string | null; error: string } | null;
  shipments: { courier: string; tracking_number: string; tracking_url: string; status: string; dispatched_at: string | null; delivered_at: string | null }[];
  expected_dispatch_date: string | null;
  paid_at: string | null;
  can_pay: boolean;
  can_request_cancellation: boolean;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  image_url: string | null;
  href: string;
  placement: string;
}

export interface HomeData {
  banners?: Banner[];
  sections: {
    key: string;
    section_type: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    image_url: string | null;
    mobile_image_url?: string | null;
    image_alt: string;
    cta_label: string;
    cta_href: string;
    secondary_cta_label: string;
    secondary_cta_href: string;
    data: Record<string, unknown>;
  }[];
  featured_products: ProductSummary[];
  bestsellers: ProductSummary[];
  gift_picks: ProductSummary[];
  featured_templates: TemplateSummary[];
  testimonials: { id: number; name: string; location: string; quote: string; rating: number }[];
  faqs: { id: number; question: string; answer: string; category: string }[];
}
