import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import type { SellerRouteKey } from '../components/seller/SellerPortalShell';
import { COLORS } from '../theme/tokens';
import { AnimatedTabBar } from '../ui';
import { SellerAuthScreen } from '../screens/SellerAuthScreen';
import { SellerDashboardScreen } from '../screens/seller/SellerDashboardScreen';
import { SellerProductsScreen } from '../screens/seller/SellerProductsScreen';
import { AddProductScreen } from '../screens/seller/AddProductScreen';
import { SellerOrdersScreen, type OrderPageMode } from '../screens/seller/SellerOrdersScreen';
import { SellerAccountScreen } from '../screens/seller/SellerAccountScreen';
import { SellerBusinessRegistrationScreen } from '../screens/seller/SellerBusinessRegistrationScreen';

export type SellerTabParamList = {
  SellerDashboardTab: undefined;
  SellerProductsTab: undefined;
  AddProductTab: { mode?: 'clothings' | 'electronics' } | undefined;
  SellerOrdersTab: { mode?: OrderPageMode } | undefined;
  SellerAccountTab: undefined;
};

const SellerTab = createBottomTabNavigator<SellerTabParamList>();

const SellerPortalTabs: React.FC = () => {
  const mapRoute = (navigation: { navigate: (name: any, params?: any) => void }) =>
    (route: SellerRouteKey) => {
      if (route === 'dashboard') navigation.navigate('SellerDashboardTab');
      else if (route === 'products') navigation.navigate('SellerProductsTab');
      else if (route === 'add_products' || route === 'add_clothings')
        navigation.navigate('AddProductTab', { mode: 'clothings' });
      else if (route === 'add_electronics')
        navigation.navigate('AddProductTab', { mode: 'electronics' });
      else if (route === 'confirm_orders')
        navigation.navigate('SellerOrdersTab', { mode: 'confirm' });
      else if (route === 'pending_orders')
        navigation.navigate('SellerOrdersTab', { mode: 'pending' });
      else if (route === 'profile') navigation.navigate('SellerAccountTab');
    };

  return (
    <SellerTab.Navigator
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.charcoalDark,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: { height: 58, paddingBottom: 6, paddingTop: 4 },
        tabBarIcon: ({ color, size }) => {
          let name: keyof typeof Ionicons.glyphMap = 'stats-chart-outline';
          if (route.name === 'SellerDashboardTab') name = 'stats-chart-outline';
          else if (route.name === 'SellerProductsTab') name = 'pricetags-outline';
          else if (route.name === 'AddProductTab') name = 'add-circle-outline';
          else if (route.name === 'SellerOrdersTab') name = 'cube-outline';
          else if (route.name === 'SellerAccountTab') name = 'person-circle-outline';
          return <Ionicons name={name} size={size} color={color} />;
        },
      })}
    >
      <SellerTab.Screen name="SellerDashboardTab" options={{ title: 'Dashboard' }}>
        {({ navigation }) => (
          <SellerDashboardScreen onNavigateRoute={mapRoute(navigation)} />
        )}
      </SellerTab.Screen>
      <SellerTab.Screen name="SellerProductsTab" options={{ title: 'Products' }}>
        {({ navigation }) => (
          <SellerProductsScreen onNavigateRoute={mapRoute(navigation)} />
        )}
      </SellerTab.Screen>
      <SellerTab.Screen name="AddProductTab" options={{ title: 'Add Item' }}>
        {({ navigation, route }) => (
          <AddProductScreen
            initialMode={route.params?.mode}
            onNavigateRoute={mapRoute(navigation)}
          />
        )}
      </SellerTab.Screen>
      <SellerTab.Screen name="SellerOrdersTab" options={{ title: 'Orders' }}>
        {({ navigation, route }) => (
          <SellerOrdersScreen
            initialMode={route.params?.mode}
            onNavigateRoute={mapRoute(navigation)}
          />
        )}
      </SellerTab.Screen>
      <SellerTab.Screen name="SellerAccountTab" options={{ title: 'Profile' }}>
        {({ navigation }) => (
          <SellerAccountScreen onNavigateRoute={mapRoute(navigation)} />
        )}
      </SellerTab.Screen>
    </SellerTab.Navigator>
  );
};

export const SellerNavigator: React.FC = () => {
  const { user, approvalStatus, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.charcoalDark} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user?.role !== 'seller' ? (
        <SellerAuthScreen />
      ) : approvalStatus === 'Approved' ? (
        <SellerPortalTabs />
      ) : (
        <SellerBusinessRegistrationScreen />
      )}
    </NavigationContainer>
  );
};
