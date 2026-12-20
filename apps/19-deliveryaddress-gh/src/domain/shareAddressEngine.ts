import { ShareFieldSelection, SharedAddressSnapshot, SavedAddressRecord } from '../types';

export function isValidGhanaPostGps(code: string): boolean {
  return /^[A-Z]{2}-\d{3,4}-\d{4}$/.test(code.trim().toUpperCase());
}

/**
 * Cryptographically unguessable share token (>= 24 base36/hex characters, min 128 bits entropy).
 * Never derives sequentially from addressId or uid.
 */
export function generateUnguessableShareToken(): string {
  const bytes = new Uint8Array(18); // 144 bits entropy
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Secure Web Crypto API is required to generate unguessable share tokens.');
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isShareTokenActive(snapshot: Pick<SharedAddressSnapshot, 'expiresAt' | 'revoked'>, nowMs: number): boolean {
  if (snapshot.revoked) return false;
  const expMs = Date.parse(snapshot.expiresAt);
  if (Number.isNaN(expMs)) return false;
  return expMs > nowMs;
}

/**
 * Projects ONLY user-selected fields into a self-contained public snapshot document (`shared_addresses/{token}`).
 * Strips ownerUid and addressId so the courier view cannot link back to or list other saved addresses.
 */
export function buildSharedAddressSnapshot(input: {
  token: string;
  address: SavedAddressRecord;
  selection: ShareFieldSelection;
  expiresAt: string;
  createdAt: string;
}): SharedAddressSnapshot {
  const snapshot: SharedAddressSnapshot = {
    token: input.token,
    label: input.address.label,
    area: input.address.area,
    city: input.address.city,
    expiresAt: input.expiresAt,
    revoked: false,
    createdAt: input.createdAt
  };
  if (input.selection.shareGps) snapshot.ghanaPostGps = input.address.ghanaPostGps;
  if (input.selection.shareCoordinates) {
    snapshot.lat = input.address.lat;
    snapshot.lng = input.address.lng;
  }
  if (input.selection.shareLandmark) snapshot.landmark = input.address.landmark;
  if (input.selection.shareBuilding) snapshot.buildingDescription = input.address.buildingDescription;
  if (input.selection.sharePhotoLink && input.address.entrancePhotoLink) {
    snapshot.entrancePhotoLink = input.address.entrancePhotoLink;
  }
  if (input.selection.shareInstructions) snapshot.deliveryInstructions = input.address.deliveryInstructions;
  return snapshot;
}
