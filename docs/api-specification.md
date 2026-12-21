# Philowins REST API Specification

Base URL: `/api/v1` | Interactive Docs: `/api-docs`

> **Status Legend:** `READY` (direct safe SP) · `WRAPPED` (existing SP + backend validation/bug guard) · `READ-ONLY FALLBACK` (parameterized read-only `SELECT` on verified table) · `501 BLOCKED` (no supporting SP without DB modification approval)

## 1. System & Capabilities (`/api/v1`)

- `GET /health` — Verifies connectivity (`SELECT 1`) across all 4 existing databases (`main`, `cart`, `logger`, `electronics`).
- `GET /meta/capabilities` — Reports read-only database preservation flags so the mobile app gracefully adapts to unsupported write operations (Wishlist, Super Admin, etc.).

## 2. Authentication (`/api/v1/auth`)

| Method & Endpoint | DB & Existing SP(s) | Request / Query | Auth | Notes & Error Handling |
|---|---|---|---|---|
| `POST /auth/customer/register` | `01`: `SP_PhilowinscheckMobilexistance`, `SP_PhilowinscheckEmailexistance`, `SP_CreateAccountForCustomer` | `{ email, mobile, password }` (`email<=30`, `mobile<=15`, `password<=13`) | Public | `201 Created`; returns `409` if mobile/email exists, `400` if `password.length > 13`. |
| `POST /auth/customer/verify-otp` | `01`: `SP_VerifyOTPForCustomer` | `{ email, mobile, otp }` | Public | `200 OK`; checks `rowsAffected` (`400` on invalid/unmatched OTP). |
| `POST /auth/customer/login` | `01`: `SP_SignInAccountForCustomer`, `SP_GetEmailByMobile` | `{ mobile, password }` | Public | `200 OK` `{ token, user }`; constant-time check against active `varchar(13)` password. |
| `POST /auth/customer/otp/request` | `01`: `SP_UpdateOTPusingMobileNumber` | `{ mobile }` (`<=10`) | Public | Generates 6-digit OTP challenge; guards SP overwrite behavior via verified OTP state. |
| `POST /auth/customer/password/reset` | `01`: `SP_UpdatePassword` | `{ mobile, otp, newPassword }` (`<=13`) | Public | `200 OK`; checks `Message` result. |
| `POST /auth/seller/register` | `01`: `SP_PhilowinsSellercheckMobilexistance`, `SP_PhilowinsSellercheckEmailexistance`, `SP_CreateAccountForSeller` | `{ userName, email, mobile, password, confirmPassword }` | Public | `201 Created`; validates `email <= 20` when calling legacy check SP (`AccountforSeller.Emailid` checked cleanly). |
| `POST /auth/seller/verify-otp` | `01`: `SP_VerifyOTPForSeller` | `{ email, mobile, otp }` | Public | `200 OK`; verifies `rowsAffected`. |
| `POST /auth/seller/login` | `01`: `SP_Sellerlogin`, `PhilowinsDB.USP_GetSellerEmailandMobileno` + read-only `ActiveStatus` check | `{ email, password }` | Public | `200 OK` `{ token, user }`; enforces `ActiveStatus === 'ACTIVE'`. |
| `POST /auth/seller/password/reset` | `01`: `SP_UpdatePasswordforSeller` | `{ mobile, otp, newPassword }` | Public | `200 OK`; hashes via `SHA2_256` inside SQL Server. |
| `GET /auth/me` | JWT claims + DB profile lookup | - | Bearer JWT | Returns current authenticated `customer` or `seller`. |

## 3. Customer Profile & Addresses (`/api/v1/customer`)

| Method & Endpoint | DB & Existing SP(s) | Inputs | Auth | Notes |
|---|---|---|---|---|
| `GET /customer/profile` | `01`: `SP_GetEmailByMobile`<br>`02`: `SP_GetDeliveryDefaultAddresstoCart` | JWT `mobile` | Customer | Returns `{ mobile, email, name, defaultAddress }`. |
| `GET /customer/addresses` | `02`: `SP_GetDeliveryAddress` | JWT `mobile` | Customer | Lists all saved addresses (`CustomersDeliveryAddress`). |
| `GET /customer/addresses/default` | `02`: `SP_GetDeliveryDefaultAddresstoCart` | JWT `mobile` | Customer | Returns default delivery address. |
| `POST /customer/addresses` | `02`: `SP_InsertDeliveryAddress` | `{ name, houseNo, street, village, city, district, state, country, phone1, phone2, pincode, isDefault }` | Customer | Enforces strict SQL column max-lengths (`houseNo<=10`, `street/village/city/district/state<=20`, `country/pincode<=10`, `name<=30`). |
| `PUT/DELETE/PATCH /customer/addresses/:id` | *(No SP in DB02)* | - | Customer | Returns `501 FEATURE_REQUIRES_DB_SP_APPROVAL` (strict DB protection). |

## 4. Products, Categories, Search & Reviews (`/api/v1/products`)

