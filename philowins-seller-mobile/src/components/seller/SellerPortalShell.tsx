import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PhilowinsBrand } from '../common/PhilowinsBrand';
import { SellerAvatar } from './SellerAvatar';
import { useAuth } from '../../context/AuthContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { showAlert } from '../../utils/alert';

export type SellerRouteKey =
  | 'dashboard'
  | 'confirm_orders'
  | 'pending_orders'
  | 'add_products'
  | 'add_clothings'
  | 'add_electronics'
  | 'products'
  | 'profile';

interface SellerPortalShellProps {
  activeRoute: SellerRouteKey;
  notificationCount?: number;
  onNavigateRoute: (route: SellerRouteKey) => void;
  children: React.ReactNode;
}

interface SidebarSubEntry {
  key: string;
  label: string;
  route: SellerRouteKey;
}

interface SidebarEntry {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: SellerRouteKey;
  hasChevron?: boolean;
  children?: SidebarSubEntry[];
  isLogout?: boolean;
  upcomingNotice?: string;
}

const SIDEBAR_ITEMS: SidebarEntry[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'bar-chart-outline', route: 'dashboard' },
  {
    key: 'confirm_orders',
    label: 'Confirm Orders',
    icon: 'storefront-outline',
    route: 'confirm_orders',
  },
  {
    key: 'pending_orders',
    label: 'Pending Orders',
    icon: 'time-outline',
    route: 'pending_orders',
  },
  {
    key: 'add_products',
    label: 'Add Products',
    icon: 'add-circle-outline',
    route: 'add_products',
    hasChevron: true,
    children: [
      { key: 'add_clothings', label: 'Add your Clothings', route: 'add_clothings' },
      { key: 'add_electronics', label: 'Add your Electronics', route: 'add_electronics' },
    ],
  },
  {
    key: 'products',
    label: 'Products',
    icon: 'pricetags-outline',
    route: 'products',
  },
  {
    key: 'billing',
    label: 'Billing',
    icon: 'receipt-outline',
    upcomingNotice: 'Billing & earnings settlement module will be added next.',
  },
  { key: 'profile', label: 'My Profile', icon: 'person-outline', route: 'profile' },
  {
    key: 'send_email',
    label: 'Send Email',
    icon: 'mail-outline',
    upcomingNotice: 'Buyer email dispatch will be wired after verifying mail credentials.',
  },
  { key: 'logout', label: 'Logout', icon: 'lock-closed-outline', isLogout: true },
];

