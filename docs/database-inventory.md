# Phase 1A: Complete Database, Table & Column Inventory

> **Audit Method:** 100% read-only metadata extraction from SQL Server instance `LAPTOP-DMU6JRKC` (`Microsoft SQL Server 2025 RTM 17.0.1000.7`, Enterprise Developer Edition 64-bit, collation `SQL_Latin1_General_CP1_CI_AS`). No schemas or data rows were altered.

## 1. Server & Exact Database Metadata

| DB ID | Exact Database Name | Name Length | Compat Level | Collation | Tables | Views | Procs | UDFs | UDTs | FKs | Defaults | Indexes | Synonyms | Triggers |
|---:|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 6 | `__________01Philowins` | 21 | 130 | `SQL_Latin1_General_CP1_CI_AS` | 26 | 4 | 89 | 0 | 1 | 0 | 1 | 122 | 0 | 1 |
| 7 | `__________02PhilowinsCart` | 25 | 130 | `SQL_Latin1_General_CP1_CI_AS` | 5 | 0 | 42 | 0 | 2 | 0 | 13 | 23 | 8 | 0 |
| 8 | `__________03PhilowinsLogger` | 27 | 130 | `SQL_Latin1_General_CP1_CI_AS` | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 0 | 0 |
| 9 | `__________04PhilowinsElectronics` | 32 | 160 | `SQL_Latin1_General_CP1_CI_AS` | 2 | 0 | 12 | 0 | 0 | 0 | 0 | 9 | 0 | 0 |
| 5 | `PhilowinsDB` | 11 | 170 | `SQL_Latin1_General_CP1_CI_AS` | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

> [!NOTE]
> 1. All four application database prefixes contain **exactly 10 leading underscores** (`__________01Philowins`, `__________02PhilowinsCart`, `__________03PhilowinsLogger`, `__________04PhilowinsElectronics`).
> 2. `PhilowinsDB` (database_id=5) is verified **100% empty** (0 objects) and must NOT be used.
> 3. Confusingly, `__________01Philowins` defines a *schema* named `PhilowinsDB` containing 3 stored procedures; those belong inside `__________01Philowins`.
> 4. SQL Server Agent contains only the built-in `syspolicy_purge_history` job (no custom scheduled jobs exist for `SP_DeactivateProductsWithNoStock`).


---

## Database 01 – Main Storefront & Catalog: `__________01Philowins`

- **User Schemas:** `dbo`, `PhilowinsDB`, `codeguard`, `PhilowinsElectronics`

### Tables (26)

| Schema.Table | Approx Rows | Primary Key | Unique / Default Constraints | Total Indexes | Full-Text / Notes |
|---|---:|---|---|---:|---|
| `dbo.AccountforCustomer` | 12 | `Mobile, Emailid` | None | 3 | - |
| `dbo.AccountforSeller` | 3 | `Emailid, Mobile` | None | 2 | - |
| `dbo.Closuretype` | 13 | `id` | None | 1 | - |
| `dbo.Color` | 64 | `**NONE**` | None | 0 | **No PK** |
| `dbo.FitType` | 21 | `id` | None | 1 | - |
| `dbo.IMGforFemaleKidsProduct` | 43 | `id` | None | 10 | - |
| `dbo.IMGforMaleKidsProduct` | 11 | `id` | None | 9 | - |
| `dbo.IMGforMensProduct` | 63 | `id` | None | 9 | - |
| `dbo.IMGforWomensProduct` | 116 | `id` | None | 9 | - |
| `dbo.InsertProductListforFemaleKids` | 43 | `CategoryID` | None | 16 | FT: ProductName |
| `dbo.InsertProductListforMalesKids` | 11 | `CategoryID` | None | 17 | FT: ProductName |
| `dbo.InsertProductListforMens` | 62 | `CategoryID` | None | 13 | FT: CategoryName, ProductName, Material |
| `dbo.InsertProductListforWoMens` | 117 | `CategoryID` | None | 15 | FT: ProductName |
| `dbo.Length` | 15 | `id` | None | 1 | - |
| `dbo.Materials` | 21 | `id` | None | 1 | - |
| `dbo.Neckstyle` | 25 | `id` | None | 1 | - |
| `dbo.Pattern` | 22 | `id` | None | 1 | - |
| `dbo.ProductListforFemaleKids` | 66 | `id` | None | 1 | - |
| `dbo.ProductListforMale` | 164 | `id` | None | 1 | - |
| `dbo.ProductListforMaleKids` | 97 | `id` | None | 1 | - |
| `dbo.ProductListforwomens` | 63 | `id` | None | 1 | - |
| `dbo.ProductRatings` | 1828 | `Id` | DEF: `CreatedDate`=(getdate()) | 2 | - |
| `dbo.SearchKeywords` | 12 | `Keyword` | None | 1 | - |
| `dbo.SearchSynonyms` | 14 | `SearchWord` | None | 1 | - |
| `dbo.SleeveType` | 30 | `id` | None | 1 | - |
| `dbo.Style` | 19 | `id` | None | 1 | - |

### Structural Objects & Constraints

- **Foreign Keys:** 0 | **Check Constraints:** 0 | **User-Defined Functions:** 0 | **Scalar UDTs:** 0
- **User-Defined Table Types:**
  - `dbo.CategoryIDList` (1 cols): `CategoryID` varchar(20) (NOT NULL)
- **Triggers:**
  - `dbo.TR_ProductRatings_ReviewerCount` ON `ProductRatings` (AFTER INSERT, enabled): recalculates `ReviewerCount = COUNT(DISTINCT ReviewCustomerEmailid)` across `ProductRatings` by `ProductId`.
- **Views:**
  - `dbo.v_FemaleKids_TotalStock` (Indexed (`IX_v_Femalekids_PK`))
  - `dbo.v_MaleKids_TotalStock` (Indexed (`IX_v_Malekids_PK`))
  - `dbo.v_Mens_TotalStock` (Unindexed) **[DEFECT: casts stock sizes `AS varchar`, producing string concatenation instead of integer sum]**
  - `dbo.v_WoMens_TotalStock` (Indexed (`IX_v_WoMens_PK`))