| Method & Endpoint | DB & Existing SP(s) | Inputs | Auth | Notes |
|---|---|---|---|---|
| `GET /products/home` | `01`: Header & repeater SPs (`Womens`, `Mens`, `FemaleKids`, `MaleKids`)<br>`04`: `SP_GetElecronicsProductsWithImagesforRepeaterUsingDifferentProduct`<br>`02` + `01`: optional browse history | Optional Bearer JWT | Public / Optional JWT | Returns hero banners, promo strips, 2x2 bento cards, balanced electronics cards, 4 gender carousels, and trust badges with lightweight `/images/:slot` URLs. |
| `GET /products/categories/:segment` | `01`: `SP_*CategoryPage_GetData_and_Pagination`<br>`04`: `SP_ElectronicsCategoryPage_GetData_and_Pagination` | `segment` (`womens\|mens\|girls\|boys\|electronics`), `categoryName`, `gender`, `page`, `pageSize` | Public | Paged items + `totalRecords` + image URLs. |
| `GET /products/by-type/:segment` | `01`: `SP_ProductPage_ProductGet*`<br>`04`: `SP_ProductPage_ProductGetElectronicsProductsWithImagesforRepeater` | `segment`, `productName`, `page`, `pageSize` | Public | Normalized name / list pagination. |
| `GET /products/search` | `01`: `usp_Ecommerce_DeepSearch` (NEVER `_Copy`)<br>`04`: `usp_Electronics_DeepSearch` | `q`, `segment` (`all\|apparel\|electronics`) | Public | Cross-DB search merging active apparel & electronics products. |
| `GET /products/lookups/:type` | `01`: Whitelisted lookup tables (`READ-ONLY FALLBACK`) | `type` (`color\|material\|fittype\|length\|neckstyle\|pattern\|sleevetype\|style\|closuretype\|categories-*`) | Public | Strictly whitelisted table `SELECT` only (no dynamic table input concatenated). |
| `GET /products/browse-history` | `02`: `usp_GetBrowseHistoryCategoryIDs`<br>`01`: `usp_GetProductByCategoryID` (TVP)<br>`04`: `SP_GetElectronicsProductsByCategory` | JWT `mobile` | Customer | Bypasses broken `usp_GetBrowseHistoryProducts_Dynamic`. |
| `POST /products/browse-history` | `02`: `sp_InsertProductViewHistory` | `{ categoryId }` (validated prefix regex) | Customer | Prevents malformed strings from entering `ProductViewHistory`. |
| `GET /products/:categoryId` | Prefix-routed (`WPID`, `MPID`, `FKPID`, `MKPID`, `EPID`) -> `SP_Get*ProductsByCategory` | `categoryId` | Public | Unified normalized product schema + size stock map + image slot URLs. |
| `GET /products/:categoryId/images/:slot` | `01`: `SP_GetCartImage` / `SP_Get*ProductsByCategory`<br>`04`: `SP_GetElecronicsImage` / `SP_GetElectronicsProductsByCategory` | `categoryId`, `slot` (`1..5`) | Public | Streams binary image with detected MIME (`image/jpeg` / `image/png`) + `Cache-Control`. |
| `GET /products/:categoryId/reviews` | `01`: `ProductRatings` (`READ-ONLY FALLBACK`) | `categoryId`, `page`, `pageSize` | Public | Returns average rating, count, and review items. |
| `POST /products/:categoryId/reviews` | *(Blocked: `usp_InsertProductRating` `@ProductId INT` type mismatch)* | - | Customer | Returns `501 FEATURE_REQUIRES_DB_SP_APPROVAL` for non-numeric `WPID*` IDs. |

## 5. Shopping Cart (`/api/v1/cart`)

| Method & Endpoint | DB & Existing SP(s) | Inputs | Auth | Notes |
|---|---|---|---|---|
| `GET /cart` | `02`: `SP_GetCartItemsByUser` | JWT `mobile` | Customer | Returns normalized cart lines, size/color, image URLs, and `grandTotal`. |
| `GET /cart/count` | `02`: `SP_GetCartItemCountByMobile`, `SP_GetTotalQuantityinCart` | JWT `mobile` | Customer | Returns `{ itemCount, totalQuantity }`. |
| `POST /cart/items` | `01`/`04`: product & stock verification<br>`02`: `SP_CheckProductInCart`, `SP_GetDeliveryDefaultAddresstoCart`, `SP_InsertCart` | `{ categoryId, size, quantity, color }` | Customer | Verifies product exists & size stock > 0, checks duplicate `(ProductId, MobileNo, Size)`, inserts cart line. |
| `PATCH /cart/items/:cartId/increment` | `02`: `SP_UpdateCartQuantity` | `cartId` | Customer | Verifies ownership & single unpaid `(MobileNo, ProductId)` row before calling `+1` SP; multi-size conflicts return `409` pending SP approval. |
| `PATCH /cart/items/:cartId` | *(No decrement/exact-set SP exists)* | - | Customer | Returns `501 FEATURE_REQUIRES_DB_SP_APPROVAL`. |
| `DELETE /cart/items/:cartId` | `02`: `SP_DeleteCartItem` | `cartId` | Customer | Verifies `CartId` belongs to JWT `mobile` before deleting! |

