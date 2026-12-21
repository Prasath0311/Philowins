// Curated homepage banner & category spotlight configuration.
// Website source code and CMS/Banner SQL tables do not exist in DB01-DB04 (MI-04),
// so hero slides and bento group headings are configured cleanly here while products
// and images are fetched live from __________01Philowins & __________04PhilowinsElectronics.

const HOME_HERO_SLIDES = [
  {
    id: 'hero-1',
    title: 'ENJOY & EXPLORE YOUR SHOPPING',
    subtitle: 'Handpicked styles for Women, Men, Kids & Smart Electronics',
    ctaLabel: 'EXPLORE NOW',
    targetSegment: 'girls',
    accentColor: '#F59E0B',
    backgroundColor: '#EDE7F6',
  },
  {
    id: 'hero-2',
    title: 'PREMIUM SMART AUDIO & TECH',
    subtitle: 'Wireless neckbands, pods & everyday gadgets',
    ctaLabel: 'SHOP ELECTRONICS',
    targetSegment: 'electronics',
    accentColor: '#F59E0B',
    backgroundColor: '#E0F2FE',
  },
  {
    id: 'hero-3',
    title: 'FESTIVE & EVERYDAY WARDROBE',
    subtitle: 'Fresh arrivals across ethnic & casual wear',
    ctaLabel: 'BROWSE COLLECTIONS',
    targetSegment: 'womens',
    accentColor: '#F59E0B',
    backgroundColor: '#FEF3C7',
  },
];

const HOME_PROMO_STRIPS = [
  {
    id: 'promo-boys',
    title: 'KID-FRIENDLY FASHION, BIG SAVINGS',
    highlight: 'UP TO 60% OFF',
    ctaLabel: 'SHOP NOW',
    targetSegment: 'boys',
    badgeBg: '#0F294A',
    stripBg: '#F4F1EA',
  },
  {
    id: 'promo-womens',
    title: 'TRENDING STYLES FOR WOMEN',
    highlight: 'UP TO 50% OFF',
    ctaLabel: 'SHOP NOW',
    targetSegment: 'womens',
    badgeBg: '#0F294A',
    stripBg: '#FCEFF1',
  },
  {
    id: 'promo-mens',
    title: 'MENS WEAR COLLECTION',
    highlight: 'FLAT 30% OFF',
    ctaLabel: 'SHOP NOW',
    targetSegment: 'mens',
    badgeBg: '#0F294A',
    stripBg: '#EEF7F2',
  },
];

const QUICK_CATEGORIES = [
  { id: 'mens', label: 'Men', icon: 'shirt-outline' },
  { id: 'womens', label: 'Women', icon: 'sparkles-outline' },
  { id: 'girls', label: 'Baby Girl', icon: 'rose-outline' },
  { id: 'boys', label: 'Baby Boy', icon: 'happy-outline' },
  { id: 'electronics', label: 'Electronics', icon: 'headset-outline' },
];

const TRUST_BADGES = [
  { id: 'secure', title: '100% SECURE PAYMENTS', subtitle: 'Verified & safe checkout', icon: 'shield-checkmark', color: '#16A34A' },
  { id: 'fast', title: 'FAST DELIVERY', subtitle: 'Reliable doorstep shipping', icon: 'flash', color: '#F59E0B' },
  { id: 'returns', title: 'EASY RETURNS', subtitle: 'Hassle-free returns', icon: 'refresh-circle', color: '#2563EB' },
  { id: 'support', title: '24/7 SUPPORT', subtitle: 'Dedicated customer help', icon: 'headset', color: '#7C3AED' },
];

module.exports = {
  HOME_HERO_SLIDES,
  HOME_PROMO_STRIPS,
  QUICK_CATEGORIES,
  TRUST_BADGES,
};
