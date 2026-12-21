const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const { buildProductImagePath } = require('../utils/imageMime');
const cartRepository = require('../repositories/cart.repository');
const customerRepository = require('../repositories/customer.repository');
const { productsService } = require('./products.service');

function buildCartImageUrl(categoryId) {
  return buildProductImagePath(categoryId, 1);
}

function normalizeCartRow(row) {
  const qty = Number.parseInt(String(row.Quantity || '0').replace(/[^\d]/g, ''), 10) || 0;
  const unitPrice =
    Number.parseFloat(String(row.Price || '0').replace(/[^\d.]/g, '')) || 0;
  return {
    cartId: row.CartId,
    categoryId: row.ProductId,
    productTitle: row.ProductTitle,
    quantity: qty,
    unitPrice,
    totalPrice: Number(row.TotalPrice ?? unitPrice * qty),
    size: row.Size,
    color: row.Color,
    ownerEmail: row.ProductOwnerEmaiid,
    imageUrl: buildCartImageUrl(row.ProductId),
  };
}

function createCartService({
  cartRepo = cartRepository,
  custRepo = customerRepository,
  prodService = productsService,
} = {}) {
  return {
    async getCart(mobileNo) {
      const { items, grandTotal } = await cartRepo.getCartItemsByMobile(mobileNo);
      return {
        items: items.map(normalizeCartRow),
        grandTotal,
      };
    },

    async getCount(mobileNo) {
      return cartRepo.getCartCountByMobile(mobileNo);
    },

    async addItem(user, { categoryId, size, quantity, color }) {
      const product = await prodService.getProductDetail(categoryId);
      const selectedSize =
        product.segment === 'electronics' ? 'STD' : String(size || 'M').trim().toUpperCase();

      if (product.segment === 'electronics') {
        if (product.totalStock < quantity) {
          throw new AppError('Insufficient electronics product stock.', 400, 'OUT_OF_STOCK');
        }
      } else {
        const sizeInfo = product.sizes.find((s) => s.size === selectedSize);
        if (!sizeInfo || !sizeInfo.available || sizeInfo.stock < quantity) {
          throw new AppError(
            `Requested size ${selectedSize} is out of stock (available: ${sizeInfo?.stock || 0}).`,
            400,
            'OUT_OF_STOCK'
          );
        }
      }

      const existing = await cartRepo.getCartItemsByMobile(user.mobile);
      const dup = existing.items.find(
        (item) =>
          String(item.ProductId).toUpperCase() === categoryId.toUpperCase() &&
          String(item.Size || '').toUpperCase() === selectedSize.toUpperCase()
      );
      if (dup) {
        throw new AppError(
          `Product ${categoryId} (${selectedSize}) is already in your cart.`,
          409,
          'ITEM_ALREADY_IN_CART',
          { cartId: dup.CartId }
        );
      }

      const defaultAddress = await custRepo.getDefaultAddressByMobile(user.mobile);

      await cartRepo.insertCartItem({
        email: user.email || defaultAddress?.UserEmailid || '',
        mobileNo: user.mobile,
        productId: product.categoryId,
        productName: product.categoryName || product.productName,
        productTitle: product.productName,
        quantity,
        date: new Date(),
        price: product.finalPrice,
        size: selectedSize,
        color: color || product.color || '',
        ownerEmail: product.ownerEmail || '',
        name: defaultAddress?.Name || '',
        houseNo: defaultAddress?.HouseNo || '',
        street: defaultAddress?.Street || '',
        village: defaultAddress?.VillageandTwonship || '',
        city: defaultAddress?.City || '',
        district: defaultAddress?.District || '',
        state: defaultAddress?.State || '',
        country: defaultAddress?.Country || 'India',
        phone1: defaultAddress?.Phone1 || user.mobile,
        phone2: defaultAddress?.Phone2 || '',
        pincode: defaultAddress?.Pincode || '',
      });

      return this.getCart(user.mobile);
    },

    async incrementItem(mobileNo, cartId) {
      const { items } = await cartRepo.getCartItemsByMobile(mobileNo);
      const target = items.find((i) => i.CartId === cartId);
      if (!target) {
        throw new AppError('Cart item not found.', 404, 'CART_ITEM_NOT_FOUND');
      }

      // Guard SP_UpdateCartQuantity bug: SP filters by MobileNo + ProductId (no Size filter)
      const sameProductRows = items.filter((i) => i.ProductId === target.ProductId);
      if (sameProductRows.length > 1) {
        throw new NotImplementedFeatureError(
          'Increment cart quantity with multiple sizes',
          'SP_UpdateCartQuantity updates by MobileNo + ProductId without filtering Size or CartId.'
        );
      }

      await cartRepo.incrementCartItemByProduct(mobileNo, target.ProductId);
      return this.getCart(mobileNo);
    },

    async updateQuantityUnsupported() {
      throw new NotImplementedFeatureError(
        'Decrement or set exact cart item quantity',
        'Only +1 increment (SP_UpdateCartQuantity) and delete (SP_DeleteCartItem) exist in __________02PhilowinsCart.'
      );
    },

    async removeItem(mobileNo, cartId) {
      const { items } = await cartRepo.getCartItemsByMobile(mobileNo);
      const owned = items.find((i) => i.CartId === cartId);
      if (!owned) {
        throw new AppError('Cart item not found for this customer.', 404, 'CART_ITEM_NOT_FOUND');
      }
      const rowsAffected = await cartRepo.deleteCartItemById(cartId);
      if (!rowsAffected) {
        throw new AppError('Unable to delete cart item.', 404, 'CART_ITEM_NOT_FOUND');
      }
      return this.getCart(mobileNo);
    },
  };
}

module.exports = {
  normalizeCartRow,
  createCartService,
  cartService: createCartService(),
};
