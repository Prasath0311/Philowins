import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/tokens';
import { BounceOnChange } from './BounceOnChange';
import { haptics } from './haptics';
import { MOTION, useReducedMotion } from './motion';

function getFallbackIcon(routeName: string, focused: boolean): keyof typeof Ionicons.glyphMap {
  switch (routeName) {
    case 'SellerDashboardTab':
      return focused ? 'stats-chart' : 'stats-chart-outline';
    case 'SellerProductsTab':
      return focused ? 'pricetags' : 'pricetags-outline';
    case 'AddProductTab':
      return focused ? 'add-circle' : 'add-circle-outline';
    case 'SellerOrdersTab':
      return focused ? 'cube' : 'cube-outline';
    case 'SellerAccountTab':
      return focused ? 'person-circle' : 'person-circle-outline';
    default:
      return focused ? 'ellipse' : 'ellipse-outline';
  }
}

const TabItemButton: React.FC<{
  routeName: string;
  label: string;
  focused: boolean;
  badge?: string | number;
  renderIcon?: (props: { focused: boolean; color: string; size: number }) => React.ReactNode;
  onPress: () => void;
  onLongPress: () => void;
}> = ({ routeName, label, focused, badge, renderIcon, onPress, onLongPress }) => {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(focused ? 1.06 : 1)).current;

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: focused ? 1.08 : 1,
      friction: MOTION.spring.friction,
      tension: MOTION.spring.tension,
      useNativeDriver: true,
    }).start();
  }, [focused, reduced, scale]);

  const color = focused ? COLORS.charcoalDark : COLORS.textSecondary;
  const hasBadge = badge !== undefined && badge !== null && String(badge) !== '' && Number(badge) !== 0;

  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      style={styles.tabBtn}
    >
      <View style={[styles.activePill, focused && styles.activePillVisible]} />
      <Animated.View style={[styles.iconWrap, { transform: [{ scale }] }]}>
        {renderIcon ? (
          renderIcon({ focused, color, size: 22 })
        ) : (
          <Ionicons name={getFallbackIcon(routeName, focused)} size={22} color={color} />
        )}
        {hasBadge ? (
          <BounceOnChange triggerKey={badge} style={styles.badgePos}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          </BounceOnChange>
        ) : null}
      </Animated.View>
      <Text style={[styles.label, focused && styles.labelFocused]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
};

export const AnimatedTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
  insets,
}) => {
  const bottomPad = Math.max(insets?.bottom || 0, 6);

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;

        const rawLabel =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : typeof options.title === 'string'
            ? options.title
            : route.name;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <TabItemButton
            key={route.key}
            routeName={route.name}
            label={rawLabel}
            focused={focused}
            badge={options.tabBarBadge}
            renderIcon={options.tabBarIcon}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: -6,
    width: 28,
    height: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: 'transparent',
  },
  activePillVisible: {
    backgroundColor: COLORS.brandAmber,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  badgePos: {
    position: 'absolute',
    top: -3,
    right: -2,
  },
  badge: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.charcoalDark,
  },
  label: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  labelFocused: {
    color: COLORS.charcoalDark,
    fontWeight: '800',
  },
});
