import { NumericLike, toNullableNumber, toNumber } from './decimal.util';

export interface AuthorSummary {
  id: string;
  displayName: string;
  initials: string;
  avatarUrl: string | null;
  level: number;
}

export interface CategorySummaryShape {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  sortOrder?: number;
}

export interface BusinessSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string | null;
  city: string;
  neighborhood: string | null;
  address: string | null;
  isOnline: boolean;
  isVerified: boolean;
  avatarUrl: string | null;
  coverUrl: string | null;
  hasDelivery: boolean;
  freeDeliveryAlways: boolean;
  freeDeliveryThreshold: number | null;
  deliveryFee: number | null;
  responseTimeLabel: string | null;
  ratingAvg: number;
  reviewCount: number;
  category?: CategorySummaryShape | null;
}

export interface ProductSummaryShape {
  id: string;
  name: string;
  normalizedName: string;
  brand: string | null;
  barcode: string | null;
  unitLabel: string | null;
  imageUrl: string | null;
  categoryId: string;
  category: CategorySummaryShape;
}

export interface RawAuthorInput {
  id: string;
  displayName: string;
  initials: string;
  avatarUrl: string | null;
  level: number;
}

export interface RawBusinessInput {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string | null;
  city: string;
  neighborhood: string | null;
  address: string | null;
  isOnline: boolean;
  isVerified: boolean;
  avatarUrl: string | null;
  coverUrl: string | null;
  hasDelivery: boolean;
  freeDeliveryAlways: boolean;
  freeDeliveryThreshold: NumericLike;
  deliveryFee: NumericLike;
  responseTimeLabel: string | null;
  ratingAvg: NumericLike;
  reviewCount: number;
  category?: CategorySummaryShape | null;
}

export function serializeAuthorSummary(author: RawAuthorInput): AuthorSummary {
  return {
    id: author.id,
    displayName: author.displayName,
    initials: author.initials,
    avatarUrl: author.avatarUrl,
    level: author.level,
  };
}

export function serializeBusinessSummary(
  business: RawBusinessInput,
): BusinessSummary {
  const result: BusinessSummary = {
    id: business.id,
    name: business.name,
    slug: business.slug,
    description: business.description,
    categoryId: business.categoryId,
    city: business.city,
    neighborhood: business.neighborhood,
    address: business.address,
    isOnline: business.isOnline,
    isVerified: business.isVerified,
    avatarUrl: business.avatarUrl,
    coverUrl: business.coverUrl,
    hasDelivery: business.hasDelivery,
    freeDeliveryAlways: business.freeDeliveryAlways,
    freeDeliveryThreshold: toNullableNumber(business.freeDeliveryThreshold),
    deliveryFee: toNullableNumber(business.deliveryFee),
    responseTimeLabel: business.responseTimeLabel,
    ratingAvg: toNumber(business.ratingAvg),
    reviewCount: business.reviewCount,
  };

  if (business.category !== undefined) {
    result.category = business.category;
  }

  return result;
}
