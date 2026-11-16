import {
  Booking,
  Complaint,
  ModerationAction,
  Professional,
  Quote,
  Review,
  ServiceCategory,
  UserProfile,
  VerificationRecord
} from '../types';

const D1 = '2026-11-01T09:00:00.000Z';
const D2 = '2026-11-02T14:30:00.000Z';
const D3 = '2026-11-03T08:15:00.000Z';

const user = (uid: string, displayName: string, role: UserProfile['role'], city: string): UserProfile => ({
  uid,
  email: `${uid.replace('user-', '')}@example.com.gh`,
  displayName,
  role,
  status: 'active',
  city,
  createdAt: D1,
  updatedAt: D1
});

export const SEED_USERS: UserProfile[] = [
  user('user-admin', 'Adwoa Asante (Admin)', 'administrator', 'Accra'),
  user('user-mod', 'Yaw Owusu (Moderator)', 'moderator', 'Accra'),
  user('user-kwame', 'Kwame Boadu', 'customer', 'Madina'),
  user('user-efua', 'Efua Quaye', 'customer', 'Tema'),
  user('user-kofi', 'Kofi Mensah', 'professional', 'Madina'),
  user('user-yaa', 'Yaa Boateng', 'professional', 'Adenta'),
  user('user-nii', 'Nii Armah', 'professional', 'Madina'),
  user('user-mensah', 'Mensah Darko', 'professional', 'Kasoa'),
  user('user-abena', 'Abena Osei', 'professional', 'Osu'),
  user('user-kwesi', 'Kwesi Appiah', 'professional', 'Kaneshie')
];

export const SEED_CATEGORIES: ServiceCategory[] = [
  { id: 'cat-electrician', name: 'Electrician', active: true },
  { id: 'cat-plumber', name: 'Plumber', active: true },
  { id: 'cat-carpenter', name: 'Carpenter', active: true },
  { id: 'cat-mechanic', name: 'Mechanic', active: true },
  { id: 'cat-mason', name: 'Mason', active: true },
  { id: 'cat-cleaner', name: 'Cleaner', active: true },
  { id: 'cat-tailor', name: 'Tailor', active: true }
];

const pro = (
  id: string,
  businessName: string,
  bio: string,
  categoryIds: string[],
  areas: string[],
  phone: string,
  verificationStatus: Professional['verificationStatus']
): Professional => ({ id, ownerUid: id, businessName, bio, categoryIds, areas, phone, verificationStatus, createdAt: D1, updatedAt: D2 });

export const SEED_PROFESSIONALS: Professional[] = [
  pro('user-kofi', 'Kofi Mensah Electricals', 'House wiring, sockets, breakers and fans. 9 years in Madina and East Legon.', ['cat-electrician'], ['Madina', 'Adenta', 'East Legon'], '0244 120 450', 'verified'),
  pro('user-yaa', 'Yaa Boateng Plumbing', 'Taps, pipes, toilets, water tanks and pumps. Neat work, clean-up included.', ['cat-plumber'], ['Adenta', 'Madina', 'Tema'], '0201 330 118', 'verified'),
  pro('user-nii', 'Nii Armah Plumbers', 'Leaks, drains and bathroom fittings. Same-day visits around Madina.', ['cat-plumber'], ['Madina', 'Dodowa'], '0556 004 271', 'unverified'),
  pro('user-mensah', 'Mensah & Sons Carpentry', 'Doors, wardrobes, kitchen cabinets and window frames made to measure.', ['cat-carpenter'], ['Kasoa', 'Weija'], '0277 810 662', 'unverified'),
  pro('user-abena', 'Abena Stitches', 'Dresses, kente, uniforms and alterations. Fittings at the shop in Osu.', ['cat-tailor'], ['Osu', 'Labone'], '0240 998 120', 'pending'),
  pro('user-kwesi', 'Kwesi Auto Care', 'Engine, brakes, batteries and tyres for taxis, trotros and private cars.', ['cat-mechanic'], ['Kaneshie', 'Dansoman'], '0501 772 309', 'verified')
];

const q = (id: string, customerUid: string, professionalId: string, categoryId: string, problem: string, area: string, status: Quote['status'], amountPesewas?: number, note?: string): Quote => {
  const base: Quote = { id, customerUid, professionalId, categoryId, problem, area, status, createdAt: D2, updatedAt: D3 };
  if (amountPesewas !== undefined) base.amountPesewas = amountPesewas;
  if (note) base.note = note;
  return base;
};

export const SEED_QUOTES: Quote[] = [
  q('q-seed-1', 'user-kwame', 'user-yaa', 'cat-plumber', 'Leaking kitchen tap, drips all night', 'Madina', 'quoted', 18000, 'Includes new washer and one hour of labour.'),
  q('q-seed-2', 'user-kwame', 'user-nii', 'cat-plumber', 'Leaking kitchen tap, drips all night', 'Madina', 'quoted', 15000, 'Parts not included.'),
  q('q-seed-3', 'user-kwame', 'user-kofi', 'cat-electrician', 'Two sockets in the bedroom stopped working', 'Madina', 'accepted', 25000, 'Two visits if needed.'),
  q('q-seed-4', 'user-efua', 'user-kwesi', 'cat-mechanic', 'Brake pads worn on a Toyota Corolla', 'Kaneshie', 'accepted', 42000),
  q('q-seed-5', 'user-efua', 'user-mensah', 'cat-carpenter', 'Need a wardrobe for a small bedroom', 'Kasoa', 'requested')
];

export const SEED_BOOKINGS: Booking[] = [
  { id: 'q-seed-3', quoteId: 'q-seed-3', customerUid: 'user-kwame', professionalId: 'user-kofi', agreedPesewas: 25000, status: 'confirmed', createdAt: D2, updatedAt: D3, confirmedAt: D3 },
  { id: 'q-seed-4', quoteId: 'q-seed-4', customerUid: 'user-efua', professionalId: 'user-kwesi', agreedPesewas: 42000, status: 'in_progress', createdAt: D2, updatedAt: D3 }
];

export const SEED_REVIEWS: Review[] = [
  { id: 'q-seed-3', bookingId: 'q-seed-3', customerUid: 'user-kwame', professionalId: 'user-kofi', stars: 5, text: 'Found the fault quickly, tidy work and fair price.', status: 'visible', createdAt: D3 }
];

export const SEED_COMPLAINTS: Complaint[] = [
  { id: 'cmp-seed-1', reporterUid: 'user-efua', targetType: 'professional', targetId: 'user-nii', reason: 'Arrived three hours late and did not call.', status: 'open', createdAt: D3, updatedAt: D3 }
];

export const SEED_VERIFICATIONS: VerificationRecord[] = [
  { id: 'user-abena', professionalId: 'user-abena', ownerUid: 'user-abena', idType: 'ghana_card', referenceNote: 'Ghana Card photo sent to the verification desk.', status: 'pending', createdAt: D3, updatedAt: D3 }
];

export const SEED_ACTIONS: ModerationAction[] = [
  { id: 'act-seed-1', actorUid: 'user-mod', actionType: 'verify_professional', targetCollection: 'professionals', targetId: 'user-kofi', reason: 'Ghana Card and trade certificate checked.', createdAt: D2 }
];
