export type AddressRole = 'individual_user' | 'business_user' | 'administrator';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: AddressRole;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAddressRecord {
  id: string;
  ownerUid: string;
  label: string; // e.g. Home, Office, Mum's House
  ghanaPostGps: string; // e.g. GA-183-8164
  area: string;
  city: string;
  region: string;
  lat: number;
  lng: number;
  landmark: string;
  buildingDescription: string;
  entrancePhotoLink?: string;
  deliveryInstructions: string;
  updatedAt: string;
}

export interface ShareFieldSelection {
  shareGps: boolean;
  shareCoordinates: boolean;
  shareLandmark: boolean;
  shareBuilding: boolean;
  sharePhotoLink: boolean;
  shareInstructions: boolean;
}

/**
 * Isolated public snapshot document (`shared_addresses/{token}`):
 * Contains ONLY the fields the user chose to share for ONE single address —
 * never exposes owner address IDs or other saved addresses.
 */
export interface SharedAddressSnapshot {
  token: string;
  label: string;
  area: string;
  city: string;
  ghanaPostGps?: string;
  lat?: number;
  lng?: number;
  landmark?: string;
  buildingDescription?: string;
  entrancePhotoLink?: string;
  deliveryInstructions?: string;
  expiresAt: string;
  revoked: boolean;
  createdAt: string;
}

export interface ShareTokenMetadata {
  token: string;
  ownerUid: string;
  addressId: string;
  addressLabel: string;
  expiresAt: string;
  revoked: boolean;
  createdAt: string;
}

export interface AddressSettings {
  uid: string;
  defaultExpiryHours: number;
  requireHttpsPhotos: boolean;
  updatedAt: string;
}
