import type { AdminModuleKey } from './api';

export const MODULE_PATHS: Record<AdminModuleKey, string> = {
  dashboard: '/dashboard',
  sellers: '/seller-management',
  products: '/product-management',
  categories: '/category-management',
  orders: '/order-management',
  customers: '/customer-management',
  payments: '/payments',
  earnings: '/seller-earnings',
  settlements: '/seller-settlements',
  returns: '/returns-refunds',
  promotions: '/offers-promotions',
  reports: '/reports-analytics',
  users: '/admin-profile',
  notifications: '/notifications',
  settings: '/marketplace-rules',
  activity_logs: '/activity-feed',
};

export const NAV_GROUPS: Array<{
  group: string;
  items: Array<{ key: AdminModuleKey; label: string; path: string; tag?: string }>;
}> = [
  {
    group: 'Overview',
    items: [{ key: 'dashboard', label: 'Dashboard', path: MODULE_PATHS.dashboard }],
  },
  {
    group: 'Marketplace',
    items: [
      { key: 'sellers', label: 'Seller Management', path: MODULE_PATHS.sellers },
      { key: 'products', label: 'Product Management', path: MODULE_PATHS.products },
      { key: 'categories', label: 'Category Management', path: MODULE_PATHS.categories },
    ],
  },
  {
    group: 'Operations',
    items: [
      { key: 'orders', label: 'Order Management', path: MODULE_PATHS.orders },
      { key: 'customers', label: 'Customer Management', path: MODULE_PATHS.customers },
    ],
  },
  {
    group: 'Finance & Support',
    items: [
      { key: 'payments', label: 'Payments & Transactions', path: MODULE_PATHS.payments },
      { key: 'earnings', label: 'Seller Earnings & Comm.', path: MODULE_PATHS.earnings },
      { key: 'settlements', label: 'Settlements / Payouts', path: MODULE_PATHS.settlements },
      { key: 'returns', label: 'Returns & Refunds', path: MODULE_PATHS.returns },
    ],
  },
  {
    group: 'Growth & Insights',
    items: [
      { key: 'promotions', label: 'Offers & Promotions', path: MODULE_PATHS.promotions },
      { key: 'reports', label: 'Reports & Analytics', path: MODULE_PATHS.reports },
    ],
  },
  {
    group: 'Account & Rules',
    items: [
      { key: 'users', label: 'Admin Profile & Roles', path: MODULE_PATHS.users },
      { key: 'notifications', label: 'Notifications', path: MODULE_PATHS.notifications },
      { key: 'settings', label: 'Marketplace Rules', path: MODULE_PATHS.settings },
      { key: 'activity_logs', label: 'Activity Feed', path: MODULE_PATHS.activity_logs },
    ],
  },
];

export const ALL_TITLES = Object.fromEntries(
  NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label]))
) as Record<AdminModuleKey, string>;

export const ROUTE_ALIASES: Array<{ from: string; to: string }> = [
  { from: '/', to: MODULE_PATHS.dashboard },
  { from: '/sellers', to: MODULE_PATHS.sellers },
  { from: '/products', to: MODULE_PATHS.products },
  { from: '/product-approvals', to: `${MODULE_PATHS.products}?tab=pending_approval` },
  { from: '/categories', to: MODULE_PATHS.categories },
  { from: '/orders', to: MODULE_PATHS.orders },
  { from: '/customers', to: MODULE_PATHS.customers },
  { from: '/earnings', to: MODULE_PATHS.earnings },
  { from: '/settlements', to: MODULE_PATHS.settlements },
  { from: '/refunds', to: MODULE_PATHS.returns },
  { from: '/returns', to: MODULE_PATHS.returns },
  { from: '/promotions', to: MODULE_PATHS.promotions },
  { from: '/reports', to: MODULE_PATHS.reports },
  { from: '/users', to: MODULE_PATHS.users },
  { from: '/profile', to: MODULE_PATHS.users },
  { from: '/settings', to: MODULE_PATHS.settings },
  { from: '/activity-logs', to: MODULE_PATHS.activity_logs },
  { from: '/logs', to: MODULE_PATHS.activity_logs },
];

export function getSellerProfilePath(email: string): string {
  return `${MODULE_PATHS.sellers}/${encodeURIComponent(email)}`;
}

export function getModuleFromPath(pathname: string): AdminModuleKey {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === MODULE_PATHS.sellers || normalized.startsWith(`${MODULE_PATHS.sellers}/`)) {
    return 'sellers';
  }
  for (const [key, path] of Object.entries(MODULE_PATHS) as Array<[AdminModuleKey, string]>) {
    if (normalized === path) return key;
  }
  return 'dashboard';
}
