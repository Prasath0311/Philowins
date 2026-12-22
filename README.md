# Philowins Mobile + Backend Platform

Multi-vendor eCommerce platform integrating React Native (Expo + TypeScript) and Node.js (Express + `mssql`) against Philowins' existing 4-database Microsoft SQL Server infrastructure (`LAPTOP-DMU6JRKC`), strictly preserving all existing database structures and business logic.

## Repository Structure

- `docs/` — Read-only SQL Server audit, stored procedure inventory, cross-database map, business module mapping, API specification, backend & mobile architectures, missing-information register, and database requirements workbook.
- `philowins-backend/` — Modular Node.js + Express REST API integrating the 4 existing SQL Server databases (`__________01Philowins`, `__________02PhilowinsCart`, `__________03PhilowinsLogger`, `__________04PhilowinsElectronics`).
- `philowins-mobile/` — React Native (Expo + TypeScript) Customer application supporting Buyer login, Philowins charcoal/gold storefront, product detail, cart, address prompt, checkout, and order tracking.
- `philowins-seller-mobile/` — Dedicated React Native (Expo + TypeScript) Seller application sharing the same `philowins-backend` REST API for seller authentication, dashboard KPIs, catalog/image uploads, and incoming order monitoring.
- `philowins-admin-web/` — React + Vite + TypeScript Admin Central web console sharing `philowins-backend` for marketplace monitoring, seller/product/order/customer views, rules, and reports.

## Strict Database Protection Notice

- **Zero DDL / Schema Modifications:** No tables, columns, primary keys, indexes, constraints, or stored procedures were created or altered.
- **`PhilowinsDB` (DB ID 5)** is completely empty and is NOT used by any module.
- Website source code was not provided; external dependencies (OTP SMS/email provider, online payment gateway webhook/session keys, shipping charge matrix, and curated homepage banners) are cleanly isolated behind environment-driven adapters and configuration.
