# Philowins Admin Web Portal (React + Vite + TypeScript)

Marketplace Admin console backed by `philowins-backend` (port `5000`), integrating the existing Philowins SQL Server databases without modifying schemas.

## Key Modules

- **Overview & Marketplace:** Dashboard (`/dashboard`), Seller Management (`/seller-management`), Product Management (`/product-management`), Category Management (`/category-management`)
- **Operations:** Order Management (`/order-management`), Customer Management (`/customer-management`)
- **Finance & Support:** Payments & Transactions (`/payments`), Seller Earnings & Commission (`/seller-earnings`), Settlements (`/seller-settlements`), Returns & Refunds (`/returns-refunds`)
- **Growth & Rules:** Offers & Promotions (`/offers-promotions`), Reports & Analytics (`/reports-analytics`), Admin Profile & Roles (`/admin-profile`), Notifications (`/notifications`), Marketplace Rules (`/marketplace-rules`), Activity Feed (`/activity-feed`)

## Setup

Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` (or `ADMIN_PASSWORD_HASH`) in `philowins-backend/.env`, then:

```bash
cd philowins-admin-web
cp .env.example .env     # sets VITE_API_URL=http://localhost:5000/api/v1
npm install
npm run dev              # opens http://localhost:5173
npm run build            # tsc --noEmit && vite build
```
