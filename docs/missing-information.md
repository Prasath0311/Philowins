# Missing Information & Technical Limitations Register

This document records verified database defects, missing database operations, and unverified external website dependencies (`MI-01`–`MI-10`) discovered during read-only inspection when existing website source code was unavailable. All four SQL Server databases remain **100% unmodified**.

## 1. Missing Information (Website Source Code Not Provided)

| ID | Category | Missing Information | Impact & How Backend/Mobile Handles It Safely |
|---|---|---|---|
| **MI-01** | Website Source Code | Existing ASP.NET / web source code was not provided in the workspace. | All DB integration is grounded directly in SQL metadata and SP definitions; external services are isolated behind config adapters. |
| **MI-02** | Payment Gateway | Merchant gateway provider (`Orders.PaymentSessionId` suggests session checkout such as Cashfree, while `OrderPaymentsConfirmation` records `UPI`, `UPI_CREDIT_CARD`, `cash`), webhook secrets, and refund logic are unknown. | Backend implements COD (`cash`) and a configurable payment webhook/stub confirmation endpoint backed by `SP_InsertOrderPaymentConfirmation_TVP` + `SP_UpdatePayment`. |
| **MI-03** | OTP Delivery | SMS/Email provider credentials and OTP expiry rules are unknown (`AccountforCustomer`/`AccountforSeller` have no expiry timestamp column). | Backend implements `otpService.js` (`OTP_DELIVERY_MODE=console|webhook`) + stateless expiry/cooldown tracking in memory without inventing real credentials. |
| **MI-04** | Banners & Promotions | No banner, hero carousel, or discount badge CMS table exists in DB01–DB04. | Backend serves `src/config/homePromotions.js` combined with real live products/images from DB01 & DB04. |
| **MI-05** | Customer Name / Profile | `AccountforCustomer` contains email/mobile/password/OTP/active flags only — no full name column. | Customer profile derives `name` from the customer's default delivery address (`CustomersDeliveryAddress.Name`). |
| **MI-06** | Wishlist | No Wishlist table or SP exists in any of the 4 databases. | Excluded cleanly and reported via `/api/v1/meta/capabilities` (`501`). |
| **MI-07** | Super Admin | Zero admin tables, roles, category management SPs, or seller approval flags exist in any DB. | Excluded from initial build per non-invention rules. |
| **MI-08** | Missing Write SPs | No SPs exist for: edit/delete/default address, cart decrement or exact qty edit (`SP_UpdateCartQuantity` is `+1` without `Size`/`PaymentStatus`), order packing/dispatch status updates, edit/deactivate single product, or `EPID*` stock decrement after payment. | Unsupported mutation routes return `501 FEATURE_REQUIRES_DB_SP_APPROVAL`; mobile UI clearly indicates operations pending DB SP approval without performing unapproved DB mutations. |
| **MI-09** | Logger Table Truncation | `__________03PhilowinsLogger.dbo.ELMAH_ErrorLogger` defines `TimeUtc` and `AllXml` as `varchar(1) NOT NULL`, causing `SP_InsertErrorLog` to fail on normal error payloads. | Backend maintains the Logger DB connection pool for health checks and writes structured error logs via Pino (`logger.js`) without triggering SQL truncation errors. |
| **MI-10** | Shipping & Tax Rules | `OrderPaymentsConfirmation.TotalDeliveryCharges` exists, but no shipping fee table, pincode rule, or tax rate table exists in SQL. | Checkout accepts configurable `DELIVERY_FEE_FLAT` / free-shipping threshold env settings (`0` default or client-configured). |

## 2. Password Storage Limitation

- `AccountforCustomer.Password` is `varchar(13)` storing plaintext passwords (observed lengths 4–13).
- `AccountforSeller.Password` is `varchar(64)` storing unsalted `HASHBYTES('SHA2_256', @Password)` uppercase hex inside SQL Server (`SP_CreateAccountForSeller`, `SP_Sellerlogin`, `SP_UpdatePasswordforSeller`).
- `bcrypt` hashes (60 chars) are incompatible with `varchar(13)` and existing SQL SPs without an explicit database migration plan; the backend preserves existing formats and enforces strict input length caps in validation.
