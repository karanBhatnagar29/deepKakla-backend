import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { randomUUID } from 'node:crypto'

import { DEFAULT_CMS_DATA } from '../seed/default-cms'
import { StorageService } from '../storage/storage.service'
import type { CreateCommissionDto, CreateContactDto } from './cms.dto'
import type {
  CMSArtist,
  CMSCategory,
  CMSCoupon,
  CMSData,
  CMSFaq,
  CMSProduct,
  CMSReview,
  CMSTestimonial,
  CommissionRequest,
  ContactInquiry,
  SectionVisibility,
  SiteSettings,
} from './cms.types'

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const target = index + dir
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item)
  return next
}

function upsertByKey<T>(list: T[], item: T, getKey: (x: T) => string): T[] {
  const key = getKey(item)
  const idx = list.findIndex((x) => getKey(x) === key)
  if (idx === -1) return [item, ...list]
  const next = [...list]
  next[idx] = item
  return next
}

@Injectable()
export class CmsService {
  constructor(private readonly storage: StorageService) {}

  getPublicCms(): CMSData {
    const { cms } = this.storage.read()
    const activeCatIds = new Set(cms.categories.filter((c) => c.active).map((c) => c.id))
    return {
      settings: cms.settings,
      sections: cms.sections,
      categories: cms.categories.filter((c) => c.active),
      artists: cms.artists.filter((a) => a.active),
      products: cms.products.filter((p) => p.active && activeCatIds.has(p.category)),
      reviews: cms.reviews,
      testimonials: cms.testimonials,
      coupons: cms.coupons.filter((c) => c.active),
      faqs: cms.faqs,
      customStudio: {
        categories: cms.customStudio.categories.filter((x) => x.active),
        sizes: cms.customStudio.sizes.filter((x) => x.active),
        materials: cms.customStudio.materials.filter((x) => x.active),
        palettes: cms.customStudio.palettes.filter((x) => x.active),
        budgets: cms.customStudio.budgets.filter((x) => x.active),
        deliveries: cms.customStudio.deliveries.filter((x) => x.active),
      },
    }
  }

  getAdminCms(): CMSData {
    return this.storage.read().cms
  }

  getStats() {
    const db = this.storage.read()
    const { cms } = db
    return {
      productsTotal: cms.products.length,
      productsActive: cms.products.filter((p) => p.active).length,
      categoriesTotal: cms.categories.length,
      categoriesActive: cms.categories.filter((c) => c.active).length,
      artistsTotal: cms.artists.length,
      artistsActive: cms.artists.filter((a) => a.active).length,
      couponsActive: cms.coupons.filter((c) => c.active).length,
      reviewsTotal: cms.reviews.length,
      faqsTotal: cms.faqs.length,
      inquiriesNew: db.inquiries.filter((i) => i.status === 'new').length,
      commissionsNew: db.commissions.filter((c) => c.status === 'new').length,
      updatedAt: db.updatedAt,
    }
  }

