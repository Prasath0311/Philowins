const crypto = require('crypto');
const env = require('../config/env');
const { AppError } = require('../utils/errors');
const { buildProductImagePath } = require('../utils/imageMime');
const { formatPaymentDisplayStatus } = require('../utils/paymentDisplay');
const cartRepository = require('../repositories/cart.repository');
const customerRepository = require('../repositories/customer.repository');
const ordersRepository = require('../repositories/orders.repository');
const { productsService } = require('./products.service');
const paymentService = require('./payment.service');

function buildOrderImageUrl(categoryId) {
  return buildProductImagePath(categoryId, 1);
}

function normalizeOrderRow(row) {
  const qty = Number.parseInt(row.ProductQuantity || '0', 10) || 0;
  return {
    id: row.Id,
    createdOn: row.CreatedOn,
    orderId: row.OrderId,
    productTitle: row.ProductTitle,
    categoryId: row.ProductId,
    size: row.ProductSize,
    color: row.ProductColor,
    quantity: qty,
    productGrouping: row.ProductedIDGrouping || '',
    totalQuantity:
      row.ProductTotalQuantity !== undefined && row.ProductTotalQuantity !== null
        ? String(row.ProductTotalQuantity)
        : String(qty),
    customerName: row.CustomerName || '',
    customerEmail: row.CustomerEmail || '',
    customerPhone: row.CustomerPhone || '',
    ownerEmail: row.ProductOwnerEmailId || '',
    amount: Number(row.Amount || 0),
    paymentMode: row.PaymentMode,
    paymentStatus: row.PaymentStatus,
    paymentDisplayStatus: formatPaymentDisplayStatus(row.PaymentStatus, row.PaymentMode),
    message: row.Message,
    totalDeliveryCharges: Number(row.TotalDeliveryCharges || 0),
    totalAmount: Number(row.TotalAmount || 0),
    packingStatus: row.PackingStatus || '',
    packingDate: row.PackingDate || null,
    orderVerification: row.OrderVerification || null,
    orderSendDate: row.OrderSendDate || null,
    deliveryAddress: {
      name: row.DeliveryCustomerName || row.DeliveryName || '',
      houseNo: row.DeliveryCustomerHouseNo || row.HouseNo || '',
      city: row.DeliveryCustomerCity || row.City || '',
      district: row.DeliveryCustomerDistrictname || row.District || '',
      state: row.DeliveryCustomerdeliveryState || row.State || '',
      country: row.DeliveryCustomerdeliveryCountry || row.Country || '',
      pincode: row.DeliveryCustomerpincode || row.Pincode || '',
    },
    imageUrl: row.ProductId ? buildOrderImageUrl(row.ProductId) : null,
  };
}

