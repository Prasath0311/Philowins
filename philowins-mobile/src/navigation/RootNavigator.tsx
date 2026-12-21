import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { COLORS } from '../theme/tokens';
import type { CatalogSegment } from '../types/api.types';

import { AuthScreen } from '../screens/auth/AuthScreen';
import { HomeScreen } from '../screens/buyer/HomeScreen';
import { CategoryBrowseScreen } from '../screens/buyer/CategoryBrowseScreen';
import { SearchScreen } from '../screens/buyer/SearchScreen';
import { ProductDetailScreen } from '../screens/buyer/ProductDetailScreen';
import { CartScreen } from '../screens/buyer/CartScreen';
import { AddressBookScreen } from '../screens/buyer/AddressBookScreen';
import { CheckoutScreen } from '../screens/buyer/CheckoutScreen';
import { OrdersScreen } from '../screens/buyer/OrdersScreen';
import { AccountScreen } from '../screens/buyer/AccountScreen';

import { SellerDashboardScreen } from '../screens/seller/SellerDashboardScreen';
import { SellerProductsScreen } from '../screens/seller/SellerProductsScreen';
import { AddProductScreen } from '../screens/seller/AddProductScreen';
import { SellerOrdersScreen } from '../screens/seller/SellerOrdersScreen';
import { SellerAccountScreen } from '../screens/seller/SellerAccountScreen';

export type BuyerStackParamList = {
  BuyerTabs: { screen?: keyof BuyerTabParamList; params?: Record<string, unknown> } | undefined;
  ProductDetail: { categoryId: string };
  Search: { query: string };
  AddressBook: undefined;
  Checkout: undefined;
  AuthModal: undefined;
};

export type BuyerTabParamList = {
  HomeTab: undefined;
  CategoriesTab: { segment?: CatalogSegment } | undefined;
  CartTab: undefined;
  OrdersTab: undefined;
  AccountTab: undefined;
};

export type SellerTabParamList = {
  SellerDashboardTab: undefined;
  SellerProductsTab: undefined;
  AddProductTab: undefined;
  SellerOrdersTab: undefined;
  SellerAccountTab: undefined;
};

const BuyerStack = createNativeStackNavigator<BuyerStackParamList>();
const BuyerTab = createBottomTabNavigator<BuyerTabParamList>();
const SellerTab = createBottomTabNavigator<SellerTabParamList>();

const BuyerTabsNavigator: React.FC = () => {
  const { itemCount } = useCart();

  return (
    <BuyerTab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.navyDark,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: { height: 58, paddingBottom: 6, paddingTop: 4 },
        tabBarIcon: ({ color, size }) => {
          let name: keyof typeof Ionicons.glyphMap = 'home-outline';
          if (route.name === 'HomeTab') name = 'home-outline';
          else if (route.name === 'CategoriesTab') name = 'grid-outline';
          else if (route.name === 'CartTab') name = 'cart-outline';
          else if (route.name === 'OrdersTab') name = 'receipt-outline';
          else if (route.name === 'AccountTab') name = 'person-outline';
          return <Ionicons name={name} size={size} color={color} />;
        },
      })}
    >
      <BuyerTab.Screen name="HomeTab" options={{ title: 'Home' }}>
        {({ navigation }) => {
          const parentNav = navigation.getParent();
          return (
            <HomeScreen
              onNavigateProduct={(categoryId) =>
                parentNav?.navigate('ProductDetail', { categoryId })
              }
              onNavigateSegment={(segment) =>
                navigation.navigate('CategoriesTab', { segment })
              }
              onNavigateSearch={(query) => parentNav?.navigate('Search', { query })}
              onNavigateCart={() => navigation.navigate('CartTab')}
              onNavigateAccount={() => navigation.navigate('AccountTab')}
            />
          );
        }}
      </BuyerTab.Screen>

      <BuyerTab.Screen name="CategoriesTab" options={{ title: 'Categories' }}>
        {({ navigation, route }) => {
          const parentNav = navigation.getParent();
          return (
            <CategoryBrowseScreen
              initialSegment={route.params?.segment || 'womens'}
              onPressProduct={(categoryId) =>
                parentNav?.navigate('ProductDetail', { categoryId })
              }
              onSearchSubmit={(query) => parentNav?.navigate('Search', { query })}
              onPressCart={() => navigation.navigate('CartTab')}
              onPressAccount={() => navigation.navigate('AccountTab')}
              onPressLogo={() => navigation.navigate('HomeTab')}
            />
          );
        }}
      </BuyerTab.Screen>

      <BuyerTab.Screen
        name="CartTab"
        options={{
          title: 'Cart',
          tabBarBadge: itemCount > 0 ? itemCount : undefined,
          headerShown: true,
          headerTitle: 'Shopping Cart',
          headerStyle: { backgroundColor: COLORS.navyDark },
          headerTintColor: COLORS.textInverse,
        }}
      >
        {({ navigation }) => {
          const parentNav = navigation.getParent();
          return (
            <CartScreen
              onRequireAuth={() => parentNav?.navigate('AuthModal')}
              onPressProduct={(categoryId) =>
                parentNav?.navigate('ProductDetail', { categoryId })
              }
              onProceedCheckout={() => parentNav?.navigate('Checkout')}
            />
          );
        }}
      </BuyerTab.Screen>

      <BuyerTab.Screen
        name="OrdersTab"
        options={{
          title: 'Orders',
          headerShown: true,
          headerTitle: 'Your Orders',
          headerStyle: { backgroundColor: COLORS.navyDark },
          headerTintColor: COLORS.textInverse,
        }}
      >
        {({ navigation }) => {
          const parentNav = navigation.getParent();
          return (
            <OrdersScreen
              onRequireAuth={() => parentNav?.navigate('AuthModal')}
              onPressProduct={(categoryId) =>
                parentNav?.navigate('ProductDetail', { categoryId })
              }
            />
          );
        }}
      </BuyerTab.Screen>

      <BuyerTab.Screen
        name="AccountTab"
        options={{
          title: 'Account',
          headerShown: true,
          headerTitle: 'Your Account',
          headerStyle: { backgroundColor: COLORS.navyDark },
          headerTintColor: COLORS.textInverse,
        }}
      >
        {({ navigation }) => {
          const parentNav = navigation.getParent();
          return (
            <AccountScreen
              onOpenAuth={() => parentNav?.navigate('AuthModal')}
              onOpenAddresses={() => parentNav?.navigate('AddressBook')}
              onOpenOrders={() => navigation.navigate('OrdersTab')}
            />
          );
        }}
      </BuyerTab.Screen>
    </BuyerTab.Navigator>
  );
};

