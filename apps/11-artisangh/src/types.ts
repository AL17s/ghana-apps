export type ArtisanRole = 'customer' | 'professional' | 'moderator' | 'administrator';
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'suspended';
export type QuoteStatus = 'requested' | 'quoted' | 'accepted' | 'declined';
export type BookingStatus = 'booked' | 'in_progress' | 'completed_by_pro' | 'confirmed' | 'cancelled';
export type ReviewStatus = 'visible' | 'hidden';
export type ComplaintStatus = 'open' | 'resolved' | 'dismissed';
export type ComplaintTarget = 'professional' | 'review' | 'booking';
export type VerificationIdType = 'ghana_card' | 'drivers_licence' | 'business_registration';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: ArtisanRole;
  status: 'active' | 'suspended';
  city: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  active: boolean;
}

/** Document id === ownerUid. verificationStatus changes are staff-only (except unverified -> pending by the owner). */
export interface Professional {
  id: string;
  ownerUid: string;
  businessName: string;
  bio: string;
  categoryIds: string[];
  areas: string[];
  phone: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Quote {
  id: string;
  customerUid: string;
  professionalId: string;
  categoryId: string;
  problem: string;
  area: string;
  status: QuoteStatus;
  /** Integer pesewas. Present only once the professional has responded. */
  amountPesewas?: number;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/** Document id === quoteId, so one accepted quote can only ever create one booking. */
export interface Booking {
  id: string;
  quoteId: string;
  customerUid: string;
  professionalId: string;
  agreedPesewas: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
}

/** Document id === bookingId: at most one review per job, and only after the customer confirmed it. */
export interface Review {
  id: string;
  bookingId: string;
  customerUid: string;
  professionalId: string;
  stars: number;
  text: string;
  status: ReviewStatus;
  createdAt: string;
}

export interface Complaint {
  id: string;
  reporterUid: string;
  targetType: ComplaintTarget;
  targetId: string;
  reason: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
}

/** Document id === professionalId. */
export interface VerificationRecord {
  id: string;
  professionalId: string;
  ownerUid: string;
  idType: VerificationIdType;
  referenceNote: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ModerationAction {
  id: string;
  actorUid: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  reason: string;
  createdAt: string;
}