function createOrdersService({
  ordersRepo = ordersRepository,
  cartRepo = cartRepository,
  custRepo = customerRepository,
  prodService = productsService,
  payService = paymentService,
} = {}) {
  return {
    async checkout(user, { paymentMode }) {
      const [{ items }, defaultAddress] = await Promise.all([
        cartRepo.getCartItemsByMobile(user.mobile),
        custRepo.getDefaultAddressByMobile(user.mobile),
      ]);

      if (!items.length) {
        throw new AppError('Your cart is empty.', 400, 'EMPTY_CART');
      }
      if (!defaultAddress) {
        throw new AppError(
          'Please add a default delivery address before checkout.',
          400,
          'MISSING_DEFAULT_ADDRESS'
        );
      }

      const verifiedLines = [];
      let subtotal = 0;
      let totalQty = 0;

      for (const item of items) {
        const product = await prodService.getProductDetail(item.ProductId);
        const qty = Number.parseInt(String(item.Quantity || '1'), 10) || 1;
        const sizeCode = String(item.Size || 'STD').trim().toUpperCase();

        if (product.segment === 'electronics') {
          if (product.totalStock < qty) {
            throw new AppError(`${product.productName} does not have enough stock.`, 400, 'OUT_OF_STOCK');
          }
        } else {
          const sizeStock = product.sizes.find((s) => s.size === sizeCode);
          if (!sizeStock || sizeStock.stock < qty) {
            throw new AppError(
              `${product.productName} (size ${sizeCode}) only has ${sizeStock?.stock || 0} left.`,
              400,
              'OUT_OF_STOCK'
            );
          }
        }

        const lineAmount = Number(product.finalPrice) * qty;
        subtotal += lineAmount;
        totalQty += qty;

        verifiedLines.push({
          cartItem: item,
          product,
          qty,
          sizeCode,
          lineAmount,
        });
      }

      const deliveryCharges =
        subtotal >= env.payment.freeDeliveryThreshold ? 0 : env.payment.deliveryFeeFlat;
      const grandTotal = Number((subtotal + deliveryCharges).toFixed(2));
      const orderId = `ORD${Date.now()}${crypto.randomInt(100, 999)}`;
      const grouping = verifiedLines.map((l) => l.product.categoryId).join(',');

      const tvpRows = verifiedLines.map((line) => ({
        OrderId: orderId,
        ProductTitle: line.product.productName,
        ProductId: line.product.categoryId,
        ProductSize: line.sizeCode,
        ProductColor: line.cartItem.Color || line.product.color || '',
        ProductQuantity: String(line.qty),
        ProductedIDGrouping: grouping,
        ProductTotalQuantity: String(totalQty),
        CustomerName: defaultAddress.Name || '',
        CustomerEmail: user.email || defaultAddress.UserEmailid || '',
        CustomerPhone: user.mobile,
        Amount: line.lineAmount,
        PaymentMode: paymentMode,
        PaymentStatus: 'Pending',
        Message: paymentMode === 'cash' ? 'Awaiting COD confirmation' : 'Payment initiated',
        TotalDeliveryCharges: String(deliveryCharges),
        TotalAmount: String(grandTotal),
        ProductOwnerEmailId: line.product.ownerEmail || line.cartItem.ProductOwnerEmaiid || '',
        DeliveryCustomerName: defaultAddress.Name || '',
        DeliveryCustomerHouseNo: defaultAddress.HouseNo || '',
        DeliveryCustomerCity: defaultAddress.City || '',
        DeliveryCustomerDistrictname: defaultAddress.District || '',
        DeliveryCustomerdeliveryState: defaultAddress.State || '',
        DeliveryCustomerdeliveryCountry: defaultAddress.Country || '',
        DeliveryCustomerpincode: defaultAddress.Pincode || '',
      }));

      await ordersRepo.insertOrderConfirmationTvp(tvpRows);

      const session = payService.createPaymentSession({
        orderId,
        totalAmount: grandTotal,
        paymentMode,
      });

      return {
        orderId,
        subtotal,
        deliveryCharges,
        totalAmount: grandTotal,
        paymentMode,
        paymentStatus: 'Pending',
        itemCount: tvpRows.length,
        paymentSession: session,
      };
    },

    async confirmPayment(user, orderId, { paymentMode, message, signature }) {
      const existingRows = await ordersRepo.getCustomerOrderDetailByOrderId(orderId, user.mobile);
      if (!existingRows.length) {
        throw new AppError('Order not found for this customer.', 404, 'ORDER_NOT_FOUND');
      }

      const alreadyPaid = existingRows.every(
        (r) => String(r.PaymentStatus || '').toUpperCase() === 'PAID'
      );
      if (alreadyPaid) {
        return {
          orderId,
          paymentStatus: 'PAID',
          paymentDisplayStatus: formatPaymentDisplayStatus('PAID', paymentMode),
          alreadyConfirmed: true,
        };
      }

      const { resolvedStatus } = payService.verifyPaymentConfirmation({
        orderId,
        paymentMode,
        signature,
      });

      await ordersRepo.updateOrderPaymentTvp({
        orderId,
        paymentMode,
        paymentStatus: resolvedStatus,
        message: message || 'Order Confirmed',
      });

      const paidItems = await ordersRepo.getConfirmedOrderItemsForStock(orderId);
      const stockWarnings = [];

      for (const item of paidItems) {
        const emailToClear = item.CustomerEmail || user.email || '';
        if (emailToClear) {
          await ordersRepo.markCartPaidAfterCheckout(emailToClear, item.ProductId);
        }

        if (String(item.ProductId || '').toUpperCase().startsWith('EPID')) {
          stockWarnings.push({
            categoryId: item.ProductId,
            reason: 'No Electronics stock decrement SP exists in __________04PhilowinsElectronics.',
          });
        } else {
          await ordersRepo.decrementApparelStockAfterPayment(
            item.ProductId,
            item.ProductSize,
            item.ProductQuantity
          );
        }
      }

      return {
        orderId,
        paymentStatus: resolvedStatus,
        paymentDisplayStatus: formatPaymentDisplayStatus(resolvedStatus, paymentMode),
        confirmedItems: paidItems.length,
        ...(stockWarnings.length ? { stockWarnings } : {}),
      };
    },

    async listPaidOrders(mobileNo, pageIndex, pageSize, filters = {}) {
      const { rows, totalRecords } = await ordersRepo.getCustomerPaidOrdersPaged(
        mobileNo,
        pageIndex,
        pageSize,
        filters
      );
      const items = rows.map(normalizeOrderRow);
      if (ordersRepo === ordersRepository) {
        prodService.prewarmSlotOneImages?.(items.map((i) => i.categoryId));
      }
      return {
        status: filters.status || 'all',
        date: filters.date || null,
        search: filters.search || null,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items,
      };
    },

    async listAllOrders(mobileNo) {
      const rows = await ordersRepo.getAllCustomerOrders(mobileNo);
      return { items: rows.map(normalizeOrderRow) };
    },

    async getOrderDetail(orderId, mobileNo) {
      const rows = await ordersRepo.getCustomerOrderDetailByOrderId(orderId, mobileNo);
      if (!rows.length) {
        throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
      }
      return {
        orderId,
        items: rows.map(normalizeOrderRow),
      };
    },
  };
}

module.exports = {
  normalizeOrderRow,
  createOrdersService,
  ordersService: createOrdersService(),
};