  listPublicProducts(query: { category?: string; artist?: string; q?: string; sort?: string }) {
    let list = this.getPublicCms().products
    if (query.category) list = list.filter((p) => p.category === query.category)
    if (query.artist) list = list.filter((p) => p.artistSlug === query.artist)
    if (query.q?.trim()) {
      const terms = query.q.trim().toLowerCase().split(/\s+/)
      list = list.filter((p) => {
        const hay = `${p.name} ${p.style} ${p.material} ${p.tagline} ${p.color} ${p.description}`.toLowerCase()
        return terms.every((t) => hay.includes(t))
      })
    }
    const sorted = [...list]
    switch (query.sort) {
      case 'price-asc':
        sorted.sort((a, b) => a.price - b.price)
        break
      case 'price-desc':
        sorted.sort((a, b) => b.price - a.price)
        break
      case 'rating':
        sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)
        break
      case 'newest':
        sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        break
      default:
        sorted.sort((a, b) => b.sold - a.sold)
    }
    return sorted
  }

  getPublicProduct(slugOrId: string) {
    const product = this.getPublicCms().products.find((p) => p.slug === slugOrId || p.id === slugOrId)
    if (!product) throw new NotFoundException(`Artwork "${slugOrId}" not found.`)
    return product
  }

  validateCoupon(code: string, subtotal: number) {
    const normalized = code.trim().toUpperCase()
    const coupon = this.storage.read().cms.coupons.find((c) => c.active && c.code.toUpperCase() === normalized)
    if (!coupon) {
      return { valid: false, error: `“${normalized}” isn’t a valid code.` }
    }
    if (subtotal < coupon.min) {
      return {
        valid: false,
        coupon,
        error: `Add ₹${(coupon.min - subtotal).toLocaleString('en-IN')} more to use ${coupon.code}.`,
      }
    }
    const discount =
      coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : Math.min(coupon.value, subtotal)
    return { valid: true, coupon, discount }
  }

  // --- Settings & Sections ---
  updateSettings(patch: Partial<SiteSettings>) {
    const db = this.storage.update((state) => {
      state.cms.settings = {
        ...state.cms.settings,
        ...patch,
        navLabels: {
          ...state.cms.settings.navLabels,
          ...(patch.navLabels ?? {}),
        },
      }
    })
    return db.cms.settings
  }

  updateSections(patch: Partial<SectionVisibility>) {
    const db = this.storage.update((state) => {
      state.cms.sections = { ...state.cms.sections, ...patch }
    })
    return db.cms.sections
  }

  updateAnnouncements(announcements: string[]) {
    const db = this.storage.update((state) => {
      state.cms.settings.announcements = announcements.map((a) => a.trim()).filter(Boolean)
    })
    return db.cms.settings.announcements
  }

  // --- Products CRUD ---
  createProduct(input: Partial<CMSProduct>): CMSProduct {
    if (!input.name?.trim()) throw new BadRequestException('Product name is required.')
    const product: CMSProduct = {
      id: input.id?.trim() || `dk-${Date.now()}`,
      slug: slugify(input.slug || input.name) || `artwork-${Date.now()}`,
      name: input.name.trim(),
      tagline: input.tagline ?? 'Handmade painting on paper',
      category: input.category ?? 'paintings',
      style: input.style ?? 'Contemporary',
      material: input.material ?? 'Watercolour & gouache on handmade paper',
      materialType: input.materialType ?? 'paper',
      color: input.color ?? 'cobalt',
      price: Number(input.price) || 0,
      mrp: Number(input.mrp) || 0,
      rating: Number(input.rating) || 5,
      reviewCount: Number(input.reviewCount) || 0,
      images: Array.isArray(input.images) && input.images.length ? input.images : ['/images/products/product-01.jpg'],
      badge: input.badge,
      handmade: input.handmade ?? true,
      customisable: input.customisable ?? true,
      inStock: input.inStock ?? true,
      stock: Number(input.stock) || 1,
      sold: Number(input.sold) || 0,
      createdAt: input.createdAt ?? new Date().toISOString().slice(0, 10),
      artistSlug: input.artistSlug ?? 'deepti-bhatnagar',
      description: input.description ?? '',
      story: input.story ?? '',
      dimensions: input.dimensions ?? '12 × 16 in',
      weight: input.weight ?? '0.4 kg',
      sizeSet: input.sizeSet ?? 'art',
      dispatch: input.dispatch ?? 'Ships in 3–5 days',
      active: input.active ?? true,
    }
    this.storage.update((state) => {
      state.cms.products.unshift(product)
    })
    return product
  }

  updateProduct(id: string, input: Partial<CMSProduct>): CMSProduct {
    let updated: CMSProduct | undefined
    this.storage.update((state) => {
      const idx = state.cms.products.findIndex((p) => p.id === id)
      if (idx === -1) throw new NotFoundException(`Product "${id}" not found.`)
      const current = state.cms.products[idx]
      updated = {
        ...current,
        ...input,
        id: input.id?.trim() || current.id,
        slug: input.slug ? slugify(input.slug) : current.slug,
        name: input.name !== undefined ? input.name.trim() : current.name,
        price: input.price !== undefined ? Number(input.price) : current.price,
        mrp: input.mrp !== undefined ? Number(input.mrp) : current.mrp,
        stock: input.stock !== undefined ? Number(input.stock) : current.stock,
      }
      state.cms.products[idx] = updated
    })
    return updated!
  }

  toggleProduct(id: string): CMSProduct {
    let updated: CMSProduct | undefined
    this.storage.update((state) => {
      const target = state.cms.products.find((p) => p.id === id)
      if (!target) throw new NotFoundException(`Product "${id}" not found.`)
      target.active = !target.active
      updated = target
    })
    return updated!
  }

  duplicateProduct(id: string): CMSProduct {
    let copy: CMSProduct | undefined
    this.storage.update((state) => {
      const found = state.cms.products.find((p) => p.id === id)
      if (!found) throw new NotFoundException(`Product "${id}" not found.`)
      const suffix = Math.floor(100 + Math.random() * 900)
      copy = {
        ...structuredClone(found),
        id: `dk-${Date.now()}`,
        slug: `${found.slug}-copy-${suffix}`,
        name: `${found.name} (Copy)`,
        active: false,
      }
      state.cms.products.unshift(copy)
    })
    return copy!
  }

  deleteProduct(id: string) {
    this.storage.update((state) => {
      const before = state.cms.products.length
      state.cms.products = state.cms.products.filter((p) => p.id !== id)
      if (state.cms.products.length === before) {
        throw new NotFoundException(`Product "${id}" not found.`)
      }
    })
    return { deleted: id }
  }

  // --- Categories CRUD ---
  createCategory(input: Partial<CMSCategory>): CMSCategory {
    if (!input.name?.trim()) throw new BadRequestException('Category name is required.')
    const id = slugify(input.id || input.name)
    if (!id) throw new BadRequestException('Category ID is required.')
    const category: CMSCategory = {
      id,
      name: input.name.trim(),
      blurb: input.blurb ?? 'Handmade works',
      image: input.image ?? '/images/products/product-01.jpg',
      accent: input.accent ?? 'cobalt',
      active: input.active ?? true,
    }
    this.storage.update((state) => {
      if (state.cms.categories.some((c) => c.id === id)) {
        throw new BadRequestException(`Category "${id}" already exists.`)
      }
      state.cms.categories.push(category)
    })
    return category
  }

  updateCategory(originalId: string, input: Partial<CMSCategory>): CMSCategory {
    let updated: CMSCategory | undefined
    this.storage.update((state) => {
      const idx = state.cms.categories.findIndex((c) => c.id === originalId)
      if (idx === -1) throw new NotFoundException(`Category "${originalId}" not found.`)
      const current = state.cms.categories[idx]
      const nextId = input.id ? slugify(input.id) : current.id
      updated = {
        ...current,
        ...input,
        id: nextId,
        name: input.name !== undefined ? input.name.trim() : current.name,
      }
      state.cms.categories[idx] = updated
      if (nextId !== originalId) {
        state.cms.products = state.cms.products.map((p) =>
          p.category === originalId ? { ...p, category: nextId } : p,
        )
      }
    })
    return updated!
  }

  toggleCategory(id: string): CMSCategory {
    let updated: CMSCategory | undefined
    this.storage.update((state) => {
      const target = state.cms.categories.find((c) => c.id === id)
      if (!target) throw new NotFoundException(`Category "${id}" not found.`)
      target.active = !target.active
      updated = target
    })
    return updated!
  }

  moveCategory(id: string, direction: -1 | 1) {
    const db = this.storage.update((state) => {
      const idx = state.cms.categories.findIndex((c) => c.id === id)
      if (idx === -1) throw new NotFoundException(`Category "${id}" not found.`)
      state.cms.categories = moveItem(state.cms.categories, idx, direction)
    })
    return db.cms.categories
  }

  deleteCategory(id: string) {
    this.storage.update((state) => {
      const before = state.cms.categories.length
      state.cms.categories = state.cms.categories.filter((c) => c.id !== id)
      if (state.cms.categories.length === before) throw new NotFoundException(`Category "${id}" not found.`)
    })
    return { deleted: id }
  }

  // --- Artists CRUD ---
  createArtist(input: Partial<CMSArtist>): CMSArtist {
    if (!input.name?.trim()) throw new BadRequestException('Artist name is required.')
    const slug = slugify(input.slug || input.name)
    if (!slug) throw new BadRequestException('Artist slug is required.')
    const artist: CMSArtist = {
      slug,
      name: input.name.trim(),
      role: input.role ?? 'Independent artist',
      city: input.city ?? 'Muddapur, Karnataka',
      years: Number(input.years) || 0,
      image: input.image ?? '/images/art/artist-1.jpg',
      cover: input.cover ?? '/images/products/product-01.jpg',
      bio: input.bio ?? '',
      philosophy: input.philosophy ?? '',
      process: input.process ?? '',
      specialties: Array.isArray(input.specialties) ? input.specialties : [],
      artworksSold: Number(input.artworksSold) || 0,
      active: input.active ?? true,
    }
    this.storage.update((state) => {
      if (state.cms.artists.some((a) => a.slug === slug)) {
        throw new BadRequestException(`Artist "${slug}" already exists.`)
      }
      state.cms.artists.push(artist)
    })
    return artist
  }

  updateArtist(originalSlug: string, input: Partial<CMSArtist>): CMSArtist {
    let updated: CMSArtist | undefined
    this.storage.update((state) => {
      const idx = state.cms.artists.findIndex((a) => a.slug === originalSlug)
      if (idx === -1) throw new NotFoundException(`Artist "${originalSlug}" not found.`)
      const current = state.cms.artists[idx]
      const nextSlug = input.slug ? slugify(input.slug) : current.slug
      updated = {
        ...current,
        ...input,
        slug: nextSlug,
        name: input.name !== undefined ? input.name.trim() : current.name,
      }
      state.cms.artists[idx] = updated
      if (nextSlug !== originalSlug) {
        state.cms.products = state.cms.products.map((p) =>
          p.artistSlug === originalSlug ? { ...p, artistSlug: nextSlug } : p,
        )
      }
    })
    return updated!
  }

  toggleArtist(slug: string): CMSArtist {
    let updated: CMSArtist | undefined
    this.storage.update((state) => {
      const target = state.cms.artists.find((a) => a.slug === slug)
      if (!target) throw new NotFoundException(`Artist "${slug}" not found.`)
      target.active = !target.active
      updated = target
    })
    return updated!
  }

  deleteArtist(slug: string) {
    this.storage.update((state) => {
      const before = state.cms.artists.length
      state.cms.artists = state.cms.artists.filter((a) => a.slug !== slug)
      if (state.cms.artists.length === before) throw new NotFoundException(`Artist "${slug}" not found.`)
    })
    return { deleted: slug }
  }

  // --- Custom Studio ---
  replaceCustomStudio(studio: CMSData['customStudio']) {
    const db = this.storage.update((state) => {
      state.cms.customStudio = studio
    })
    return db.cms.customStudio
  }

  // --- Content: Reviews, Testimonials, Coupons, FAQs ---
  upsertReview(input: CMSReview) {
    const review: CMSReview = { ...input, id: input.id || `r-${Date.now()}` }
    const db = this.storage.update((state) => {
      state.cms.reviews = upsertByKey(state.cms.reviews, review, (r) => r.id)
    })
    return db.cms.reviews
  }

  deleteReview(id: string) {
    this.storage.update((state) => {
      state.cms.reviews = state.cms.reviews.filter((r) => r.id !== id)
    })
    return { deleted: id }
  }

  upsertTestimonial(input: CMSTestimonial) {
    const item: CMSTestimonial = { ...input, id: input.id || `t-${Date.now()}` }
    const db = this.storage.update((state) => {
      state.cms.testimonials = upsertByKey(state.cms.testimonials, item, (t) => t.id)
    })
    return db.cms.testimonials
  }

  deleteTestimonial(id: string) {
    this.storage.update((state) => {
      state.cms.testimonials = state.cms.testimonials.filter((t) => t.id !== id)
    })
    return { deleted: id }
  }

  upsertCoupon(input: CMSCoupon, originalCode?: string) {
    const normalized: CMSCoupon = {
      ...input,
      code: input.code.trim().toUpperCase(),
      value: Number(input.value) || 0,
      min: Number(input.min) || 0,
      active: input.active ?? true,
    }
    const key = (originalCode ?? normalized.code).toUpperCase()
    const db = this.storage.update((state) => {
      const idx = state.cms.coupons.findIndex((c) => c.code.toUpperCase() === key)
      if (idx === -1) state.cms.coupons.unshift(normalized)
      else state.cms.coupons[idx] = normalized
    })
    return db.cms.coupons
  }

  toggleCoupon(code: string) {
    const db = this.storage.update((state) => {
      const target = state.cms.coupons.find((c) => c.code.toUpperCase() === code.toUpperCase())
      if (!target) throw new NotFoundException(`Coupon "${code}" not found.`)
      target.active = !target.active
    })
    return db.cms.coupons
  }

  deleteCoupon(code: string) {
    this.storage.update((state) => {
      state.cms.coupons = state.cms.coupons.filter((c) => c.code.toUpperCase() !== code.toUpperCase())
    })
    return { deleted: code }
  }

  upsertFaq(input: CMSFaq) {
    const faq: CMSFaq = { ...input, id: input.id || `faq-${Date.now()}` }
    const db = this.storage.update((state) => {
      state.cms.faqs = upsertByKey(state.cms.faqs, faq, (f) => f.id)
    })
    return db.cms.faqs
  }

  deleteFaq(id: string) {
    this.storage.update((state) => {
      state.cms.faqs = state.cms.faqs.filter((f) => f.id !== id)
    })
    return { deleted: id }
  }

  // --- Submissions: Contact Inquiries & Commissions ---
  createInquiry(dto: CreateContactDto): ContactInquiry {
    const inquiry: ContactInquiry = {
      id: randomUUID(),
      name: dto.name.trim(),
      email: dto.email.trim(),
      phone: dto.phone?.trim() || undefined,
      orderId: dto.orderId?.trim() || undefined,
      topic: dto.topic.trim(),
      message: dto.message.trim(),
      status: 'new',
      createdAt: new Date().toISOString(),
    }
    this.storage.update((state) => {
      state.inquiries.unshift(inquiry)
    })
    return inquiry
  }

  listInquiries() {
    return this.storage.read().inquiries
  }

  updateInquiryStatus(id: string, status: ContactInquiry['status']) {
    let updated: ContactInquiry | undefined
    this.storage.update((state) => {
      const target = state.inquiries.find((i) => i.id === id)
      if (!target) throw new NotFoundException(`Inquiry "${id}" not found.`)
      target.status = status
      updated = target
    })
    return updated!
  }

  deleteInquiry(id: string) {
    this.storage.update((state) => {
      state.inquiries = state.inquiries.filter((i) => i.id !== id)
    })
    return { deleted: id }
  }

  createCommission(dto: CreateCommissionDto): CommissionRequest {
    const commission: CommissionRequest = {
      id: randomUUID(),
      reference: `DEEPKALA-C-${Math.floor(1000 + Math.random() * 9000)}`,
      ...dto,
      status: 'new',
      createdAt: new Date().toISOString(),
    }
    this.storage.update((state) => {
      state.commissions.unshift(commission)
    })
    return commission
  }

  listCommissions() {
    return this.storage.read().commissions
  }

  updateCommissionStatus(id: string, status: CommissionRequest['status']) {
    let updated: CommissionRequest | undefined
    this.storage.update((state) => {
      const target = state.commissions.find((c) => c.id === id)
      if (!target) throw new NotFoundException(`Commission "${id}" not found.`)
      target.status = status
      updated = target
    })
    return updated!
  }

  deleteCommission(id: string) {
    this.storage.update((state) => {
      state.commissions = state.commissions.filter((c) => c.id !== id)
    })
    return { deleted: id }
  }

  // --- Backup / Import / Reset ---
  exportCms(): CMSData {
    return this.storage.read().cms
  }

  importCms(incoming: Partial<CMSData>): CMSData {
    if (!incoming || typeof incoming !== 'object') {
      throw new BadRequestException('Invalid CMS payload.')
    }
    const db = this.storage.update((state) => {
      state.cms = {
        settings: incoming.settings
          ? {
              ...DEFAULT_CMS_DATA.settings,
              ...incoming.settings,
              navLabels: {
                ...DEFAULT_CMS_DATA.settings.navLabels,
                ...(incoming.settings.navLabels ?? {}),
              },
            }
          : state.cms.settings,
        sections: incoming.sections ? { ...DEFAULT_CMS_DATA.sections, ...incoming.sections } : state.cms.sections,
        categories: Array.isArray(incoming.categories) ? incoming.categories : state.cms.categories,
        artists: Array.isArray(incoming.artists) ? incoming.artists : state.cms.artists,
        products: Array.isArray(incoming.products) ? incoming.products : state.cms.products,
        reviews: Array.isArray(incoming.reviews) ? incoming.reviews : state.cms.reviews,
        testimonials: Array.isArray(incoming.testimonials) ? incoming.testimonials : state.cms.testimonials,
        coupons: Array.isArray(incoming.coupons) ? incoming.coupons : state.cms.coupons,
        faqs: Array.isArray(incoming.faqs) ? incoming.faqs : state.cms.faqs,
        customStudio: incoming.customStudio ? { ...state.cms.customStudio, ...incoming.customStudio } : state.cms.customStudio,
      }
    })
    return db.cms
  }

  resetCms(): CMSData {
    const db = this.storage.update((state) => {
      state.cms = structuredClone(DEFAULT_CMS_DATA)
    })
    return db.cms
  }
}