export const SellerPortalShell: React.FC<SellerPortalShellProps> = ({
  activeRoute,
  notificationCount = 0,
  onNavigateRoute,
  children,
}) => {
  const { user, signOut } = useAuth();
  const { width } = useResponsiveLayout();
  const showInlineSidebar = width >= 820;

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(
    activeRoute === 'add_products' ||
      activeRoute === 'add_clothings' ||
      activeRoute === 'add_electronics'
  );

  const handleSidebarPress = (item: SidebarEntry) => {
    if (item.children?.length) {
      setAddMenuOpen((prev) => !prev);
      return;
    }
    setMobileDrawerOpen(false);
    if (item.isLogout) {
      void signOut();
      return;
    }
    if (item.route) {
      onNavigateRoute(item.route);
      return;
    }
    if (item.upcomingNotice) {
      showAlert(item.label, item.upcomingNotice);
    }
  };

  const renderSidebarBody = () => (
    <View style={styles.sidebar}>
      <View style={styles.sidebarBrand}>
        <PhilowinsBrand />
      </View>

      <ScrollView contentContainerStyle={styles.sidebarList} showsVerticalScrollIndicator={false}>
        {SIDEBAR_ITEMS.map((item) => {
          const isGroupActive =
            item.key === 'add_products' &&
            (activeRoute === 'add_products' ||
              activeRoute === 'add_clothings' ||
              activeRoute === 'add_electronics');
          const isActive = item.route === activeRoute || isGroupActive;
          return (
            <View key={item.key}>
              <TouchableOpacity
                onPress={() => handleSidebarPress(item)}
                style={[styles.sidebarItem, isActive && styles.sidebarItemActive]}
                activeOpacity={0.82}
              >
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={isActive ? '#FFFFFF' : '#CBD5E1'}
                />
                <Text style={[styles.sidebarLabel, isActive && styles.sidebarLabelActive]}>
                  {item.label}
                </Text>
                {item.hasChevron && (
                  <Ionicons
                    name={addMenuOpen ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color="#94A3B8"
                  />
                )}
              </TouchableOpacity>

              {item.children?.length && addMenuOpen ? (
                <View style={styles.subMenuGroup}>
                  {item.children.map((sub) => {
                    const subActive = activeRoute === sub.route;
                    return (
                      <TouchableOpacity
                        key={sub.key}
                        onPress={() => {
                          setMobileDrawerOpen(false);
                          onNavigateRoute(sub.route);
                        }}
                        style={[styles.subMenuItem, subActive && styles.subMenuItemActive]}
                        activeOpacity={0.82}
                      >
                        <Text style={styles.subMenuDash}>—</Text>
                        <Text
                          style={[styles.subMenuLabel, subActive && styles.subMenuLabelActive]}
                          numberOfLines={1}
                        >
                          {sub.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safeRoot}>
      <View style={styles.shellRow}>
        {showInlineSidebar && sidebarOpen ? renderSidebarBody() : null}

        <View style={styles.mainColumn}>
          {/* Top White App Bar */}
          <View style={styles.topBar}>
            <View style={styles.topBarLeft}>
              <TouchableOpacity
                onPress={() => {
                  if (showInlineSidebar) {
                    setSidebarOpen((prev) => !prev);
                  } else {
                    setMobileDrawerOpen(true);
                  }
                }}
                style={styles.iconBtn}
                accessibilityLabel="Toggle Menu"
              >
                <Ionicons name="menu-outline" size={24} color="#334155" />
              </TouchableOpacity>

              {(!showInlineSidebar || !sidebarOpen) && (
                <View style={styles.inlineBrandPill}>
                  <PhilowinsBrand compact />
                </View>
              )}
            </View>

            <View style={styles.topBarRight}>
              <TouchableOpacity
                onPress={() => onNavigateRoute('pending_orders')}
                style={styles.bellBtn}
                accessibilityLabel="Pending Orders"
              >
                <Ionicons name="notifications-outline" size={20} color="#334155" />
                {notificationCount > 0 && (
                  <View style={styles.bellBadge}>
                    <Text style={styles.bellBadgeText}>
                      {notificationCount > 99 ? '99+' : notificationCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setProfileMenuOpen((prev) => !prev)}
                style={styles.profilePill}
                activeOpacity={0.85}
                accessibilityLabel="Seller account menu"
              >
                <SellerAvatar
                  uri={user?.profilePhotoUrl}
                  name={user?.userName || user?.email || 'Seller'}
                  size={34}
                  fontSize={13}
                  backgroundColor="#1E293B"
                  borderColor="#CBD5E1"
                  borderWidth={1}
                />
                <Ionicons
                  name={profileMenuOpen ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="#475569"
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.contentArea}>{children}</View>
        </View>
      </View>

      {/* Mobile Slide-Out Sidebar Drawer */}
      <Modal
        visible={mobileDrawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMobileDrawerOpen(false)}
      >
        <View style={styles.drawerBackdrop}>
          <View style={styles.drawerPanel}>{renderSidebarBody()}</View>
          <Pressable style={styles.drawerSpacer} onPress={() => setMobileDrawerOpen(false)} />
        </View>
      </Modal>

      {/* Profile Dropdown Menu (matches web Seller header menu) */}
      <Modal
        visible={profileMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileMenuOpen(false)}
      >
        <Pressable style={styles.dropdownBackdrop} onPress={() => setProfileMenuOpen(false)}>
          <View style={styles.dropdownCard}>
            <View style={styles.dropdownHeader}>
              <SellerAvatar
                uri={user?.profilePhotoUrl}
                name={user?.userName || user?.email || 'Seller'}
                size={32}
                fontSize={12}
                backgroundColor="#1E293B"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.dropdownHeaderName} numberOfLines={1}>
                  {user?.userName || 'Seller'}
                </Text>
                {user?.email ? (
                  <Text style={styles.dropdownHeaderEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                ) : null}
              </View>
            </View>
            {(
              [
                { label: 'Dashboard', icon: 'bar-chart-outline', route: 'dashboard' },
                { label: 'My Products', icon: 'bulb-outline', route: 'products' },
                { label: 'Orders', icon: 'receipt-outline', route: 'confirm_orders' },
                {
                  label: 'Payments / Earnings',
                  icon: 'card-outline',
                  notice: 'Detailed billing statements will be added in the next step.',
                },
                {
                  label: 'Returns & Refunds',
                  icon: 'return-down-back-outline',
                  notice: 'No Returns/Refunds table exists yet in the SQL Server database.',
                },
                {
                  label: 'Bank Details',
                  icon: 'home-outline',
                  notice: 'Seller bank payouts section is planned for the Profile module.',
                },
                { label: 'Profile Settings', icon: 'trending-up-outline', route: 'profile' },
                { label: 'Logout', icon: 'log-out-outline', isLogout: true },
              ] as Array<{
                label: string;
                icon: keyof typeof Ionicons.glyphMap;
                route?: SellerRouteKey;
                notice?: string;
                isLogout?: boolean;
              }>
            ).map((opt) => (
              <TouchableOpacity
                key={opt.label}
                onPress={() => {
                  setProfileMenuOpen(false);
                  if (opt.isLogout) {
                    void signOut();
                  } else if (opt.route) {
                    onNavigateRoute(opt.route);
                  } else if (opt.notice) {
                    showAlert(opt.label, opt.notice);
                  }
                }}
                style={styles.dropdownItem}
              >
                <Ionicons name={opt.icon} size={17} color="#64748B" />
                <Text style={styles.dropdownLabel}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeRoot: { flex: 1, minHeight: 0, backgroundColor: '#161E29' },
  shellRow: { flex: 1, minHeight: 0, flexDirection: 'row', backgroundColor: '#F3F4F6' },

  sidebar: {
    width: 224,
    backgroundColor: '#161E29',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
  },
  sidebarBrand: {
    paddingHorizontal: 10,
    paddingBottom: 18,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  sidebarList: { gap: 4, paddingBottom: 20 },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADIUS.sm,
  },
  sidebarItemActive: {
    backgroundColor: '#374151',
  },
  sidebarLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  sidebarLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  subMenuGroup: {
    marginTop: 2,
    marginBottom: 4,
    paddingLeft: 12,
    gap: 2,
  },
  subMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  subMenuItemActive: {
    backgroundColor: '#1E293B',
  },
  subMenuDash: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  subMenuLabel: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  subMenuLabelActive: {
    color: COLORS.brandYellow,
    fontWeight: '800',
  },

  mainColumn: { flex: 1, minHeight: 0, backgroundColor: '#F3F4F6' },
  topBar: {
    height: 54,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { padding: 6, borderRadius: 8 },
  inlineBrandPill: {
    backgroundColor: '#161E29',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  bellBtn: { position: 'relative', padding: 6 },
  bellBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },

  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 2,
  },

  contentArea: { flex: 1, minHeight: 0 },

  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  drawerPanel: { width: 245, backgroundColor: '#161E29', paddingTop: 18 },
  drawerSpacer: { flex: 1 },

  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    alignItems: 'flex-end',
    paddingTop: 58,
    paddingRight: 16,
  },
  dropdownCard: {
    width: 240,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
    marginBottom: 4,
  },
  dropdownHeaderName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  dropdownHeaderEmail: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dropdownLabel: { fontSize: 13.5, color: '#4B5563', fontWeight: '600' },
});
