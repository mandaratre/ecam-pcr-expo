// ====== EDIT THIS FILE FOR YOUR EVENT ======
window.APP_CONFIG = {
  // Apps Script web app URL (Deploy > New deployment > Web app > copy URL ending in /exec)
  API_URL: 'https://script.google.com/macros/s/AKfycbyBPk-4QSNKGC0_-xZAFjardl-BIZz_Go8SBVuvE_qtzyhOdqykuX36qg1eDDje12mT/exec',

  EVENT: {
    title: 'ECAM-PCR',
    subtitle: 'EXPO 2K26',
    tagline: 'Electrical Safety, Renewable Energy & Engineering',
    strapline: 'A Grand Electrical Industry Exhibition',
    days: ['22'],            // one box per day, e.g. ['19','20','21']
    month: 'DECEMBER',
    year: '2026',
    weekday: 'TUESDAY',      // leave '' for multi-day events
    time: '10 AM TO 6 PM',   // printed next to the weekday; '' to hide
    venue: 'Hotel Crystal Hut, Swaraj Chowk, Pimple Saudagar, Pune-17',
  },

  // Logos printed on the badge header and shown on the web pages.
  // Use high-resolution PNG (transparent background) placed in web/assets/logos/.
  LOGOS: {
    left: 'assets/logos/eca-logo.png',  // Electrical Contractors Association of Maharashtra
    right: '',                          // '' = no logo on the right
    // Optional: one full-width header artwork that replaces the text header on the badge.
    headerImage: '',
    rotate: 0,               // turn both logos clockwise: 0, 90, 180 or 270 (90 = the other way)
    // Organiser banner printed across the very top of the badge (Marathi text). '' to remove.
    orgBanner: 'assets/logos/org-banner.png',
  },

  BADGE: {
    widthMm: 76.2,           // badge label size: 3 x 5 in; layout scales to other sizes
    heightMm: 127,
    category: 'VISITOR',
    categoryColor: '#F7C948', // yellow band
    accent: '#C8102E',        // red (title, date boxes)
    blue: '#0B3D91',
    showDesignation: true,
  },

  DESIGNATIONS: [
    'Company Owner',
    'Partner',
    'Proprietor',
    'Electrical Contractor',
    'Site Engineer',
    'Project Manager',
    'Purchase / Estimation',
    'Consultant',
    'Officer',
  ],

  DEFAULT_COUNTRY_CODE: '91',
};