## 6. Checkout & Orders (`/api/v1/orders`)

| Method & Endpoint | DB & Existing SP(s) | Inputs | Auth | Notes |
|---|---|---|---|---|
| `POST /orders/checkout` | `02`: `SP_GetCartItemsByUser`, `SP_GetDeliveryDefaultAddresstoCart`, `SP_InsertOrderPaymentConfirmation_TVP` (`OrderProductType` TVP) | `{ paymentMode }` (`cash` \| `UPI` \| `UPI_CREDIT_CARD`) | Customer | Builds grouped order rows in `OrderPaymentsConfirmation`; validates stock per item (`SP_Get*ProductsByCategory`). |
| `POST /orders/:orderId/payment/confirm` | `02`: `SP_UpdatePayment` (`OrderPaymentUpdateType` TVP), `SP_GetOrderPaymentByProductId`, `SP_UpdateCartforallCustomersAfterPayment`<br>`01`: `SP_UpdateStockAfterPayment` | `{ paymentMode, paymentStatus, message }` | Customer | Verifies ownership (`CustomerPhone === jwt.mobile`), updates payment, clears cart lines, and decrements apparel stock (`EPID*` stock untouched and flagged). |
| `GET /orders` | `02`: `SP_GetUserPaidOrdersHistory_Paged` | `pageIndex`, `pageSize` | Customer | Paged paid orders + delivery address. |
| `GET /orders/all` | `02`: `SP_GetPaymentsConfirmationOrdersByCustomerPhone` | JWT `mobile` | Customer | All customer orders ordered newest first. |
| `GET /orders/:orderId` | `02`: `OrderPaymentsConfirmation` (`READ-ONLY FALLBACK`) | `orderId` | Customer | Filtered by `OrderId` + `CustomerPhone === jwt.mobile`. |

## 7. Seller Portal (`/api/v1/seller`)

| Method & Endpoint | DB & Existing SP(s) | Inputs | Auth | Notes |
|---|---|---|---|---|
| `GET /seller/dashboard` | `02`: `usp_GetDashboardSummary_ByDate_forSeller`, `usp_GetTotalSales_ByOwner`, `usp_GetDailySales_ByOwner`, `usp_GetPaidOrderCount`, `usp_GetPendingOrderCount`, `usp_GetTodayPaidOrderCount`, `usp_GetTodayOrderProductCount`, `usp_GetPendingOrdersNotPackedCount_ByOwner`, `PhilowinsCart.SP_GetOrderStatusSummaryforCreatingChart`<br>`01`: `SP_GetActiveProductCountsforSeller`<br>`04`: `SP_ElectronicsProducts_PagingFast_SellerPoint` | `date` (`YYYY-MM-DD`) | Seller | Compensates for swapped `@Male`/`@MaleKids` in `SP_GetActiveProductCountsforSeller` and includes Electronics count. |
| `GET /seller/products` | `01`: `SP_BindGridView*ProductsWithImagesforSeller` / `SP_*_PagingFast_SellerPoint`<br>`04`: `SP_ElectronicsProducts_PagingFast_SellerPoint` | `segment` (`womens\|mens\|girls\|boys\|electronics`), `pageIndex`, `pageSize` | Seller | Uses `req.user.email` as `@OwnerEmailId`. |
| `POST /seller/products` | `01`: `SP_GetNextCategoryIDfor*`, `SP_InsertProductfor*`, `InsertCategoryIDFor*Image`<br>`04`: `SP_GetNextCategoryIDforElectronics`, `usp_InsertElectronicsProduct`, `usp_InsertElecronicsProductImagesdata` | `segment` + validated product payload | Seller | Auto-generates next `CategoryID`, forces `OwnerEmailId` from JWT, enforces `ProductName<=50` (apparel) / `OwnerEmailID<=25` (electronics) SP limits. |
| `PUT /seller/products/:categoryId/images/:slot` | `01`: `SP_InsertImagesfor*`<br>`04`: `SP_InsertImagesforElectronics` | Multipart image (`<=2MB`), `slot` (`1..5`) | Seller | Verifies product belongs to seller before upload; restricts `slot` strictly to integer `1..5`. |
| `PUT/DELETE /seller/products/:categoryId` | *(No single-product edit/deactivate SP exists)* | - | Seller | Returns `501 FEATURE_REQUIRES_DB_SP_APPROVAL`. |
| `GET /seller/orders` | `02`: `SP_GetPaidOrdersByOwner_Paged`, `SP_GetOrderPaymentConfirmation_Paged`, `SP_GetPendingOrderPaymentConfirmation_Paged`, `SP_GetOrderPackedPendingConfirmation_Paged` | `filter` (`all_paid\|confirmed\|pending\|not_packed`), `pageIndex`, `pageSize` | Seller | Uses `req.user.email` strictly from JWT. |
| `PATCH /seller/orders/:orderId/fulfillment` | *(No fulfillment update SP exists)* | - | Seller | Returns `501 FEATURE_REQUIRES_DB_SP_APPROVAL`. |
