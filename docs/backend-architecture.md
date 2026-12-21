# Backend Architecture (`philowins-backend`)

## 1. Modular Project Structure

```text
philowins-backend/
├── src/
│   ├── config/
│   │   ├── env.js
│   │   ├── swagger.js
│   │   ├── homePromotions.js            # Curated banners & bento badges (external to DB; MI-04)
│   │   └── database/
│   │       ├── index.js                 # Pool registry, health checks, graceful shutdown
│   │       ├── mainDatabase.js          # Pool -> __________01Philowins
│   │       ├── cartDatabase.js          # Pool -> __________02PhilowinsCart
│   │       ├── loggerDatabase.js        # Pool -> __________03PhilowinsLogger
│   │       └── electronicsDatabase.js   # Pool -> __________04PhilowinsElectronics
│   ├── routes/
│   ├── controllers/
│   ├── services/                        # Business orchestration, bug compensations, OTP/Payment adapters
│   ├── repositories/                    # Strictly typed SP & TVP wrappers per database
│   ├── middleware/
│   │   ├── auth.middleware.js           # JWT verification + role guards (customer | seller)
│   │   ├── validate.middleware.js       # Zod schema validation enforcing SQL column lengths
│   │   ├── rateLimit.middleware.js      # Auth, OTP, search, and general rate limits
│   │   └── error.middleware.js          # Safe error handling + structured logging
│   ├── validators/
│   ├── utils/
│   │   ├── categoryPrefix.js            # WPID/MPID/FKPID/MKPID/EPID prefix routing
│   │   ├── imageMime.js                 # Magic-byte JPEG/PNG detection from VARBINARY
│   │   ├── jwt.js
│   │   └── logger.js
│   └── app.js
├── tests/
├── .env                                 # Local development only (not committed)
├── .env.example                         # Safe template with no real credentials
├── package.json
└── server.js
```

## 2. Four-Database `mssql` Pool & Authentication Design

- **Four Independent Connection Pools:**
  - `mainPool` -> `DB_DATABASE_MAIN` (`__________01Philowins`)
  - `cartPool` -> `DB_DATABASE_CART` (`__________02PhilowinsCart`)
  - `loggerPool` -> `DB_DATABASE_LOGGER` (`__________03PhilowinsLogger`)
  - `electronicsPool` -> `DB_DATABASE_ELECTRONICS` (`__________04PhilowinsElectronics`)
- **Windows vs. SQL Authentication (`DB_AUTH_TYPE`):**
  - Default `mssql` uses pure-JS `tedious`, which requires NTLM credentials for Windows auth. When `DB_AUTH_TYPE=windows` and no NTLM username/password are set, `database/index.js` uses `mssql/msnodesqlv8` with ODBC Integrated Security (`Trusted_Connection=yes`).
  - When `DB_AUTH_TYPE=sql`, `database/index.js` uses `mssql` (`tedious`) and **fails fast on startup** if `DB_USER` or `DB_PASSWORD` is empty.
- **Database Preservation & Safety Rules:**
  - Strictly parameterized `.input(...)` and `.execute(spName)` calls; no dynamic SQL or SP names accepted from API requests.
  - Because `ELMAH_ErrorLogger.TimeUtc` and `AllXml` are `varchar(1) NOT NULL`, errors are written to structured Pino/console logs instead of triggering truncation errors in `SP_InsertErrorLog`.
  - No write operations execute unapproved DDL/DML or invent replacement stored procedures.
  - List endpoints return `/api/v1/products/:categoryId/images/:slot` HTTP URLs backed by raw `VARBINARY` reads + magic-byte MIME detection (`image/jpeg` / `image/png`) rather than heavy inline Base64 JSON blobs.

## 3. Authentication & Password Handling

- Preserves existing SQL password formats untouched:
  - **Customer (`AccountforCustomer.Password varchar(13)`):** Constant-time verification in Node.js (`SP_SignInAccountForCustomer`), rejecting inputs > 13 chars during registration/reset.
  - **Seller (`AccountforSeller.Password varchar(64)` `SHA2_256`):** SQL-side verification via `SP_Sellerlogin` PLUS an explicit `ActiveStatus = 'ACTIVE'` check in Node.js (compensating for `SP_Sellerlogin` omitting `ActiveStatus`).
- **Website-Missing Adapters (`MI-02`, `MI-03`, `MI-04`):**
  - `otpService.js`: Pluggable OTP generator & short-lived challenge signer supporting `OTP_DELIVERY_MODE=console|webhook` (never hardcodes SMS credentials).
  - `paymentService.js`: Supports COD (`cash`) end-to-end and a pluggable `PAYMENT_PROVIDER=stub|webhook` interface for online payment sessions until merchant gateway keys are supplied.
