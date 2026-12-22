import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { COLORS } from '../theme/tokens';
import { AnimatedTabBar } from '../ui';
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

const BuyerStack = createNativeStackNavigator<BuyerStackParamList>();
const BuyerTab = createBottomTabNavigator<BuyerTabParamList>();

const BuyerTabsNavigator: React.FC = () => {
  const { itemCount } = useCart();

  return (
    <BuyerTab.Navigator
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.charcoalDark,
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
              initialSegment={route.params?.segment || 'mens'}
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
          headerStyle: { backgroundColor: COLORS.charcoalDark },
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
              onManageAddresses={() => parentNav?.navigate('AddressBook')}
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
          headerStyle: { backgroundColor: COLORS.charcoalDark },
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
          headerStyle: { backgroundColor: COLORS.charcoalDark },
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

export const RootNavigator: React.FC = () => {
  const { loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.charcoalDark} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <BuyerStack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.charcoalDark },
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
            <AddressBookScreen
              onRequireAuth={() => navigation.navigate('AuthModal')}
              onDone={() => navigation.goBack()}
            />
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
        <BuyerStack.Screen name="AuthModal" options={{ headerShown: false }}>
          {({ navigation }) => (
            <AuthScreen
              onGuestContinue={() => navigation.goBack()}
              onAuthSuccess={() => navigation.goBack()}
            />
          )}
        </BuyerStack.Screen>
      </BuyerStack.Navigator>
    </NavigationContainer>
  );
};
