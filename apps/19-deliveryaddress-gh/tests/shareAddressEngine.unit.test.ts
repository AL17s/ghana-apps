import { describe, expect, it } from 'vitest';
import {
  buildSharedAddressSnapshot,
  generateUnguessableShareToken,
  isShareTokenActive,
  isValidGhanaPostGps
} from '../src/domain/shareAddressEngine';
import { SEED_ADDRESSES } from '../src/data/seedData';

describe('DeliveryAddress GH — Unguessable Share Tokens & Snapshot Privacy Isolation', () => {
  it('validates GhanaPost GPS format and generates unique unguessable random tokens', () => {
    expect(isValidGhanaPostGps('GA-183-8164')).toBe(true);
    expect(isValidGhanaPostGps('BADGPS')).toBe(false);
    const t1 = generateUnguessableShareToken();
    const t2 = generateUnguessableShareToken();
    expect(t1.length).toBeGreaterThanOrEqual(32);
    expect(t1).not.toBe(t2);
  });

  it('projects ONLY selected fields into shared_addresses snapshot without exposing ownerUid or addressId', () => {
    const address = SEED_ADDRESSES[0];
    const snap = buildSharedAddressSnapshot({
      token: 'tok-abc123',
      address,
      selection: {
        shareGps: true,
        shareCoordinates: false,
        shareLandmark: true,
        shareBuilding: false,
        sharePhotoLink: false,
        shareInstructions: true
      },
      expiresAt: '2026-12-31T23:59:59.000Z',
      createdAt: '2026-12-05T10:00:00.000Z'
    });

    expect(snap.ghanaPostGps).toBe('GA-183-8164');
    expect(snap.landmark).toContain('Melcom East Legon');
    expect(snap.lat).toBeUndefined();
    expect(snap.buildingDescription).toBeUndefined();
    expect((snap as unknown as Record<string, unknown>).ownerUid).toBeUndefined();
    expect((snap as unknown as Record<string, unknown>).addressId).toBeUndefined();
  });

  it('rejects expired or revoked temporary share links deterministically', () => {
    const now = Date.parse('2026-12-12T12:00:00.000Z');
    expect(isShareTokenActive({ expiresAt: '2026-12-13T12:00:00.000Z', revoked: false }, now)).toBe(true);
    expect(isShareTokenActive({ expiresAt: '2026-12-11T12:00:00.000Z', revoked: false }, now)).toBe(false);
    expect(isShareTokenActive({ expiresAt: '2026-12-13T12:00:00.000Z', revoked: true }, now)).toBe(false);
  });
});