const BuyerPortalNavigator: React.FC = () => (
  <BuyerStack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: COLORS.navyDark },
      headerTintColor: COLORS.textInverse,
    }}
  >
    <BuyerStack.Screen
      name="BuyerTabs"
      component={BuyerTabsNavigator}
      options={{ headerShown: false }}
    />
    <BuyerStack.Screen name="ProductDetail" options={{ headerShown: false }}>
      {({ navigation, route }) => (
        <ProductDetailScreen
          categoryId={route.params.categoryId}
          onGoBack={() => navigation.goBack()}
          onSelectProduct={(nextCategoryId) =>
            navigation.push('ProductDetail', { categoryId: nextCategoryId })
          }
          onSearchSubmit={(query) => navigation.navigate('Search', { query })}
          onPressAccount={() => navigation.navigate('BuyerTabs', { screen: 'AccountTab' })}
          onRequireAuth={() => navigation.navigate('AuthModal')}
          onGoToCart={() => navigation.navigate('BuyerTabs', { screen: 'CartTab' })}
          onGoToCheckout={() => navigation.navigate('Checkout')}
        />
      )}
    </BuyerStack.Screen>
    <BuyerStack.Screen name="Search" options={{ headerShown: false }}>
      {({ navigation, route }) => (
        <SearchScreen
          initialQuery={route.params.query}
          onPressProduct={(categoryId) => navigation.navigate('ProductDetail', { categoryId })}
          onPressCart={() => navigation.navigate('BuyerTabs', { screen: 'CartTab' })}
          onPressAccount={() => navigation.navigate('BuyerTabs', { screen: 'AccountTab' })}
          onPressLogo={() => navigation.navigate('BuyerTabs', { screen: 'HomeTab' })}
        />
      )}
    </BuyerStack.Screen>
    <BuyerStack.Screen name="AddressBook" options={{ title: 'Delivery Addresses' }}>
      {({ navigation }) => (
        <AddressBookScreen onRequireAuth={() => navigation.navigate('AuthModal')} />
      )}
    </BuyerStack.Screen>
    <BuyerStack.Screen name="Checkout" options={{ title: 'Checkout & Payment' }}>
      {({ navigation }) => (
        <CheckoutScreen
          onManageAddresses={() => navigation.navigate('AddressBook')}
          onOrderSuccess={() => navigation.navigate('BuyerTabs', { screen: 'OrdersTab' })}
        />
      )}
    </BuyerStack.Screen>
    <BuyerStack.Screen name="AuthModal" options={{ title: 'Sign In / Register' }}>
      {({ navigation }) => <AuthScreen onGuestContinue={() => navigation.goBack()} />}
    </BuyerStack.Screen>
  </BuyerStack.Navigator>
);

const SellerPortalNavigator: React.FC = () => (
  <SellerTab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: COLORS.navyDark,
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
    <SellerTab.Screen
      name="SellerDashboardTab"
      component={SellerDashboardScreen}
      options={{ title: 'Dashboard' }}
    />
    <SellerTab.Screen
      name="SellerProductsTab"
      component={SellerProductsScreen}
      options={{ title: 'Products' }}
    />
    <SellerTab.Screen
      name="AddProductTab"
      component={AddProductScreen}
      options={{ title: 'Add Item' }}
    />
    <SellerTab.Screen
      name="SellerOrdersTab"
      component={SellerOrdersScreen}
      options={{ title: 'Orders' }}
    />
    <SellerTab.Screen
      name="SellerAccountTab"
      component={SellerAccountScreen}
      options={{ title: 'Profile' }}
    />
  </SellerTab.Navigator>
);

export const RootNavigator: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.navyDark} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user?.role === 'seller' ? <SellerPortalNavigator /> : <BuyerPortalNavigator />}
    </NavigationContainer>
  );
};
