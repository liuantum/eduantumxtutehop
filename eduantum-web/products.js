/**
 * Eduantum Product Registry — Single Source of Truth.
 *
 * To add a NEW Eduantum app in the future:
 *   1. Add one object to `PRODUCTS` below.
 *   2. Drop its logo/cutout inside `eduantum-web/assets/`.
 *   3. Deploy — the homepage, showcase, and Portal Hub update automatically!
 */

export const SITE = {
  brand: 'Eduantum',
  tagline: 'Learning apps kids love, parents trust.',
  domain: 'eduantum.online',
  supportEmail: 'support@eduantum.online',
  defaultApiBase: window.location.origin,
};

export const LEARNING_PILLS = [
  { icon: '🧮', label: 'Maths & Science', bg: '#FFF3D6', color: '#9A5B00' },
  { icon: '💻', label: 'Coding for Kids', bg: '#E6EEFF', color: '#1E3EB8' },
  { icon: '🎨', label: 'Drawing & Art', bg: '#FFE8E4', color: '#B03425' },
  { icon: '🎹', label: 'Music & Vocal', bg: '#E6FAF3', color: '#0B6E4F' },
  { icon: '💃', label: 'Classical & Dance', bg: '#F3EAFF', color: '#6430B0' },
  { icon: '♟️', label: 'Chess & Logic', bg: '#EAF4FF', color: '#1A558F' },
  { icon: '🧘', label: 'Yoga & Wellness', bg: '#E9F9EA', color: '#1F6E2A' },
  { icon: '🗣️', label: 'Spoken English', bg: '#FFF0F6', color: '#A32058' },
];

export const PRODUCTS = [
  {
    id: 'tutehop',
    name: 'Tutehop',
    tagline: 'Verified home & online tutors within 3 km',
    description:
      'Book KYC & police-verified tutors for school subjects, coding, music, dance, drawing, chess, and yoga. Built with 4-digit OTP arrival codes, live GPS tracking, phone-masked chat, and escrow wallet payments.',
    status: 'live',
    category: 'Tutoring Marketplace',
    logo: './assets/logo.png',
    wordmark: './assets/wordmark.png',
    cutout: './assets/tutor-cutout.jpg',
    accent: '#2B4EFF',
    accentSoft: '#EEF2FF',
    website: 'https://tutehop.eduantum.online',
    // Empty string uses same-origin `/api` (works on Render single-origin and behind a Pages/Vercel proxy).
    // Override with `window.EDUANTUM_API_BASE` only when using explicit cross-origin CORS + ALLOWED_ORIGINS.
    apiBase: '',
    stats: [
      { value: '3 km', label: 'Home radius' },
      { value: '4-digit', label: 'OTP start code' },
      { value: '100%', label: 'KYC verified' },
    ],
    apps: [
      { label: 'Parent App', sub: 'Find & book tutors · Web', href: '/parent/', icon: './assets/parent-192.png' },
      { label: 'Tutor App', sub: 'Teach & earn · Web', href: '/tutor/', icon: './assets/tutor-192.png' },
    ],
    portals: [
      { role: 'admin', label: 'Admin Console', desc: 'Users, settings, wallet adjustments & payouts', subdomain: 'tutehop.eduantum.online/admin/', href: './portal.html?product=tutehop&portal=admin' },
      { role: 'staff', label: 'Staff & Helpline', desc: 'KYC reviews, support tickets & safety SOS', subdomain: 'tutehop.eduantum.online/staff/', href: './portal.html?product=tutehop&portal=staff' },
      { role: 'accounts', label: 'Accounts & Finance', desc: 'UPI verification, receipts, invoices & exports', subdomain: 'tutehop.eduantum.online/accounts/', href: './portal.html?product=tutehop&portal=accounts' },
    ],
    features: [
      'KYC & Police Verified Tutors',
      '3 km Home & Online Classes',
      'Live GPS & Start OTP Safety',
      'Progress Reports & Homework',
    ],
  },

  /*
   * FUTURE APP TEMPLATE — Copy and uncomment to add a new Eduantum product:
   *
   * {
   *   id: 'my-new-app',
   *   name: 'MyNewApp',
   *   tagline: 'Short catchy value proposition',
   *   description: 'What the product helps students or parents achieve.',
   *   status: 'coming_soon',
   *   category: 'Interactive Learning',
   *   logo: './assets/my-new-app.png',
   *   cutout: './assets/my-new-app-cutout.png',
   *   accent: '#0F766E',
   *   accentSoft: '#E6FAF3',
   *   website: 'https://mynewapp.eduantum.in',
   *   apiBase: 'https://api.mynewapp.eduantum.in',
   *   stats: [],
   *   apps: [],
   *   portals: [
   *     { role: 'admin', label: 'Admin Console', desc: 'Manage app operations', subdomain: 'admin.mynewapp.eduantum.in', href: './portal.html?product=my-new-app&portal=admin' },
   *   ],
   *   features: ['Feature 1', 'Feature 2'],
   * },
   */
];
