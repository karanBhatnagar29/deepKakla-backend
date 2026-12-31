export type CategoryAccent = 'cobalt' | 'burnt' | 'lavender' | 'ink' | 'terracotta'
export type Badge = 'bestseller' | 'new' | 'limited'
export type ColorId = 'cobalt' | 'burnt' | 'lavender' | 'terracotta' | 'ivory' | 'indigo' | 'emerald' | 'gold' | 'neon'
export type MaterialId = 'canvas' | 'paper' | 'clay' | 'textile' | 'ceramic' | 'mixed'
export type SizeSet = 'art' | 'hang' | 'decor' | 'gift'

export interface CMSCategory {
  id: string
  name: string
  blurb: string
  image: string
  accent: CategoryAccent
  active: boolean
}

export interface CMSArtist {
  slug: string
  name: string
  role: string
  city: string
  years: number
  image: string
  cover: string
  bio: string
  philosophy: string
  process: string
  specialties: string[]
  artworksSold: number
  active: boolean
}

export interface CMSProduct {
  id: string
  slug: string
  name: string
  tagline: string
  category: string
  style: string
  material: string
  materialType: MaterialId
  color: ColorId
  price: number
  mrp: number
  rating: number
  reviewCount: number
  images: string[]
  badge?: Badge
  handmade: boolean
  customisable: boolean
  inStock: boolean
  stock: number
  sold: number
  createdAt: string
  artistSlug: string
  description: string
  story: string
  dimensions: string
  weight: string
  sizeSet: SizeSet
  dispatch: string
  active: boolean
}

export interface CMSReview {
  id: string
  productSlug?: string
  name: string
  city: string
  rating: number
  date: string
  title: string
  body: string
  verified: boolean
}

export interface CMSTestimonial {
  id: string
  quote: string
  name: string
  city: string
}

export interface CMSCoupon {
  code: string
  type: 'percent' | 'flat'
  value: number
  label: string
  min: number
  active: boolean
}

export interface CMSFaq {
  id: string
  category: string
  q: string
  a: string
}

export interface CustomCategoryItem {
  id: string
  label: string
  copy: string
  delta: number
  image: string
  active: boolean
}

export interface CustomSizeItem {
  id: string
  label: string
  dims: string
  price: number
  active: boolean
}

export interface CustomMaterialItem {
  id: string
  label: string
  copy: string
  delta: number
  active: boolean
}

export interface CustomPaletteItem {
  id: string
  label: string
  swatches: string[]
  image: string
  active: boolean
}

export interface CustomBudgetItem {
  id: string
  label: string
  active: boolean
}

export interface CustomDeliveryItem {
  id: string
  label: string
  copy: string
  delta: number
  active: boolean
}

export interface SectionVisibility {
  hero: boolean
  marquee: boolean
  trending: boolean
  categories: boolean
  productTabs: boolean
  artistSpotlight: boolean
  customCta: boolean
  story: boolean
  limitedEditions: boolean
  reviews: boolean
  communityGallery: boolean
  newsletter: boolean
}

export interface SiteSettings {
  brandLead: string
  brandAccent: string
  tagline: string
  copyrightText: string
  studioLocation: string
  studioHours: string
  phoneDisplay: string
  whatsappNumber: string
  careEmail: string
  studioEmail: string
  privacyEmail: string
  instagramHandle: string
  instagramUrl: string
  footerDescription: string
  footerMarquee: string[]
  announcements: string[]
  heroEyebrow: string
  heroLine1: string
  heroLine2: string
  heroLine3: string
  heroDescription: string
  heroPrimaryCtaLabel: string
  heroPrimaryCtaHref: string
  heroSecondaryCtaLabel: string
  heroSecondaryCtaHref: string
  heroFeaturedSlug: string
  heroLeftCardSlug: string
  customStudioNote: string
  customStudioTurnaround: string
  navLabels: {
    shop: string
    collections: string
    customStudio: string
    artists: string
    about: string
  }
}

export interface CMSData {
  settings: SiteSettings
  sections: SectionVisibility
  categories: CMSCategory[]
  artists: CMSArtist[]
  products: CMSProduct[]
  reviews: CMSReview[]
  testimonials: CMSTestimonial[]
  coupons: CMSCoupon[]
  faqs: CMSFaq[]
  customStudio: {
    categories: CustomCategoryItem[]
    sizes: CustomSizeItem[]
    materials: CustomMaterialItem[]
    palettes: CustomPaletteItem[]
    budgets: CustomBudgetItem[]
    deliveries: CustomDeliveryItem[]
  }
}

export interface AdminUser {
  id: string
  name: string
  email: string
  role: 'admin'
  passwordHash: string
  createdAt: string
}

export interface ContactInquiry {
  id: string
  name: string
  email: string
  phone?: string
  orderId?: string
  topic: string
  message: string
  status: 'new' | 'read' | 'resolved'
  createdAt: string
}

export interface CommissionRequest {
  id: string
  reference: string
  category: string
  size: string
  material: string
  palette: string
  budget: string
  delivery: string
  giftWrap: boolean
  estimate: number
  requirements: string
  personalisation?: string
  name: string
  email: string
  phone: string
  status: 'new' | 'reviewing' | 'quoted' | 'completed'
  createdAt: string
}

export interface DatabaseSchema {
  version: number
  updatedAt: string
  admins: AdminUser[]
  cms: CMSData
  inquiries: ContactInquiry[]
  commissions: CommissionRequest[]
}