### Columns by Table

<details><summary><code>dbo.AccountforCustomer</code> (9 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `Acc_CreateDate` | `varchar(50)` | YES | - |
| 3 | `Emailid` | `varchar(50)` | NO | - |
| 4 | `Mobile` | `varchar(50)` | NO | - |
| 5 | `OTP` | `varchar(10)` | YES | - |
| 6 | `ConfirmOTP` | `varchar(10)` | YES | - |
| 7 | `IsActive` | `varchar(10)` | YES | - |
| 8 | `OTPverified` | `varchar(50)` | YES | - |
| 9 | `Password` | `varchar(13)` | YES | - |

</details>

<details><summary><code>dbo.AccountforSeller</code> (10 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `Acc_CreatedDate` | `varchar(50)` | YES | - |
| 3 | `UserName` | `varchar(50)` | YES | - |
| 4 | `Emailid` | `varchar(50)` | NO | - |
| 5 | `Mobile` | `varchar(50)` | NO | - |
| 6 | `Password` | `varchar(64)` | YES | - |
| 7 | `ConfirmPassword` | `varchar(64)` | YES | - |
| 8 | `OTP` | `varchar(50)` | YES | - |
| 9 | `ConfirmOTP` | `varchar(50)` | YES | - |
| 10 | `ActiveStatus` | `varchar(50)` | YES | - |

</details>

<details><summary><code>dbo.Closuretype</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `PantClosuretype` | `varchar(50)` | YES | - |
| 3 | `Closuretypeid` | `varchar(10)` | YES | - |

</details>

<details><summary><code>dbo.Color</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `ColorName` | `varchar(50)` | YES | - |
| 3 | `ColorId` | `int` | YES | - |

</details>

<details><summary><code>dbo.FitType</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `FitType` | `varchar(30)` | YES | - |
| 3 | `Fittypeid` | `varchar(10)` | YES | - |

</details>

<details><summary><code>dbo.IMGforFemaleKidsProduct</code> (8 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryID` | `varchar(10)` | YES | - |
| 3 | `img1` | `varbinary(MAX)` | YES | - |
| 4 | `img2` | `varbinary(MAX)` | YES | - |
| 5 | `img3` | `varbinary(MAX)` | YES | - |
| 6 | `img4` | `varbinary(MAX)` | YES | - |
| 7 | `img5` | `varbinary(MAX)` | YES | - |
| 8 | `OwnerEmailId` | `varchar(30)` | YES | - |

</details>

<details><summary><code>dbo.IMGforMaleKidsProduct</code> (8 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryID` | `varchar(10)` | YES | - |
| 3 | `img1` | `varbinary(MAX)` | YES | - |
| 4 | `img2` | `varbinary(MAX)` | YES | - |
| 5 | `img3` | `varbinary(MAX)` | YES | - |
| 6 | `img4` | `varbinary(MAX)` | YES | - |
| 7 | `img5` | `varbinary(MAX)` | YES | - |
| 8 | `OwnerEmailId` | `varchar(30)` | YES | - |

</details>

<details><summary><code>dbo.IMGforMensProduct</code> (8 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryID` | `varchar(10)` | YES | - |
| 3 | `img1` | `varbinary(MAX)` | YES | - |
| 4 | `img2` | `varbinary(MAX)` | YES | - |
| 5 | `img3` | `varbinary(MAX)` | YES | - |
| 6 | `img4` | `varbinary(MAX)` | YES | - |
| 7 | `img5` | `varbinary(MAX)` | YES | - |
| 8 | `OwnerEmailId` | `varchar(30)` | YES | - |

</details>

<details><summary><code>dbo.IMGforWomensProduct</code> (8 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryID` | `varchar(10)` | YES | - |
| 3 | `img1` | `varbinary(MAX)` | YES | - |
| 4 | `img2` | `varbinary(MAX)` | YES | - |
| 5 | `img3` | `varbinary(MAX)` | YES | - |
| 6 | `img4` | `varbinary(MAX)` | YES | - |
| 7 | `img5` | `varbinary(MAX)` | YES | - |
| 8 | `OwnerEmailId` | `varchar(30)` | YES | - |

</details>

<details><summary><code>dbo.InsertProductListforFemaleKids</code> (48 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryName` | `varchar(100)` | YES | - |
| 3 | `CategoryID` | `varchar(100)` | NO | - |
| 4 | `ProductName` | `varchar(100)` | YES | - |
| 5 | `BrandName` | `varchar(100)` | YES | - |
| 6 | `Material` | `varchar(100)` | YES | - |
| 7 | `Color` | `varchar(100)` | YES | - |
| 8 | `Size` | `varchar(100)` | YES | - |
| 9 | `Pattern` | `varchar(100)` | YES | - |
| 10 | `Style` | `varchar(100)` | YES | - |
| 11 | `Price` | `varchar(100)` | YES | - |
| 12 | `Discount` | `varchar(100)` | YES | - |
| 13 | `FinalPrice` | `varchar(100)` | YES | - |
| 15 | `IsAvailable` | `varchar(100)` | YES | - |
| 16 | `DateAdded` | `varchar(100)` | YES | - |
| 17 | `Description` | `varchar(1000)` | YES | - |
| 18 | `IsActive` | `varchar(100)` | YES | - |
| 19 | `Gender` | `varchar(100)` | YES | - |
| 20 | `FitType` | `varchar(100)` | YES | - |
| 21 | `PantLength` | `varchar(100)` | YES | - |
| 22 | `Sleevetype` | `varchar(100)` | YES | - |
| 23 | `Neckstyle` | `varchar(100)` | YES | - |
| 24 | `Closuretype` | `varchar(100)` | YES | - |
| 25 | `ProductID` | `varchar(100)` | YES | - |
| 26 | `OwnerEmailId` | `varchar(100)` | YES | - |
| 27 | `Manufacturer` | `varchar(100)` | YES | - |
| 28 | `Packer` | `varchar(100)` | YES | - |
| 29 | `ItemWeight` | `varchar(100)` | YES | - |
| 30 | `IncludedComponents` | `varchar(100)` | YES | - |
| 31 | `GenericName` | `varchar(100)` | YES | - |
| 32 | `Rank` | `varchar(100)` | YES | - |
| 33 | `XSSize` | `varchar(10)` | YES | - |
| 34 | `SSize` | `varchar(10)` | YES | - |
| 35 | `MSize` | `varchar(10)` | YES | - |
| 36 | `LSize` | `varchar(10)` | YES | - |
| 37 | `XLSize` | `varchar(10)` | YES | - |
| 38 | `XXLSize` | `varchar(10)` | YES | - |
| 39 | `XXXLSize` | `varchar(10)` | YES | - |
| 40 | `XXXXLSize` | `varchar(10)` | YES | - |
| 41 | `StockQuantityForXSMALL` | `varchar(50)` | YES | - |
| 42 | `StockQuantityForSMALL` | `varchar(50)` | YES | - |
| 43 | `StockQuantityForMEDIUM` | `varchar(50)` | YES | - |
| 44 | `StockQuantityForLARGE` | `varchar(50)` | YES | - |
| 45 | `StockQuantityForXTRALARGE` | `varchar(50)` | YES | - |
| 46 | `StockQuantityFor2EXTRALARGE` | `varchar(50)` | YES | - |
| 47 | `StockQuantityFor3EXTRALARGE` | `varchar(50)` | YES | - |
| 48 | `StockQuantityFor4EXTRALARGE` | `varchar(50)` | YES | - |
| 49 | `TotalStock` | `int` | YES | COMPUTED: `(((((((isnull(CONVERT([int],[StockQuantityForXSMALL]),(0))+isnull(CONVERT([int],[StockQuantityForSMALL]),(0)))+isnull(CONVERT([int],[StockQuantityForMEDIUM]),(0)))+isnull(CONVERT([int],[StockQuantityForLARGE]),(0)))+isnull(CONVERT([int],[StockQuantityForXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor2EXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor3EXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor4EXTRALARGE]),(0)))` |

</details>

<details><summary><code>dbo.InsertProductListforMalesKids</code> (49 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryName` | `varchar(100)` | YES | - |
| 3 | `CategoryID` | `varchar(100)` | NO | - |
| 4 | `ProductName` | `varchar(100)` | YES | - |
| 5 | `BrandName` | `varchar(100)` | YES | - |
| 6 | `Material` | `varchar(100)` | YES | - |
| 7 | `Color` | `varchar(100)` | YES | - |
| 8 | `Size` | `varchar(100)` | YES | - |
| 9 | `Pattern` | `varchar(100)` | YES | - |
| 10 | `Style` | `varchar(100)` | YES | - |
| 11 | `Price` | `varchar(100)` | YES | - |
| 12 | `Discount` | `varchar(100)` | YES | - |
| 13 | `FinalPrice` | `varchar(100)` | YES | - |
| 15 | `IsAvailable` | `varchar(100)` | YES | - |
| 16 | `DateAdded` | `varchar(100)` | YES | - |
| 17 | `Description` | `varchar(1000)` | YES | - |
| 18 | `IsActive` | `varchar(100)` | YES | - |
| 19 | `Gender` | `varchar(100)` | YES | - |
| 20 | `FitType` | `varchar(100)` | YES | - |
| 21 | `PantLength` | `varchar(100)` | YES | - |
| 22 | `Sleevetype` | `varchar(100)` | YES | - |
| 23 | `Neckstyle` | `varchar(100)` | YES | - |
| 24 | `Closuretype` | `varchar(100)` | YES | - |
| 25 | `ProductID` | `varchar(100)` | YES | - |
| 26 | `OwnerEmailId` | `varchar(100)` | YES | - |
| 27 | `Manufacturer` | `varchar(100)` | YES | - |
| 28 | `Packer` | `varchar(100)` | YES | - |
| 29 | `ItemWeight` | `varchar(100)` | YES | - |
| 30 | `IncludedComponents` | `varchar(100)` | YES | - |
| 31 | `GenericName` | `varchar(100)` | YES | - |
| 32 | `Rank` | `varchar(100)` | YES | - |
| 33 | `XSSize` | `varchar(10)` | YES | - |
| 34 | `SSize` | `varchar(10)` | YES | - |
| 35 | `MSize` | `varchar(10)` | YES | - |
| 36 | `LSize` | `varchar(10)` | YES | - |
| 37 | `XLSize` | `varchar(10)` | YES | - |
| 38 | `XXLSize` | `varchar(10)` | YES | - |
| 39 | `XXXLSize` | `varchar(10)` | YES | - |
| 40 | `XXXXLSize` | `varchar(10)` | YES | - |
| 41 | `StockQuantityForXSMALL` | `varchar(50)` | YES | - |
| 42 | `StockQuantityForSMALL` | `varchar(50)` | YES | - |
| 43 | `StockQuantityForMEDIUM` | `varchar(50)` | YES | - |
| 44 | `StockQuantityForLARGE` | `varchar(50)` | YES | - |
| 45 | `StockQuantityForXTRALARGE` | `varchar(50)` | YES | - |
| 46 | `StockQuantityFor2EXTRALARGE` | `varchar(50)` | YES | - |
| 47 | `StockQuantityFor3EXTRALARGE` | `varchar(50)` | YES | - |
| 48 | `StockQuantityFor4EXTRALARGE` | `varchar(50)` | YES | - |
| 49 | `NormalizedProductName` | `varchar(8000)` | YES | COMPUTED: `(lower(replace(replace(replace(replace(replace([ProductName],' ',''),'-',''),'_',''),'&',''),',','')))` |
| 50 | `TotalStock` | `int` | YES | COMPUTED: `(((((((isnull(CONVERT([int],[StockQuantityForXSMALL]),(0))+isnull(CONVERT([int],[StockQuantityForSMALL]),(0)))+isnull(CONVERT([int],[StockQuantityForMEDIUM]),(0)))+isnull(CONVERT([int],[StockQuantityForLARGE]),(0)))+isnull(CONVERT([int],[StockQuantityForXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor2EXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor3EXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor4EXTRALARGE]),(0)))` |

</details>

<details><summary><code>dbo.InsertProductListforMens</code> (48 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryName` | `varchar(100)` | YES | - |
| 3 | `CategoryID` | `varchar(100)` | NO | - |
| 4 | `ProductID` | `varchar(100)` | YES | - |
| 5 | `ProductName` | `varchar(100)` | YES | - |
| 6 | `BrandName` | `varchar(100)` | YES | - |
| 7 | `Material` | `varchar(100)` | YES | - |
| 8 | `Color` | `varchar(100)` | YES | - |
| 9 | `Size` | `varchar(100)` | YES | - |
| 10 | `Pattern` | `varchar(100)` | YES | - |
| 11 | `Style` | `varchar(100)` | YES | - |
| 12 | `Price` | `varchar(100)` | YES | - |
| 13 | `Discount` | `varchar(100)` | YES | - |
| 14 | `FinalPrice` | `varchar(100)` | YES | - |
| 16 | `IsAvailable` | `varchar(100)` | YES | - |
| 17 | `DateAdded` | `varchar(100)` | YES | - |
| 18 | `Description` | `varchar(1000)` | YES | - |
| 19 | `IsActive` | `varchar(100)` | YES | - |
| 20 | `Gender` | `varchar(100)` | YES | - |
| 21 | `FitType` | `varchar(100)` | YES | - |
| 22 | `PantLength` | `varchar(100)` | YES | - |
| 23 | `Sleevetype` | `varchar(100)` | YES | - |
| 24 | `Neckstyle` | `varchar(100)` | YES | - |
| 25 | `Closuretype` | `varchar(100)` | YES | - |
| 26 | `OwnerEmailId` | `varchar(100)` | YES | - |
| 27 | `Manufacturer` | `varchar(100)` | YES | - |
| 28 | `Packer` | `varchar(100)` | YES | - |
| 29 | `ItemWeight` | `varchar(100)` | YES | - |
| 30 | `IncludedComponents` | `varchar(100)` | YES | - |
| 31 | `GenericName` | `varchar(100)` | YES | - |
| 32 | `Rank` | `varchar(100)` | YES | - |
| 33 | `XSSize` | `varchar(10)` | YES | - |
| 34 | `SSize` | `varchar(10)` | YES | - |
| 35 | `MSize` | `varchar(10)` | YES | - |
| 36 | `LSize` | `varchar(10)` | YES | - |
| 37 | `XLSize` | `varchar(10)` | YES | - |
| 38 | `XXLSize` | `varchar(10)` | YES | - |
| 39 | `XXXLSize` | `varchar(10)` | YES | - |
| 40 | `XXXXLSize` | `varchar(10)` | YES | - |
| 41 | `StockQuantityForXSMALL` | `varchar(50)` | YES | - |
| 42 | `StockQuantityForSMALL` | `varchar(50)` | YES | - |
| 43 | `StockQuantityForMEDIUM` | `varchar(50)` | YES | - |
| 44 | `StockQuantityForLARGE` | `varchar(50)` | YES | - |
| 45 | `StockQuantityForXTRALARGE` | `varchar(50)` | YES | - |
| 46 | `StockQuantityFor2EXTRALARGE` | `varchar(50)` | YES | - |
| 47 | `StockQuantityFor3EXTRALARGE` | `varchar(50)` | YES | - |
| 48 | `StockQuantityFor4EXTRALARGE` | `varchar(50)` | YES | - |
| 49 | `TotalStock` | `int` | YES | - |

</details>

<details><summary><code>dbo.InsertProductListforWoMens</code> (48 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryName` | `varchar(100)` | YES | - |
| 3 | `CategoryID` | `varchar(100)` | NO | - |
| 4 | `ProductName` | `varchar(100)` | YES | - |
| 5 | `BrandName` | `varchar(100)` | YES | - |
| 6 | `Material` | `varchar(100)` | YES | - |
| 7 | `Color` | `varchar(100)` | YES | - |
| 8 | `Size` | `varchar(100)` | YES | - |
| 9 | `Pattern` | `varchar(100)` | YES | - |
| 10 | `Style` | `varchar(100)` | YES | - |
| 11 | `Price` | `varchar(100)` | YES | - |
| 12 | `Discount` | `varchar(100)` | YES | - |
| 13 | `FinalPrice` | `varchar(100)` | YES | - |
| 15 | `IsAvailable` | `varchar(100)` | YES | - |
| 16 | `DateAdded` | `varchar(100)` | YES | - |
| 17 | `Description` | `varchar(1000)` | YES | - |
| 18 | `IsActive` | `varchar(100)` | YES | - |
| 19 | `Gender` | `varchar(100)` | YES | - |
| 20 | `FitType` | `varchar(100)` | YES | - |
| 21 | `PantLength` | `varchar(100)` | YES | - |
| 22 | `Sleevetype` | `varchar(100)` | YES | - |
| 23 | `Neckstyle` | `varchar(100)` | YES | - |
| 24 | `Closuretype` | `varchar(100)` | YES | - |
| 25 | `ProductID` | `varchar(100)` | YES | - |
| 26 | `OwnerEmailId` | `varchar(100)` | YES | - |
| 27 | `Rank` | `varchar(100)` | YES | - |
| 28 | `Manufacturer` | `varchar(100)` | YES | - |
| 29 | `Packer` | `varchar(100)` | YES | - |
| 30 | `ItemWeight` | `varchar(100)` | YES | - |
| 31 | `IncludedComponents` | `varchar(100)` | YES | - |
| 32 | `GenericName` | `varchar(100)` | YES | - |
| 33 | `XSSize` | `varchar(10)` | YES | - |
| 34 | `SSize` | `varchar(10)` | YES | - |
| 35 | `MSize` | `varchar(10)` | YES | - |
| 36 | `LSize` | `varchar(10)` | YES | - |
| 37 | `XLSize` | `varchar(10)` | YES | - |
| 38 | `XXLSize` | `varchar(10)` | YES | - |
| 39 | `XXXLSize` | `varchar(10)` | YES | - |
| 40 | `XXXXLSize` | `varchar(10)` | YES | - |
| 41 | `StockQuantityForXSMALL` | `varchar(50)` | YES | - |
| 42 | `StockQuantityForSMALL` | `varchar(50)` | YES | - |
| 43 | `StockQuantityForMEDIUM` | `varchar(50)` | YES | - |
| 44 | `StockQuantityForLARGE` | `varchar(50)` | YES | - |
| 45 | `StockQuantityForXTRALARGE` | `varchar(50)` | YES | - |
| 46 | `StockQuantityFor2EXTRALARGE` | `varchar(50)` | YES | - |
| 47 | `StockQuantityFor3EXTRALARGE` | `varchar(50)` | YES | - |
| 48 | `StockQuantityFor4EXTRALARGE` | `varchar(50)` | YES | - |
| 49 | `TotalStock` | `int` | YES | COMPUTED: `(((((((isnull(CONVERT([int],[StockQuantityForXSMALL]),(0))+isnull(CONVERT([int],[StockQuantityForSMALL]),(0)))+isnull(CONVERT([int],[StockQuantityForMEDIUM]),(0)))+isnull(CONVERT([int],[StockQuantityForLARGE]),(0)))+isnull(CONVERT([int],[StockQuantityForXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor2EXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor3EXTRALARGE]),(0)))+isnull(CONVERT([int],[StockQuantityFor4EXTRALARGE]),(0)))` |

</details>

<details><summary><code>dbo.Length</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `DressLength` | `varchar(50)` | YES | - |
| 3 | `Lengthid` | `varchar(10)` | YES | - |

</details>

<details><summary><code>dbo.Materials</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `DressMaterials` | `varchar(50)` | YES | - |
| 3 | `Materialsid` | `int` | YES | - |

</details>

<details><summary><code>dbo.Neckstyle</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `Neckstyle` | `varchar(50)` | YES | - |
| 3 | `Neckstyleid` | `nchar(10)` | YES | - |

</details>

<details><summary><code>dbo.Pattern</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `DressPattern` | `varchar(50)` | YES | - |
| 3 | `Patternid` | `varchar(10)` | YES | - |

</details>

<details><summary><code>dbo.ProductListforFemaleKids</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `ProductListandName` | `varchar(50)` | YES | - |
| 3 | `Productid` | `varchar(50)` | YES | - |

</details>

<details><summary><code>dbo.ProductListforMale</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `ProductListandName` | `varchar(50)` | YES | - |
| 3 | `Productid` | `varchar(50)` | YES | - |

</details>

<details><summary><code>dbo.ProductListforMaleKids</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `ProductListandName` | `varchar(50)` | YES | - |
| 3 | `Productid` | `varchar(50)` | YES | - |

</details>

<details><summary><code>dbo.ProductListforwomens</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `ProductListandName` | `varchar(50)` | YES | - |
| 3 | `Productid` | `varchar(50)` | YES | - |

</details>

<details><summary><code>dbo.ProductRatings</code> (7 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Id` | `int` | NO | IDENTITY(1,1) |
| 2 | `ProductId` | `varchar(50)` | YES | - |
| 3 | `RatingValue` | `int` | YES | - |
| 4 | `CreatedDate` | `datetime` | YES | DEFAULT `(getdate())` |
| 5 | `ReviewMessage` | `nvarchar(500)` | YES | - |
| 6 | `ReviewCustomerEmailid` | `nvarchar(500)` | YES | - |
| 7 | `ReviewerCount` | `nvarchar(500)` | YES | - |

</details>

<details><summary><code>dbo.SearchKeywords</code> (1 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Keyword` | `nvarchar(50)` | NO | - |

</details>

<details><summary><code>dbo.SearchSynonyms</code> (2 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `SearchWord` | `nvarchar(50)` | NO | - |
| 2 | `SynonymWords` | `nvarchar(200)` | NO | - |

</details>

<details><summary><code>dbo.SleeveType</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `DressSleeveType` | `varchar(50)` | YES | - |
| 3 | `SleeveTypeid` | `varchar(10)` | YES | - |

</details>

<details><summary><code>dbo.Style</code> (3 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `DressStyle` | `varchar(50)` | YES | - |
| 3 | `Styleid` | `varchar(10)` | YES | - |

</details>


---

## Database 02 – Cart, Addresses, Orders & Browsing History: `__________02PhilowinsCart`

- **User Schemas:** `dbo`, `PhilowinsCart`, `codeguard`, `PhilowinsElectronics`

### Tables (5)

| Schema.Table | Approx Rows | Primary Key | Unique / Default Constraints | Total Indexes | Full-Text / Notes |
|---|---:|---|---|---:|---|
| `dbo.CartforallCustomers` | 16 | `CartId` | DEF: `Name`=(''), `Phone1`=(''), `Phone2`=(''), `Pincode`=(''), `MobileNo`=('') | 5 | - |
| `dbo.CustomersDeliveryAddress` | 5 | `**NONE**` | DEF: `MobileNo`=(''), `Name`=(''), `Phone1`=(''), `Phone2`=(''), `Pincode`=('') | 1 | **No PK** |
| `dbo.OrderPaymentsConfirmation` | 33 | `Id` | DEF: `CreatedOn`=(getdate()) | 12 | - |
| `dbo.Orders` | 0 | `Id` | UQ: UQ__Orders__C3905BCEED74474E(OrderId); DEF: `OrderCreatedOn`=(getdate()) | 2 | - |
| `dbo.ProductViewHistory` | 327 | `Id` | DEF: `ViewedDate`=(getdate()) | 3 | - |

### Structural Objects & Constraints

- **Foreign Keys:** 0 | **Check Constraints:** 0 | **User-Defined Functions:** 0 | **Scalar UDTs:** 0
- **User-Defined Table Types:**
  - `dbo.OrderPaymentUpdateType` (4 cols): `OrderId` nvarchar(50) (NOT NULL), `PaymentMode` nvarchar(50) (NULL), `PaymentStatus` nvarchar(25) (NULL), `Message` nvarchar(500) (NULL)
  - `dbo.OrderProductType` (25 cols): `OrderId` nvarchar(50) (NULL), `ProductTitle` nvarchar(250) (NULL), `ProductId` nvarchar(250) (NULL), `ProductSize` nvarchar(20) (NULL), `ProductColor` nvarchar(20) (NULL), `ProductQuantity` nvarchar(20) (NULL), `ProductedIDGrouping` nvarchar(500) (NULL), `ProductTotalQuantity` nvarchar(50) (NULL), `CustomerName` nvarchar(150) (NULL), `CustomerEmail` nvarchar(150) (NULL), `CustomerPhone` nvarchar(20) (NULL), `Amount` decimal(18,2) (NULL), `PaymentMode` nvarchar(50) (NULL), `PaymentStatus` nvarchar(50) (NULL), `Message` nvarchar(MAX) (NULL), `TotalDeliveryCharges` nvarchar(50) (NULL), `TotalAmount` nvarchar(50) (NULL), `ProductOwnerEmailId` nvarchar(50) (NULL), `DeliveryCustomerName` nvarchar(150) (NULL), `DeliveryCustomerHouseNo` nvarchar(100) (NULL), `DeliveryCustomerCity` nvarchar(100) (NULL), `DeliveryCustomerDistrictname` nvarchar(100) (NULL), `DeliveryCustomerdeliveryState` nvarchar(100) (NULL), `DeliveryCustomerdeliveryCountry` nvarchar(100) (NULL), `DeliveryCustomerpincode` nvarchar(20) (NULL)
- **Synonyms (Cross-Database Aliases):**
  - `dbo.InsertProductListforFemaleKids` -> `[__________01Philowins].[dbo].[InsertProductListforFemaleKids]`
  - `dbo.IMGforFemaleKidsProduct` -> `[__________01Philowins].[dbo].[IMGforFemaleKidsProduct]`
  - `dbo.InsertProductListforMalesKids` -> `[__________01Philowins].[dbo].[InsertProductListforMalesKids]`
  - `dbo.IMGforMaleKidsProduct` -> `[__________01Philowins].[dbo].[IMGforMaleKidsProduct]`
  - `dbo.InsertProductListforMens` -> `[__________01Philowins].[dbo].[InsertProductListforMens]`
  - `dbo.IMGforMensProduct` -> `[__________01Philowins].[dbo].[IMGforMensProduct]`
  - `dbo.InsertProductListforWoMens` -> `[__________01Philowins].[dbo].[InsertProductListforWoMens]`
  - `dbo.IMGforWomensProduct` -> `[__________01Philowins].[dbo].[IMGforWomensProduct]`

### Columns by Table

<details><summary><code>dbo.CartforallCustomers</code> (26 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `CartId` | `int` | NO | IDENTITY(1,1) |
| 2 | `UserEmailid` | `varchar(50)` | YES | - |
| 3 | `ProductId` | `varchar(50)` | YES | - |
| 4 | `ProductName` | `varchar(50)` | YES | - |
| 5 | `Quantity` | `varchar(50)` | YES | - |
| 6 | `Date` | `varchar(50)` | YES | - |
| 7 | `Price` | `varchar(50)` | YES | - |
| 8 | `OrderPlacedStatus` | `varchar(50)` | YES | - |
| 9 | `PaymentStatus` | `varchar(50)` | YES | - |
| 10 | `HouseNo` | `varchar(50)` | YES | - |
| 11 | `Street` | `varchar(50)` | YES | - |
| 12 | `VillageandTwonship` | `varchar(50)` | YES | - |
| 13 | `City` | `varchar(50)` | YES | - |
| 14 | `District` | `varchar(50)` | YES | - |
| 15 | `State` | `varchar(50)` | YES | - |
| 16 | `Country` | `varchar(50)` | YES | - |
| 17 | `OrderPlacedDate` | `varchar(50)` | YES | - |
| 18 | `Name` | `varchar(50)` | NO | DEFAULT `('')` |
| 19 | `Phone1` | `varchar(50)` | NO | DEFAULT `('')` |
| 20 | `Phone2` | `varchar(50)` | NO | DEFAULT `('')` |
| 21 | `Pincode` | `varchar(50)` | NO | DEFAULT `('')` |
| 22 | `MobileNo` | `varchar(15)` | NO | DEFAULT `('')` |
| 23 | `Size` | `varchar(10)` | YES | - |
| 24 | `ProductTitle` | `varchar(70)` | YES | - |
| 25 | `Color` | `varchar(20)` | YES | - |
| 26 | `ProductOwnerEmaiid` | `varchar(25)` | YES | - |

</details>

<details><summary><code>dbo.CustomersDeliveryAddress</code> (16 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `id` | `int` | NO | IDENTITY(1,1) |
| 2 | `Date` | `varchar(30)` | YES | - |
| 3 | `UserEmailid` | `varchar(30)` | YES | - |
| 4 | `MobileNo` | `varchar(15)` | NO | DEFAULT `('')` |
| 5 | `HouseNo` | `varchar(10)` | YES | - |
| 6 | `Street` | `varchar(20)` | YES | - |
| 7 | `VillageandTwonship` | `varchar(20)` | YES | - |
| 8 | `City` | `varchar(20)` | YES | - |
| 9 | `District` | `varchar(20)` | YES | - |
| 10 | `State` | `varchar(20)` | YES | - |
| 11 | `Country` | `varchar(10)` | YES | - |
| 12 | `Name` | `varchar(30)` | NO | DEFAULT `('')` |
| 13 | `Phone1` | `varchar(15)` | NO | DEFAULT `('')` |
| 14 | `Phone2` | `varchar(15)` | NO | DEFAULT `('')` |
| 15 | `Pincode` | `varchar(10)` | NO | DEFAULT `('')` |
| 16 | `DefaultAddress` | `varchar(10)` | YES | - |

</details>

<details><summary><code>dbo.OrderPaymentsConfirmation</code> (31 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CreatedOn` | `datetime` | NO | DEFAULT `(getdate())` |
| 3 | `OrderId` | `nvarchar(50)` | NO | - |
| 4 | `ProductTitle` | `nvarchar(150)` | NO | - |
| 5 | `ProductId` | `nvarchar(50)` | NO | - |
| 6 | `ProductSize` | `nvarchar(20)` | NO | - |
| 7 | `ProductColor` | `nvarchar(20)` | NO | - |
| 8 | `ProductQuantity` | `nvarchar(20)` | NO | - |
| 9 | `ProductedIDGrouping` | `nvarchar(500)` | NO | - |
| 10 | `ProductTotalQuantity` | `nvarchar(50)` | NO | - |
| 11 | `CustomerName` | `nvarchar(150)` | YES | - |
| 12 | `CustomerEmail` | `nvarchar(150)` | YES | - |
| 13 | `CustomerPhone` | `nvarchar(20)` | YES | - |
| 14 | `Amount` | `decimal(18,2)` | YES | - |
| 15 | `PaymentMode` | `nvarchar(50)` | YES | - |
| 16 | `PaymentStatus` | `nvarchar(50)` | NO | - |
| 17 | `Message` | `nvarchar(MAX)` | YES | - |
| 18 | `TotalDeliveryCharges` | `nvarchar(50)` | YES | - |
| 19 | `TotalAmount` | `nvarchar(50)` | YES | - |
| 20 | `ProductOwnerEmailId` | `nvarchar(50)` | YES | - |
| 21 | `DeliveryCustomerName` | `nvarchar(150)` | YES | - |
| 22 | `DeliveryCustomerHouseNo` | `nvarchar(100)` | YES | - |
| 23 | `DeliveryCustomerCity` | `nvarchar(100)` | YES | - |
| 24 | `DeliveryCustomerDistrictname` | `nvarchar(100)` | YES | - |
| 25 | `DeliveryCustomerdeliveryState` | `nvarchar(100)` | YES | - |
| 26 | `DeliveryCustomerdeliveryCountry` | `nvarchar(100)` | YES | - |
| 27 | `DeliveryCustomerpincode` | `nvarchar(20)` | YES | - |
| 28 | `PackingStatus` | `varchar(50)` | YES | - |
| 29 | `PackingDate` | `varchar(50)` | YES | - |
| 30 | `OrderVerification` | `varchar(50)` | YES | - |
| 31 | `OrderSendDate` | `varchar(50)` | YES | - |

</details>

<details><summary><code>dbo.Orders</code> (16 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Id` | `int` | NO | IDENTITY(1,1) |
| 2 | `OrderId` | `nvarchar(50)` | YES | - |
| 3 | `TotalAmount` | `decimal(10,2)` | YES | - |
| 4 | `CustomerName` | `nvarchar(100)` | YES | - |
| 5 | `CustomerEmail` | `nvarchar(150)` | YES | - |
| 6 | `CustomerPhone` | `nvarchar(20)` | YES | - |
| 7 | `PaymentSessionId` | `nvarchar(200)` | YES | - |
| 8 | `PaymentStatus` | `nvarchar(50)` | YES | - |
| 9 | `OrderCreatedOn` | `datetime` | YES | DEFAULT `(getdate())` |
| 10 | `PaymentCreatedOn` | `datetime` | YES | - |
| 11 | `OrderAddress` | `nvarchar(500)` | YES | - |
| 13 | `ProductId` | `nvarchar(50)` | YES | - |
| 14 | `ProductTitle` | `nvarchar(50)` | YES | - |
| 15 | `Size` | `nvarchar(50)` | YES | - |
| 16 | `Color` | `nvarchar(50)` | YES | - |
| 17 | `Quantity` | `nvarchar(50)` | YES | - |

</details>

<details><summary><code>dbo.ProductViewHistory</code> (4 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Id` | `int` | NO | IDENTITY(1,1) |
| 2 | `UserId` | `varchar(25)` | NO | - |
| 3 | `CategoryID` | `varchar(25)` | NO | - |
| 4 | `ViewedDate` | `datetime` | YES | DEFAULT `(getdate())` |

</details>


---

## Database 03 – Application Error Logging: `__________03PhilowinsLogger`

- **User Schemas:** `dbo`, `PhilowinsLogger`, `codeguard`, `PhilowinsElectronics`

### Tables (1)

| Schema.Table | Approx Rows | Primary Key | Unique / Default Constraints | Total Indexes | Full-Text / Notes |
|---|---:|---|---|---:|---|
| `dbo.ELMAH_ErrorLogger` | 0 | `ErrorId` | DEF: `ErrorId`=(newid()) | 1 | - |

### Structural Objects & Constraints

- **Foreign Keys:** 0 | **Check Constraints:** 0 | **User-Defined Functions:** 0 | **Scalar UDTs:** 0

### Columns by Table

<details><summary><code>dbo.ELMAH_ErrorLogger</code> (11 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `ErrorId` | `uniqueidentifier` | NO | DEFAULT `(newid())` |
| 2 | `Application` | `varchar(60)` | NO | - |
| 3 | `Host` | `varchar(50)` | NO | - |
| 4 | `Type` | `varchar(100)` | NO | - |
| 5 | `Source` | `varchar(60)` | NO | - |
| 6 | `Message` | `varchar(500)` | NO | - |
| 7 | `Users` | `varchar(50)` | NO | - |
| 8 | `StatusCode` | `int` | NO | - |
| 9 | `TimeUtc` | `varchar(1)` | NO | - |
| 10 | `Sequence` | `int` | NO | IDENTITY(1,1) |
| 11 | `AllXml` | `varchar(1)` | NO | - |

</details>


---

## Database 04 – Electronics Catalog & Images: `__________04PhilowinsElectronics`

- **User Schemas:** `dbo`, `codeguard`, `PhilowinsElectronics`

### Tables (2)

| Schema.Table | Approx Rows | Primary Key | Unique / Default Constraints | Total Indexes | Full-Text / Notes |
|---|---:|---|---|---:|---|
| `dbo.ElecronicsProductImages` | 5 | `Id` | None | 3 | - |
| `dbo.ElectronicsProducts` | 5 | `Id` | UQ: UQ__Electron__19093A2A910A372D(CategoryID) | 6 | - |

### Structural Objects & Constraints

- **Foreign Keys:** 0 | **Check Constraints:** 0 | **User-Defined Functions:** 0 | **Scalar UDTs:** 0

### Columns by Table

<details><summary><code>dbo.ElecronicsProductImages</code> (10 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CategoryID` | `varchar(25)` | YES | - |
| 3 | `CreatedDate` | `varchar(100)` | YES | - |
| 4 | `ProductName` | `varchar(150)` | YES | - |
| 5 | `ProductOwnerEmail` | `varchar(100)` | YES | - |
| 6 | `Img1` | `varbinary(MAX)` | YES | - |
| 7 | `Img2` | `varbinary(MAX)` | YES | - |
| 8 | `Img3` | `varbinary(MAX)` | YES | - |
| 9 | `Img4` | `varbinary(MAX)` | YES | - |
| 10 | `Img5` | `varbinary(MAX)` | YES | - |

</details>

<details><summary><code>dbo.ElectronicsProducts</code> (53 columns)</summary>

| # | Column | Data Type | Nullable | Identity / Computed / Default |
|---:|---|---|---|---|
| 1 | `Id` | `int` | NO | IDENTITY(1,1) |
| 2 | `CreatedDate` | `varchar(25)` | YES | - |
| 3 | `CategoryID` | `varchar(20)` | YES | - |
| 4 | `CategotyType` | `varchar(200)` | YES | - |
| 5 | `ProductName` | `varchar(200)` | YES | - |
| 6 | `BrandName` | `varchar(200)` | YES | - |
| 7 | `Color` | `varchar(100)` | YES | - |
| 8 | `ModelNumber` | `varchar(100)` | YES | - |
| 9 | `ModelName` | `varchar(200)` | YES | - |
| 10 | `BoxContents` | `varchar(MAX)` | YES | - |
| 11 | `AgeRange` | `varchar(50)` | YES | - |
| 12 | `Country` | `varchar(100)` | YES | - |
| 13 | `NumberofItems` | `varchar(10)` | YES | - |
| 14 | `GlobalTradeIdentificationNumber` | `varchar(100)` | YES | - |
| 15 | `Manufacturer` | `varchar(200)` | YES | - |
| 16 | `ImporterContactInformation` | `varchar(300)` | YES | - |
| 17 | `ManufacturerContactInformation` | `varchar(300)` | YES | - |
| 18 | `PackerContactInformation` | `varchar(300)` | YES | - |
| 19 | `ItemTypeName` | `varchar(200)` | YES | - |
| 20 | `WarrantyDescription` | `varchar(300)` | YES | - |
| 21 | `HeadphonesEarPlacement` | `varchar(100)` | YES | - |
| 22 | `HeadphoneFormFactor` | `varchar(100)` | YES | - |
| 23 | `EarpieceShape` | `varchar(100)` | YES | - |
| 24 | `ControlType` | `varchar(100)` | YES | - |
| 25 | `ControlMethod` | `varchar(100)` | YES | - |
| 26 | `BatteryCharge` | `varchar(100)` | YES | - |
| 27 | `BatteryAverage` | `varchar(100)` | YES | - |
| 28 | `ImpedanceUnitofMeasure` | `varchar(100)` | YES | - |
| 29 | `NoiseControl` | `varchar(100)` | YES | - |
| 30 | `FrequencyRange` | `varchar(100)` | YES | - |
| 31 | `AudioDriverType` | `varchar(100)` | YES | - |
| 32 | `AudioDriverSize` | `varchar(100)` | YES | - |
| 33 | `HeadphoneJack` | `varchar(100)` | YES | - |
| 34 | `NetworkConnectivityTechnology` | `varchar(100)` | YES | - |
| 35 | `WirelessTechnologyType` | `varchar(100)` | YES | - |
| 36 | `BluetoothRange` | `varchar(100)` | YES | - |
| 37 | `BluetoothVersion` | `varchar(50)` | YES | - |
| 38 | `Description` | `varchar(1500)` | YES | - |
| 39 | `MRPPrice` | `varchar(25)` | YES | - |
| 40 | `FinalPrice` | `varchar(25)` | YES | - |
| 41 | `Discount` | `varchar(25)` | YES | - |
| 42 | `IsAvailable` | `varchar(25)` | YES | - |
| 43 | `NormalizeProductName` | `varchar(300)` | YES | - |
| 44 | `TotalStock` | `varchar(10)` | YES | - |
| 45 | `IsActive` | `varchar(10)` | YES | - |
| 46 | `Packer` | `varchar(50)` | YES | - |
| 47 | `ItemWeight` | `varchar(10)` | YES | - |
| 48 | `OwnerEmailID` | `varchar(50)` | YES | - |
| 49 | `ProductList` | `varchar(50)` | YES | - |
| 50 | `ProductType` | `varchar(50)` | YES | - |
| 51 | `SoundMode` | `varchar(50)` | YES | - |
| 52 | `OutputPower` | `varchar(50)` | YES | - |
| 53 | `LoudSpeakerFrequencyRange` | `varchar(50)` | YES | - |

</details>

---

## Empty Database: `PhilowinsDB`

- **Database ID:** 5 | **Compat Level:** 170 | **Collation:** `SQL_Latin1_General_CP1_CI_AS`
- **Objects:** 0 tables, 0 views, 0 stored procedures, 0 functions, 0 UDTs, 0 triggers, 0 indexes. Verified completely empty — do not target for application storage.
