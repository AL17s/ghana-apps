import { AddressSettings, SavedAddressRecord, ShareTokenMetadata, SharedAddressSnapshot, UserProfile } from '../types';

export const SEED_USERS: Record<string, UserProfile> = {
  'user-akua-01': {
    uid: 'user-akua-01',
    email: 'akua.baiden@example.com.gh',
    displayName: 'Akua Baiden (Resident)',
    role: 'individual_user',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z'
  },
  'biz-kofi-02': {
    uid: 'biz-kofi-02',
    email: 'dispatch@okudzeto-crafts.com.gh',
    displayName: 'Kofi Dispatch (Business)',
    role: 'business_user',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z'
  },
  'admin-yaa-01': {
    uid: 'admin-yaa-01',
    email: 'support@deliveryaddress.org.gh',
    displayName: 'Yaa Support (Admin)',
    role: 'administrator',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z'
  }
};

export const SEED_ADDRESSES: SavedAddressRecord[] = [
  {
    id: 'addr-east-legon',
    ownerUid: 'user-akua-01',
    label: 'Home — East Legon',
    ghanaPostGps: 'GA-183-8164',
    area: 'East Legon (Adjiringanor)',
    city: 'Accra',
    region: 'Greater Accra',
    lat: 5.6428,
    lng: -0.1456,
    landmark: 'Second left turn after Melcom East Legon; opposite blue-roofed Bethel Pharmacy.',
    buildingDescription: 'Cream single-storey wall with green metal sliding gate & solar security light.',
    entrancePhotoLink: 'https://example.com.gh/gate-east-legon.jpg',
    deliveryInstructions: 'Press bell at the side pedestrian gate; call if rider arrives after 18:00 GMT.',
    updatedAt: '2026-12-01T10:00:00.000Z'
  },
  {
    id: 'addr-tema-office',
    ownerUid: 'user-akua-01',
    label: 'Work — Tema Community 6',
    ghanaPostGps: 'GT-042-9910',
    area: 'Tema Community 6',
    city: 'Tema',
    region: 'Greater Accra',
    lat: 5.6698,
    lng: -0.0012,
    landmark: 'Beside St. Albans School junction, off Hospital Road.',
    buildingDescription: 'Two-storey grey office block, Front Desk Window 2.',
    deliveryInstructions: 'Drop parcels with Receptionist Grace during weekday hours 08:30–16:30.',
    updatedAt: '2026-12-02T09:00:00.000Z'
  }
];

export const SEED_SHARE_TOKENS: ShareTokenMetadata[] = [
  {
    token: '9f4a8c2e1b7d6034a9e12c8b4f7d3a109c5e',
    ownerUid: 'user-akua-01',
    addressId: 'addr-east-legon',
    addressLabel: 'Home — East Legon',
    expiresAt: '2026-12-31T23:59:59.000Z',
    revoked: false,
    createdAt: '2026-12-05T10:00:00.000Z'
  }
];

export const SEED_SHARED_SNAPSHOTS: Record<string, SharedAddressSnapshot> = {
  '9f4a8c2e1b7d6034a9e12c8b4f7d3a109c5e': {
    token: '9f4a8c2e1b7d6034a9e12c8b4f7d3a109c5e',
    label: 'Home — East Legon',
    area: 'East Legon (Adjiringanor)',
    city: 'Accra',
    ghanaPostGps: 'GA-183-8164',
    landmark: 'Second left turn after Melcom East Legon; opposite blue-roofed Bethel Pharmacy.',
    buildingDescription: 'Cream single-storey wall with green metal sliding gate & solar security light.',
    deliveryInstructions: 'Press bell at the side pedestrian gate; call if rider arrives after 18:00 GMT.',
    expiresAt: '2026-12-31T23:59:59.000Z',
    revoked: false,
    createdAt: '2026-12-05T10:00:00.000Z'
  }
};

export const SEED_SETTINGS: AddressSettings = {
  uid: 'user-akua-01',
  defaultExpiryHours: 24,
  requireHttpsPhotos: true,
  updatedAt: '2026-12-01T08:00:00.000Z'
};
