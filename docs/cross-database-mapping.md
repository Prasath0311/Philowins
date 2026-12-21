# Phase 1B: Cross-Database Relationship Mapping & Index Inventory

## Cross-Database Relationship Mapping

### 1. Confirmed Physical Cross-Database Objects
| Source DB | Source Object | Target DB | Target Object | Mechanism | Verification Status |
|---|---|---|---|---|---|
| `__________02PhilowinsCart` | `dbo.InsertProductListforFemaleKids` | `__________01Philowins` | `dbo.InsertProductListforFemaleKids` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.IMGforFemaleKidsProduct` | `__________01Philowins` | `dbo.IMGforFemaleKidsProduct` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.InsertProductListforMalesKids` | `__________01Philowins` | `dbo.InsertProductListforMalesKids` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.IMGforMaleKidsProduct` | `__________01Philowins` | `dbo.IMGforMaleKidsProduct` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.InsertProductListforMens` | `__________01Philowins` | `dbo.InsertProductListforMens` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.IMGforMensProduct` | `__________01Philowins` | `dbo.IMGforMensProduct` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.InsertProductListforWoMens` | `__________01Philowins` | `dbo.InsertProductListforWoMens` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.IMGforWomensProduct` | `__________01Philowins` | `dbo.IMGforWomensProduct` | SQL Synonym | **Confirmed** via `sys.synonyms` |
| `__________02PhilowinsCart` | `dbo.usp_GetBrowseHistoryProducts_Dynamic` | `__________01Philowins` | 4 apparel product tables | Dynamic SQL consuming the 4 product synonyms (broken at runtime because it selects `Image1` from product tables) | **Confirmed** in SP SQL |

- **3-part hardcoded database references in static SP SQL:** **0** found across all 144 stored procedures (`sys.sql_expression_dependencies` reports 0 cross-database static dependencies; cross-DB access is implemented via the 8 synonyms in `__________02PhilowinsCart` or coordinated at the application layer).
- **Explicit Foreign Keys (`sys.foreign_keys`):** **0** across all databases (even intra-database joins like `InsertProductListfor* <-> IMGfor*` and `ElectronicsProducts <-> ElecronicsProductImages` have zero enforced FK constraints).

### 2. Confirmed & Unconfirmed Logical Cross-Database Relationships (Data-Verified)

| Entity / Key | Source A (DB & Column) | Source B (DB & Column) | Observed Data Format & Verification |
|---|---|---|---|
| **Product Identifier (`CategoryID` vs `ProductId`)** | `__________01Philowins`: `InsertProductListfor*`.`CategoryID` (`WPID0001..`, `MPID0001..`, `FKPID0001..`, `MKPID0001..`)<br>`__________04PhilowinsElectronics`: `ElectronicsProducts.CategoryID` (`EPID0001..`) | `__________02PhilowinsCart`: `CartforallCustomers.ProductId`, `OrderPaymentsConfirmation.ProductId`, `ProductViewHistory.CategoryID`<br>`__________01Philowins`: `ProductRatings.ProductId` | **Confirmed** by non-PII prefix query & SP logic (`SP_GetOrderPaymentByProductId` -> `SP_UpdateStockAfterPayment`, `SP_GetCartImage`). Note: `InsertProductListfor*.ProductID` actually stores seller email (`vtmgodwin@gmail.com`) in existing data! `CartforallCustomers`, `OrderPaymentsConfirmation`, and `ProductViewHistory` all contain `EPID*` / `FKPID*` / `MKPID*` / `MPID*` / `WPID*` prefixes (except `CartforallCustomers` currently has no `EPID` rows, while `OrderPaymentsConfirmation` has 10 `EPID` rows and `ProductViewHistory` has 11 `EPID` rows). |
| **Customer Identifier (Mobile & Email)** | `__________01Philowins`: `AccountforCustomer.Mobile` & `AccountforCustomer.Emailid` | `__________02PhilowinsCart`: `CartforallCustomers.MobileNo` / `UserEmailid`, `CustomersDeliveryAddress.MobileNo` / `UserEmailid`, `OrderPaymentsConfirmation.CustomerPhone` / `CustomerEmail`, `ProductViewHistory.UserId` | **Confirmed** in SPs: Cart, Delivery Address, Buyer Order History (`SP_GetUserPaidOrdersHistory_Paged`), and Browse History (`usp_GetBrowseHistoryCategoryIDs` joining `PVH.UserId = OPC.CustomerPhone`) all key primarily on customer mobile number (`Mobile`/`MobileNo`/`CustomerPhone`/`UserId`), while post-payment cart clearing (`SP_UpdateCartforallCustomersAfterPayment`) and `SP_GetPaidOrdersByOwner_Paged` join on `Emailid`/`UserEmailid`. **Unconfirmed:** no FK guarantees `Mobile` or `Emailid` matches `AccountforCustomer` (e.g., guest/mismatched phones or `ProductViewHistory` corrupted rows like `'Error'`, `'IZkLP'`). |
| **Seller Identifier (`Emailid`)** | `__________01Philowins`: `AccountforSeller.Emailid` | `__________01Philowins`: `InsertProductListfor*.OwnerEmailId`, `IMGfor*.OwnerEmailId`<br>`__________04PhilowinsElectronics`: `ElectronicsProducts.OwnerEmailID`, `ElecronicsProductImages.ProductOwnerEmail`<br>`__________02PhilowinsCart`: `CartforallCustomers.ProductOwnerEmaiid`, `OrderPaymentsConfirmation.ProductOwnerEmailId` | **Confirmed** in seller SPs (`SP_*_PagingFast_SellerPoint`, `SP_GetOrderPaymentConfirmation_Paged`, `usp_GetTotalSales_ByOwner`). **Warning:** `CartforallCustomers.ProductOwnerEmaiid` (`varchar(25)`) and `usp_InsertElectronicsProduct.@OwnerEmailID` (`varchar(25)`) truncate seller emails longer than 25 chars (`AccountforSeller.Emailid` is `varchar(50)`). |
| **Order Identifier (`OrderId`)** | `__________02PhilowinsCart`: `OrderPaymentsConfirmation.OrderId` | `__________02PhilowinsCart`: `Orders.OrderId` | **Unconfirmed / Disconnected:** `Orders` has 0 rows and broken SPs (`SP_InsertOrder`, `SP_UpdatePaymentStatus_Copy`), while `OrderPaymentsConfirmation` has 33 active order rows. No FK links them. |
| **Error User Attribution (`Users`)** | `__________01Philowins`: `AccountforCustomer` / `AccountforSeller` | `__________03PhilowinsLogger`: `ELMAH_ErrorLogger.Users` (`varchar(50)`) | **Unconfirmed:** `ELMAH_ErrorLogger` has 0 rows; `Users` is a free-text `varchar(50)` tag. |

---

## Complete Index Inventory Across All Four Databases

<details><summary>All 122 indexes in __________01Philowins</summary>

| Object | Index Name | Type | Unique/PK | Key Columns | Included Columns | Filter |
|---|---|---|---|---|---|---|
| `dbo.AccountforCustomer` | `PK_AccountforCustomer` | CLUSTERED | PK | `(Mobile, Emailid)` | `-` | `-` |
| `dbo.AccountforCustomer` | `IX_AccountforCustomer_Mobile_Active` | NONCLUSTERED | NON-UNIQ | `(Mobile)` | `Password` | `([IsActive]='ACTIVE')` |
| `dbo.AccountforCustomer` | `IX_AccountforCustomer_Login_Active` | NONCLUSTERED | NON-UNIQ | `(Mobile)` | `Password` | `([IsActive]='ACTIVE')` |
| `dbo.AccountforSeller` | `PK_AccountforSeller` | CLUSTERED | PK | `(Emailid, Mobile)` | `-` | `-` |
| `dbo.AccountforSeller` | `IX_AccountforSeller_SellerId` | NONCLUSTERED | NON-UNIQ | `(Emailid)` | `-` | `-` |
| `dbo.Closuretype` | `PK_Closuretype` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.FitType` | `PK_FitType` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `PK_IMGforFemaleKidsProduct` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_IMG_FemaleKids_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_IMG_FK_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_FemaleKidsImages` | NONCLUSTERED | NON-UNIQ | `(CategoryID, OwnerEmailId)` | `img1` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_FemaleKidsImages_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_FemaleKidsImagesproduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_IMG_FemaleKids_Category_Owner` | NONCLUSTERED | NON-UNIQ | `(CategoryID, OwnerEmailId)` | `img1` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_IMG_FemaleKids_Category_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IX_IMGforFemaleKidsProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforFemaleKidsProduct` | `IXX_IMGforFemaleKidsProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforMaleKidsProduct` | `PK_IMGforMaleKidsProduct` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_IMG_MaleKids_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_IMG_MK_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_MaleKidsImages_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_MaleKidsImages_CategoryIDProduct` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_IMG_MaleKids_Category_Owner` | NONCLUSTERED | NON-UNIQ | `(CategoryID, OwnerEmailId)` | `img1` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_IMG_MaleKids_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IX_IMGforMaleKidsProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforMaleKidsProduct` | `IXX_IMGforMaleKidsProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforMensProduct` | `PK_ProductIMGforMens` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.IMGforMensProduct` | `IX_IMG_Mens_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforMensProduct` | `IX_IMG_MP_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforMensProduct` | `IX_MensImages_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4` | `-` |
| `dbo.IMGforMensProduct` | `IX_MensImages_CategoryIDProduct` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforMensProduct` | `IX_IMG_Mens_Category_Owner` | NONCLUSTERED | NON-UNIQ | `(CategoryID, OwnerEmailId)` | `img1` | `-` |
| `dbo.IMGforMensProduct` | `IX_IMG_Mens_Category_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforMensProduct` | `IX_IMGforMensProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforMensProduct` | `IXX_IMGforMensProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforWomensProduct` | `PK_IMGforWomensProduct` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.IMGforWomensProduct` | `IX_IMG_WoMens_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforWomensProduct` | `IX_IMG_WP_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.IMGforWomensProduct` | `IX_WomensImages_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforWomensProduct` | `IX_WomensImages_CategoryIDProduct` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1, img2, img3, img4, img5` | `-` |
| `dbo.IMGforWomensProduct` | `IX_IMG_Womens_Category_Owner` | NONCLUSTERED | NON-UNIQ | `(CategoryID, OwnerEmailId)` | `img1` | `-` |
| `dbo.IMGforWomensProduct` | `IX_IMG_Womens_Category_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforWomensProduct` | `IX_IMGforWomensProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.IMGforWomensProduct` | `IXX_IMGforWomensProduct_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `img1` | `-` |
| `dbo.InsertProductListforFemaleKids` | `PK_FemaleKids_CategoryID` | CLUSTERED | PK | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FK_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `CategoryName, ProductName, Pattern, Style, FinalPrice` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_Mens_TotalStock_Active` | NONCLUSTERED | NON-UNIQ | `(TotalStock)` | `-` | `([IsActive]<>'0')` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_TotalStock_Active` | NONCLUSTERED | NON-UNIQ | `(TotalStock)` | `-` | `([IsActive]<>'0')` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_IsActive` | NONCLUSTERED | NON-UNIQ | `(IsActive)` | `-` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_IsActive_Category` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKidsProducts_Paging` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, IsActive, ProductID)` | `(9 cols: CategoryID, ProductName, BrandName, Price, FinalPrice, ...)` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_InsertProductListforFemaleKids_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_Active_Category_Rank` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_ByCategory_Active` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `(43 cols: CategoryName, ProductName, BrandName, Material, Color, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_Ultra` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, IsActive, CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_Active_Category_Rank_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_Product_Paging` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `ProductName, CategoryName, FinalPrice, Price, Discount, Gender, Pattern, Style` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_Category_FemaleKidsGender_Active_Paging` | NONCLUSTERED | NON-UNIQ | `(CategoryName, Gender, IsActive, CategoryID)` | `ProductName, FinalPrice, Price, Discount, Pattern, Style` | `-` |
| `dbo.InsertProductListforFemaleKids` | `IX_FemaleKids_OwnerEmailID_IsActive` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, IsActive)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `PK_MalesKids_CategoryID` | CLUSTERED | PK | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_NormalizedProductName` | NONCLUSTERED | NON-UNIQ | `(NormalizedProductName)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_MK_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `CategoryName, ProductName, Pattern, Style, FinalPrice` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_Mens_TotalStock_Active` | NONCLUSTERED | NON-UNIQ | `(TotalStock)` | `-` | `([IsActive]<>'0')` |
| `dbo.InsertProductListforMalesKids` | `IX_MalesKids_TotalStock_Active` | NONCLUSTERED | NON-UNIQ | `(TotalStock)` | `-` | `([IsActive]<>'0')` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_IsActive` | NONCLUSTERED | NON-UNIQ | `(IsActive)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_IsActive_Category` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_InsertProductListforMalesKids_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_Active_Category_Rank` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_ByCategory_Active` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `(43 cols: CategoryName, ProductName, BrandName, Material, Color, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_Seller_ActiveOnly` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, CategoryID)` | `-` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_Active_Category_Rank_FAST` | NONCLUSTERED | NON-UNIQ | `(CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_Active_Category_Rank_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforMalesKids` | `IX_MaleKids_Product_Paging` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `ProductName, CategoryName, FinalPrice, Price, Discount, Gender, Pattern, Style` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_Category_MaleKidsGender_Active_Paging` | NONCLUSTERED | NON-UNIQ | `(CategoryName, Gender, IsActive, CategoryID)` | `ProductName, FinalPrice, Price, Discount, Pattern, Style` | `-` |
| `dbo.InsertProductListforMalesKids` | `IX_MalesKids_OwnerEmailID_IsActive` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, IsActive)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `PK_Mens_CategoryID` | CLUSTERED | PK | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `IX_Mens_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `UX_Mens_ProductId` | NONCLUSTERED | UNIQUE | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `IX_MP_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `CategoryName, ProductName, Pattern, Style, FinalPrice` | `-` |
| `dbo.InsertProductListforMens` | `IX_Mens_IsActive` | NONCLUSTERED | NON-UNIQ | `(IsActive)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `IX_Mens_IsActive_Category` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `IX_InsertProductListforMens_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforMens` | `IX_Mens_Active_Category_Rank` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `-` |
| `dbo.InsertProductListforMens` | `IX_Mens_ByCategory_Active` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `(43 cols: CategoryName, ProductName, BrandName, Material, Color, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforMens` | `IX_Mens_Active_Category_Rank_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforMens` | `IX_Mens_Product_Paging` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `ProductName, CategoryName, FinalPrice, Price, Discount, Gender, Pattern, Style` | `-` |
| `dbo.InsertProductListforMens` | `IX_Category_MensGender_Active_Paging` | NONCLUSTERED | NON-UNIQ | `(CategoryName, Gender, IsActive, CategoryID)` | `ProductName, FinalPrice, Price, Discount, Pattern, Style` | `-` |
| `dbo.InsertProductListforMens` | `IX_Mens_OwnerEmailID_IsActive` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, IsActive)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `PK_WoMens_CategoryID` | CLUSTERED | PK | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_WoMens_CategoryID` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_IsActive_Stock` | NONCLUSTERED | NON-UNIQ | `(IsActive)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_WP_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `CategoryName, ProductName, Pattern, Style, FinalPrice` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_WoMens_TotalStock_Active` | NONCLUSTERED | NON-UNIQ | `(TotalStock)` | `-` | `([IsActive]<>'0')` |
| `dbo.InsertProductListforWoMens` | `IX_WoMens_IsActive` | NONCLUSTERED | NON-UNIQ | `(IsActive)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_WoMens_IsActive_Category` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_InsertProductListforWoMens_CategoryID` | NONCLUSTERED | UNIQUE | `(CategoryID)` | `-` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_WomensProducts_Active_Product` | NONCLUSTERED | NON-UNIQ | `(IsActive, ProductName)` | `(9 cols: CategoryID, CategoryName, Pattern, Style, Size, ...)` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_Womens_ByCategory_Active` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `(43 cols: CategoryName, ProductName, BrandName, Material, Color, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforWoMens` | `IX_Womens_Active_Category_Rank_COMPRESSED` | NONCLUSTERED | NON-UNIQ | `(CategoryID, Rank)` | `(9 cols: CategoryName, ProductName, Pattern, Style, Size, ...)` | `([IsActive]='Yes')` |
| `dbo.InsertProductListforWoMens` | `IX_Womens_Paging_NoNormalized` | NONCLUSTERED | NON-UNIQ | `(CategoryID, IsActive)` | `ProductName, CategoryName, FinalPrice, Price, Discount, Gender, Pattern, Style` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_WOMENS_Product_Paging` | NONCLUSTERED | NON-UNIQ | `(ProductName, IsActive, CategoryID)` | `CategoryName, FinalPrice, Price, Discount, Gender, Pattern, Style` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_Category_WomesGender_Active_Paging` | NONCLUSTERED | NON-UNIQ | `(CategoryName, Gender, IsActive, CategoryID)` | `ProductName, FinalPrice, Price, Discount, Pattern, Style` | `-` |
| `dbo.InsertProductListforWoMens` | `IX_Womens_OwnerEmailID_IsActive` | NONCLUSTERED | NON-UNIQ | `(OwnerEmailId, IsActive)` | `-` | `-` |
| `dbo.Length` | `PK_Length` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.Materials` | `PK_Materials` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.Neckstyle` | `PK_Neckstyle` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.Pattern` | `PK_Pattern` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.ProductListforFemaleKids` | `PK_ProductListforKids` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.ProductListforMale` | `PK_ProductListforMale` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.ProductListforMaleKids` | `PK_ProductListforMaleKids` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.ProductListforwomens` | `PK_ProductList` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.ProductRatings` | `PK__ProductR__3214EC07FB6C55DC` | CLUSTERED | PK | `(Id)` | `-` | `-` |
| `dbo.ProductRatings` | `IX_ProductRatings_ProductId` | NONCLUSTERED | NON-UNIQ | `(ProductId)` | `RatingValue, ReviewerCount, CreatedDate` | `-` |
| `dbo.SearchKeywords` | `PK__SearchKe__1D3264F7A6CF69BB` | CLUSTERED | PK | `(Keyword)` | `-` | `-` |
| `dbo.SearchSynonyms` | `PK__SearchSy__F40DEBAE58B1BCBF` | CLUSTERED | PK | `(SearchWord)` | `-` | `-` |
| `dbo.SleeveType` | `PK_SleeveType` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.Style` | `PK_Style` | CLUSTERED | PK | `(id)` | `-` | `-` |
| `dbo.v_FemaleKids_TotalStock` | `IX_v_Femalekids_PK` | CLUSTERED | UNIQUE | `(CategoryID)` | `-` | `-` |
| `dbo.v_MaleKids_TotalStock` | `IX_v_Malekids_PK` | CLUSTERED | UNIQUE | `(CategoryID)` | `-` | `-` |
| `dbo.v_WoMens_TotalStock` | `IX_v_WoMens_PK` | CLUSTERED | UNIQUE | `(CategoryID)` | `-` | `-` |

</details>

<details><summary>All 23 indexes in __________02PhilowinsCart</summary>

| Object | Index Name | Type | Unique/PK | Key Columns | Included Columns | Filter |
|---|---|---|---|---|---|---|
| `dbo.CartforallCustomers` | `PK_CartforallCustomers` | CLUSTERED | PK | `(CartId)` | `-` | `-` |
| `dbo.CartforallCustomers` | `IX_Cart_UserProduct` | NONCLUSTERED | NON-UNIQ | `(UserEmailid, ProductId)` | `-` | `-` |
| `dbo.CartforallCustomers` | `IX_Cart_Mobile_Status` | NONCLUSTERED | NON-UNIQ | `(MobileNo, PaymentStatus, OrderPlacedStatus)` | `-` | `-` |
| `dbo.CartforallCustomers` | `IX_Cart_User_Status` | NONCLUSTERED | NON-UNIQ | `(MobileNo, PaymentStatus, OrderPlacedStatus)` | `CartId, ProductId, ProductTitle, Quantity, Price, Size, Color` | `-` |
| `dbo.CartforallCustomers` | `IX_Cart_Product_Mobile_Size` | NONCLUSTERED | NON-UNIQ | `(ProductId, MobileNo, Size)` | `OrderPlacedStatus, PaymentStatus` | `-` |
| `dbo.CustomersDeliveryAddress` | `IX_CustomersDeliveryAddress_Default` | NONCLUSTERED | NON-UNIQ | `(UserEmailid, DefaultAddress)` | `(11 cols: HouseNo, Street, VillageandTwonship, City, District, ...)` | `-` |
| `dbo.OrderPaymentsConfirmation` | `PK__OrderPay__3214EC07F7C2107B` | CLUSTERED | PK | `(Id)` | `-` | `-` |
| `dbo.OrderPaymentsConfirmation` | `IX_OrderPaymentsConfirmation_CustomerPhone` | NONCLUSTERED | NON-UNIQ | `(CustomerPhone)` | `-` | `-` |
| `dbo.OrderPaymentsConfirmation` | `IX_OrderPaymentsConfirmation_OrderId` | NONCLUSTERED | NON-UNIQ | `(OrderId)` | `-` | `-` |
| `dbo.OrderPaymentsConfirmation` | `IX_OPC_ProductId_PAID_FAST` | NONCLUSTERED | NON-UNIQ | `(ProductId)` | `OrderId, ProductQuantity, PaymentStatus` | `([PaymentStatus]='PAID')` |
| `dbo.OrderPaymentsConfirmation` | `IX_OPC_OrderId_PAID` | NONCLUSTERED | NON-UNIQ | `(OrderId)` | `ProductId, ProductQuantity, PaymentStatus` | `([PaymentStatus]='PAID')` |
| `dbo.OrderPaymentsConfirmation` | `IX_OPC_User_Category` | NONCLUSTERED | NON-UNIQ | `(CustomerPhone, ProductId)` | `PaymentMode, PaymentStatus` | `-` |
| `dbo.OrderPaymentsConfirmation` | `IX_OPC_User_Product` | NONCLUSTERED | NON-UNIQ | `(CustomerPhone, ProductId)` | `PaymentMode, PaymentStatus` | `-` |
| `dbo.OrderPaymentsConfirmation` | `IX_OrderPaymentsConfirmation_Paid_Owner` | NONCLUSTERED | NON-UNIQ | `(ProductOwnerEmailId, CreatedOn)` | `(10 cols: OrderId, ProductTitle, ProductId, ProductSize, ProductColor, ...)` | `([PaymentStatus]='PAID')` |
| `dbo.OrderPaymentsConfirmation` | `IX_OrderPaymentsConfirmation_PaidOwner` | NONCLUSTERED | NON-UNIQ | `(ProductOwnerEmailId, PaymentStatus, CreatedOn)` | `CustomerEmail` | `-` |
| `dbo.OrderPaymentsConfirmation` | `IX_OPC_PaidOnly` | NONCLUSTERED | NON-UNIQ | `(ProductOwnerEmailId)` | `-` | `([PaymentStatus]='PAID')` |
| `dbo.OrderPaymentsConfirmation` | `IX_OPC_PendingOnly` | NONCLUSTERED | NON-UNIQ | `(ProductOwnerEmailId)` | `-` | `([PaymentStatus]='Pending')` |
| `dbo.OrderPaymentsConfirmation` | `IX_Orders_Email_Date` | NONCLUSTERED | NON-UNIQ | `(ProductOwnerEmailId, CreatedOn)` | `TotalAmount, PaymentStatus` | `-` |
| `dbo.Orders` | `PK__Orders__3214EC0743563CEA` | CLUSTERED | PK | `(Id)` | `-` | `-` |
| `dbo.Orders` | `UQ__Orders__C3905BCEED74474E` | NONCLUSTERED | UQ_CON | `(OrderId)` | `-` | `-` |
| `dbo.ProductViewHistory` | `PK__ProductV__3214EC07D69FA2EE` | CLUSTERED | PK | `(Id)` | `-` | `-` |
| `dbo.ProductViewHistory` | `IDX_View_User_Category` | NONCLUSTERED | NON-UNIQ | `(UserId, CategoryID)` | `-` | `-` |
| `dbo.ProductViewHistory` | `IX_PVH_User_Category` | NONCLUSTERED | NON-UNIQ | `(UserId, CategoryID)` | `-` | `-` |

</details>

<details><summary>All indexes in __________03PhilowinsLogger (1) and __________04PhilowinsElectronics (9)</summary>

| DB & Object | Index Name | Type | Unique/PK | Key Columns | Included Columns | Filter |
|---|---|---|---|---|---|---|
| `03: dbo.ELMAH_ErrorLogger` | `PK__ELMAH_Er__35856A2A001EB30E` | CLUSTERED | PK | `(ErrorId)` | `-` | `-` |
| `04: dbo.ElecronicsProductImages` | `PK_ElecronicsProductImages` | CLUSTERED | PK | `(Id)` | `-` | `-` |
| `04: dbo.ElecronicsProductImages` | `IX_ElectronicsImages_Category` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `Img1, Img2, Img3, Img4, Img5` | `-` |
| `04: dbo.ElecronicsProductImages` | `IX_ElectronicsImage_Fast` | NONCLUSTERED | NON-UNIQ | `(CategoryID, ProductOwnerEmail)` | `Img1` | `-` |
| `04: dbo.ElectronicsProducts` | `PK__Electron__3214EC0745EA8DA7` | CLUSTERED | PK | `(Id)` | `-` | `-` |
| `04: dbo.ElectronicsProducts` | `UQ__Electron__19093A2A910A372D` | NONCLUSTERED | UQ_CON | `(CategoryID)` | `-` | `-` |
| `04: dbo.ElectronicsProducts` | `IX_ElectronicsProducts_UltraFast` | NONCLUSTERED | NON-UNIQ | `(CategoryID)` | `Id, ProductList, FinalPrice, MRPPrice, Discount, TotalStock` | `([IsActive]='Yes')` |
| `04: dbo.ElectronicsProducts` | `IX_ElectronicsProducts_ProductList` | NONCLUSTERED | NON-UNIQ | `(ProductList, Id)` | `(9 cols: CategoryID, ProductType, FinalPrice, BrandName, MRPPrice, ...)` | `([IsActive]='Yes')` |
| `04: dbo.ElectronicsProducts` | `IX_ElectronicsProducts_Filter_Paging` | NONCLUSTERED | NON-UNIQ | `(IsActive, ProductList, Id)` | `(9 cols: CategoryID, ProductType, FinalPrice, MRPPrice, Discount, ...)` | `-` |
| `04: dbo.ElectronicsProducts` | `IX_Electronics_Search_Paging` | NONCLUSTERED | NON-UNIQ | `(IsActive, CategotyType, CategoryID)` | `BrandName, Color, ProductList, FinalPrice, MRPPrice, Discount` | `-` |

</details>
