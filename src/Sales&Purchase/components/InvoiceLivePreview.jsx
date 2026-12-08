import React from "react";

const InvoiceLivePreview = ({
  formData,
  printSettings,
  dealers,
  products,
  categories,
  subcategories,
  brands,
}) => {
  // Get dealer info
  const dealer = dealers?.find((d) => d._id === formData.dealerId);

  // Debug logging
  console.log("🔍 InvoiceLivePreview Debug:");
  console.log("  - Categories:", categories?.length || 0, categories);
  console.log("  - Subcategories:", subcategories?.length || 0, subcategories);
  console.log("  - Brands:", brands?.length || 0, brands);
  console.log("  - Products:", products?.length || 0);
  console.log("  - Items:", formData.items?.length || 0);
  if (formData.items?.length > 0) {
    console.log("  - First item:", formData.items[0]);
    console.log("    - category:", formData.items[0].category);
    console.log("    - subcategory:", formData.items[0].subcategory);
    console.log("    - brand:", formData.items[0].brand);
  }

  // Helper function to get name from ID
  const getCategoryName = (categoryId) => {
    if (!categoryId) return "-";
    console.log("  🔎 Looking up category:", categoryId);
    const category = categories?.find((c) => c._id === categoryId);
    console.log("  ✅ Found category:", category?.name || "NOT FOUND");
    return category?.name || categoryId;
  };

  const getSubcategoryName = (subcategoryId) => {
    if (!subcategoryId) return "-";
    console.log("  🔎 Looking up subcategory:", subcategoryId);
    const subcategory = subcategories?.find((s) => s._id === subcategoryId);
    console.log("  ✅ Found subcategory:", subcategory?.name || "NOT FOUND");
    return subcategory?.name || subcategoryId;
  };

  const getBrandName = (brandId) => {
    if (!brandId) return "-";
    console.log("  🔎 Looking up brand:", brandId);
    const brand = brands?.find((b) => b._id === brandId);
    console.log("  ✅ Found brand:", brand?.name || "NOT FOUND");
    return brand?.name || brandId;
  };

  // Get product details from products array
  const getProductDetails = (item) => {
    const product = products?.find((p) => p._id === item.product);

    // Extract IDs - handle both string IDs and populated objects
    const categoryId =
      typeof item.category === "object" && item.category !== null
        ? item.category._id
        : item.category || product?.category;

    const subcategoryId =
      typeof item.subcategory === "object" && item.subcategory !== null
        ? item.subcategory._id
        : item.subcategory || product?.subcategory;

    const brandId =
      typeof item.brand === "object" && item.brand !== null
        ? item.brand._id
        : item.brand || product?.brand;

    console.log("  📦 getProductDetails for item:", item.productName);
    console.log(
      "    - Raw category:",
      item.category,
      "Type:",
      typeof item.category
    );
    console.log("    - Extracted categoryId:", categoryId);
    console.log(
      "    - Raw subcategory:",
      item.subcategory,
      "Type:",
      typeof item.subcategory
    );
    console.log("    - Extracted subcategoryId:", subcategoryId);
    console.log("    - Raw brand:", item.brand, "Type:", typeof item.brand);
    console.log("    - Extracted brandId:", brandId);

    return {
      category: getCategoryName(categoryId),
      subcategory: getSubcategoryName(subcategoryId),
      brand: getBrandName(brandId),
    };
  };

  const getCanonicalLineTotal = (item) => {
    const persistedTotal = Number(item.totalPrice);
    if (Number.isFinite(persistedTotal) && persistedTotal >= 0) return persistedTotal;
    const quantity = Number(item.quantity || 0);
    const mrp = Number(item.mrp ?? item.unitPrice ?? 0);
    return quantity * mrp - Number(item.discountAmount || 0);
  };

  // Dealer Invoice amounts are GST-inclusive and server-canonical. Never
  // reconstruct them from additive discount percentages in the customer print.
  const subtotal = formData.items.reduce((sum, item) => {
    const quantity = Number(item.quantity || 0);
    const mrp = Number(item.mrp ?? item.unitPrice ?? 0);
    return sum + quantity * mrp;
  }, 0);
  const totalDiscount = formData.items.reduce(
    (sum, item) => sum + Number(item.discountAmount || 0),
    0
  );
  const totalGst = formData.items.reduce(
    (sum, item) => sum + Number(item.gstAmount || 0),
    0
  );
  
  // Service charges calculations — only rows tied to a selected master charge are
  // persisted, so incomplete rows must not be shown in the preview either.
  const appliedServiceCharges = (formData.serviceCharges || []).filter(
    (sc) => sc && sc.serviceChargeId && sc.chargeName
  );
  const serviceChargesTax = appliedServiceCharges.reduce(
    (sum, sc) => sum + Number(sc.taxAmount || 0),
    0
  );
  const serviceChargesTotal = appliedServiceCharges.reduce(
    (sum, sc) => sum + Number(sc.totalAmount || 0),
    0
  );
  
  const productGrandTotal = formData.items.reduce(
    (sum, item) => sum + getCanonicalLineTotal(item),
    0
  );
  const grandTotal = productGrandTotal + serviceChargesTotal;
  const taxableTotal = grandTotal - totalGst - serviceChargesTax;
  const hasOneTimePriceIncrease = formData.items.some(
    (item) => Number(item.oneTimePriceIncreasePercentage || 0) > 0
      || Number(item.oneTimePriceIncreaseAmount || 0) > 0
  );

  // Font size classes
  const fontSizeClasses = {
    small: "text-[10px]",
    medium: "text-xs",
    large: "text-sm",
  };

  const fontSize =
    fontSizeClasses[printSettings.fontSize] || fontSizeClasses.medium;
  const isCompact = printSettings.compactMode;

  // Count visible columns to adjust layout
  const visibleColumns = [
    printSettings.showSerialNumber,
    printSettings.showProductCode,
    printSettings.showProductName,
    printSettings.showDescription,
    printSettings.showHSNCode,
    printSettings.showCategory,
    printSettings.showSubcategory,
    printSettings.showBrand,
    printSettings.showUnit,
    printSettings.showAlternateUnit,
    printSettings.showQuantity,
    printSettings.showRate,
    printSettings.showInternalRate,
    printSettings.showDiscount,
    printSettings.showGST,
    printSettings.showAmount,
    printSettings.showTotal,
  ].filter(Boolean).length;

  const isWideTable = visibleColumns > 10;

  return (
    <div
      className={`bg-white border-2 border-gray-300 rounded-lg shadow-xl ${
        printSettings.orientation === "landscape"
          ? "w-full"
          : "max-w-full mx-auto"
      } ${fontSize} ${isWideTable ? "overflow-x-auto" : ""}`}
    >
      <div className={`${isCompact ? "p-4" : "p-8"}`}>
        {/* Company Header */}
        {printSettings.showCompanyLogo && (
          <div className={`text-center ${isCompact ? "mb-2" : "mb-4"}`}>
            <img 
              src="/logo.jpeg" 
              alt="Jain Impex Logo" 
              className="h-16 w-auto mx-auto object-contain"
              onError={(e) => {
                // Fallback to initials if logo fails to load
                e.target.style.display = 'none';
                e.target.nextSibling.style.display = 'flex';
              }}
            />
            <div 
              className="h-12 w-12 bg-blue-600 rounded-full mx-auto flex items-center justify-center text-white font-bold text-xl"
              style={{ display: 'none' }}
            >
              JI
            </div>
          </div>
        )}

        {printSettings.showCompanyDetails && (
          <div className={`text-center ${isCompact ? "mb-3" : "mb-6"}`}>
            <h1 className="text-2xl font-bold text-gray-900">JAIN INPEX</h1>
            <p className="text-gray-600 mt-1">Plumbing & Hardware Solutions</p>
            <p className="text-gray-500 text-xs mt-1">
              Address Line 1, City, State - 560046
              <br />
              Phone: +91 98765 43210 | Email: info@jaininpex.com
            </p>
          </div>
        )}

        <div className="border-t-2 border-gray-300 my-4"></div>

        {/* Invoice Details */}
        <div
          className={`grid grid-cols-2 gap-4 ${isCompact ? "mb-3" : "mb-6"}`}
        >
          <div>
            {printSettings.showInvoiceNumber && (
              <div className="mb-2">
                <span className="font-semibold text-gray-700">Invoice #:</span>
                <span className="ml-2">
                  {formData.invoiceNumber || "INV-XXXX-XXXX"}
                </span>
              </div>
            )}
            {printSettings.showInvoiceDate && (
              <div className="mb-2">
                <span className="font-semibold text-gray-700">Date:</span>
                <span className="ml-2">
                  {new Date().toLocaleDateString("en-IN")}
                </span>
              </div>
            )}
            {printSettings.showDueDate && formData.creditDays && (
              <div className="mb-2">
                <span className="font-semibold text-gray-700">Due Date:</span>
                <span className="ml-2">
                  {new Date(
                    Date.now() + formData.creditDays * 24 * 60 * 60 * 1000
                  ).toLocaleDateString("en-IN")}
                </span>
              </div>
            )}
          </div>

          {/* Customer Info */}
          {printSettings.showCustomerInfo && (
            <div className="text-right">
              <h3 className="font-semibold text-gray-700 mb-2">Bill To:</h3>
              <p className="font-medium">
                {formData.customerInfo.name || dealer?.name || "Customer Name"}
              </p>
              <p className="text-gray-600 text-xs mt-1">
                {formData.customerInfo.address ||
                  dealer?.address ||
                  "Customer Address"}
              </p>
              <p className="text-gray-600 text-xs">
                Phone: {formData.customerInfo.phone || dealer?.phone || "N/A"}
              </p>
              {printSettings.showCustomerGST && (
                <p className="text-gray-600 text-xs">
                  GST: {formData.customerInfo.gst || dealer?.gst || "N/A"}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-gray-300 my-4"></div>

        {/* Items Table */}
        <div className={`overflow-x-auto ${isWideTable ? "max-w-full" : ""}`}>
          <table
            className={`w-full border-collapse ${
              isWideTable ? "text-[10px]" : ""
            }`}
          >
            <thead>
              <tr className="bg-gray-100 border-b-2 border-gray-300">
                {printSettings.showSerialNumber && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    S.No
                  </th>
                )}
                {printSettings.showProductCode && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    Code
                  </th>
                )}
                {printSettings.showProductName && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    Product
                  </th>
                )}
                {printSettings.showDescription && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    Description
                  </th>
                )}
                {printSettings.showHSNCode && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    HSN
                  </th>
                )}
                {printSettings.showBrand && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    Brand
                  </th>
                )}
                {printSettings.showCategory && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    Category
                  </th>
                )}
                {printSettings.showSubcategory && (
                  <th className="text-left p-1.5 font-semibold whitespace-nowrap">
                    Subcategory
                  </th>
                )}
                {printSettings.showUnit && (
                  <th className="text-center p-1.5 font-semibold whitespace-nowrap">
                    Unit
                  </th>
                )}
                {printSettings.showQuantity && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    Qty
                  </th>
                )}
                {printSettings.showRate && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    Rate
                  </th>
                )}
                {printSettings.showInternalRate && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    Int. Rate
                  </th>
                )}
                {printSettings.showDiscount && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    Disc%
                  </th>
                )}
                {printSettings.showGST && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    GST%
                  </th>
                )}
                {printSettings.showAmount && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    Amount
                  </th>
                )}
                {printSettings.showTotal && (
                  <th className="text-right p-1.5 font-semibold whitespace-nowrap">
                    Total
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {formData.items && formData.items.length > 0 ? (
                formData.items.map((item, index) => {
                  const quantity = Number(item.quantity || 0);
                  const itemTotal = getCanonicalLineTotal(item);
                  const itemGst = Number(item.gstAmount || 0);
                  const itemTaxableAmount = itemTotal - itemGst;
                  const itemHasOneTimePriceIncrease = Number(item.oneTimePriceIncreasePercentage || 0) > 0
                    || Number(item.oneTimePriceIncreaseAmount || 0) > 0;
                  // For the exceptional line, customer-facing Rate is the actual
                  // adjusted selling rate. The internal increase itself is never rendered.
                  const displayedRate = itemHasOneTimePriceIncrease && quantity > 0
                    ? itemTotal / quantity
                    : Number(item.unitPrice || 0);
                  const productDetails = getProductDetails(item);

                  return (
                    <tr
                      key={index}
                      className="border-b border-gray-200 hover:bg-gray-50"
                    >
                      {printSettings.showSerialNumber && (
                        <td className="p-1.5">{index + 1}</td>
                      )}
                      {printSettings.showProductCode && (
                        <td className="p-1.5 text-gray-700">
                          {item.productCode || "N/A"}
                        </td>
                      )}
                      {printSettings.showProductName && (
                        <td className="p-1.5 font-medium">
                          {item.productName || "Product"}
                        </td>
                      )}
                      {printSettings.showDescription && (
                        <td className="p-1.5 text-gray-600">
                          {item.description || "-"}
                        </td>
                      )}
                      {printSettings.showHSNCode && (
                        <td className="p-1.5 text-gray-700">
                          {item.HSNCode || "N/A"}
                        </td>
                      )}
                      {printSettings.showBrand && (
                        <td className="p-1.5 text-gray-600">
                          {productDetails.brand}
                        </td>
                      )}
                      {printSettings.showCategory && (
                        <td className="p-1.5 text-gray-600">
                          {productDetails.category}
                        </td>
                      )}
                      {printSettings.showSubcategory && (
                        <td className="p-1.5 text-gray-600">
                          {productDetails.subcategory}
                        </td>
                      )}
                      {printSettings.showUnit && (
                        <td className="p-1.5 text-center text-gray-700">
                          {item.unit || "PCS"}
                        </td>
                      )}
                      {printSettings.showQuantity && (
                        <td className="p-1.5 text-right font-medium">
                          {item.quantity || 0}
                          {printSettings.showAlternateUnit && item.alternateUnit && item.alternateUnitQuantity && (
                            <div className="text-xs text-gray-500 font-normal">
                              = {(item.quantity / item.alternateUnitQuantity).toFixed(2)} {item.alternateUnit}
                            </div>
                          )}
                        </td>
                      )}
                      {printSettings.showRate && (
                        <td className="p-1.5 text-right whitespace-nowrap">
                          ₹
                          {displayedRate.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })}
                        </td>
                      )}
                      {printSettings.showInternalRate && (
                        <td className="p-1.5 text-right whitespace-nowrap text-gray-600">
                          {item.internalRate || "-"}
                        </td>
                      )}
                      {printSettings.showDiscount && (
                        <td className="p-1.5 text-right text-green-600">
                          {itemHasOneTimePriceIncrease
                            ? "—"
                            : `${Number(item.effectiveDiscountPercentage ?? item.discountPercentage ?? 0).toFixed(2)}%`}
                        </td>
                      )}
                      {printSettings.showGST && (
                        <td className="p-1.5 text-right">{item.gst || 0}%</td>
                      )}
                      {printSettings.showAmount && (
                        <td className="p-1.5 text-right whitespace-nowrap">
                          ₹
                          {itemTaxableAmount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                      )}
                      {printSettings.showTotal && (
                        <td className="p-1.5 text-right font-semibold whitespace-nowrap">
                          ₹
                          {itemTotal.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="20" className="p-4 text-center text-gray-500">
                    No items added yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t-2 border-gray-300 my-4"></div>

        {/* Totals Section */}
        <div className="flex justify-end">
          <div className="w-80">
            <div className="space-y-2">
              {!hasOneTimePriceIncrease && (
                <div className="flex justify-between text-gray-700">
                  <span>MRP Subtotal:</span>
                  <span>
                    ₹
                    {subtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
              {!hasOneTimePriceIncrease && totalDiscount > 0 && (
                <div className="flex justify-between text-green-700 font-semibold">
                  <span>Total Discount:</span>
                  <span>
                    - ₹
                    {totalDiscount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-gray-700">
                <span>Taxable Amount:</span>
                <span>
                  ₹
                  {taxableTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              <div className="flex justify-between text-gray-700">
                <span>GST (Included):</span>
                <span>
                  ₹
                  {totalGst.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
              
              {/* Service Charges Section */}
              {appliedServiceCharges.length > 0 && (
                <>
                  <div className="border-t border-gray-300 mt-2 pt-2">
                    <div className="text-sm font-semibold text-purple-700 mb-1">Service Charges</div>
                    {appliedServiceCharges.map((sc, idx) => (
                      <div key={idx} className="flex justify-between text-gray-700 text-sm mb-1">
                        <span className="text-purple-700">{sc.chargeName}</span>
                        <span>₹{Number(sc.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                      </div>
                    ))}
                    {serviceChargesTax > 0 && (
                      <div className="flex justify-between text-gray-600 text-xs">
                        <span>Service Charges Tax:</span>
                        <span>₹{serviceChargesTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-purple-700 font-semibold text-sm border-t border-purple-200 pt-1 mt-1">
                      <span>Service Charges Total:</span>
                      <span>₹{serviceChargesTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                </>
              )}
              
              <div className="border-t-2 border-gray-300 pt-2 flex justify-between font-bold text-lg">
                <span>Grand Total:</span>
                <span>
                  ₹
                  {grandTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            {printSettings.showPointsEarned && formData.totalPoints > 0 && (
              <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-center">
                <span className="text-yellow-800 font-semibold">
                  🎁 Points Earned: {formData.totalPoints}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Applied Schemes */}
        {printSettings.showSchemes &&
          formData.items.some((item) => (
            item.appliedDiscounts?.length > 0
            && Number(item.oneTimePriceIncreasePercentage || 0) <= 0
            && Number(item.oneTimePriceIncreaseAmount || 0) <= 0
          )) && (
            <div
              className={`${
                isCompact ? "mt-3" : "mt-6"
              } p-3 bg-green-50 border border-green-200 rounded`}
            >
              <h4 className="font-semibold text-green-800 mb-2">
                Applied Discounts:
              </h4>
              <div className="space-y-2">
                {formData.items.map((item, idx) => {
                  if (!item.appliedDiscounts || item.appliedDiscounts.length === 0
                      || Number(item.oneTimePriceIncreasePercentage || 0) > 0
                      || Number(item.oneTimePriceIncreaseAmount || 0) > 0) return null;
                  
                  const discount = item.appliedDiscounts[0];
                  const directDiscount = discount.directDiscountPercentage || 0;
                  const dealerExtra = item.dealerExtraDiscount || 0;
                  const selectedLevels = item.selectedDiscountLevels || [];
                  const manualLevels = item.manualDiscountLevels || {};
                  
                  // Calculate level discounts
                  const levelDiscounts = selectedLevels.map(levelName => {
                    const level = discount.levels?.find(l => l.levelName === levelName);
                    const manualPercentage = manualLevels[levelName];
                    const percentage = manualPercentage !== undefined ? manualPercentage : (level?.discountPercentage || 0);
                    return { levelName, percentage };
                  });
                  
                  return (
                    <div key={idx} className="text-sm border-b border-green-200 pb-2 last:border-0">
                      <div className="font-medium text-green-900 mb-1">• {item.productName}:</div>
                      <div className="pl-4 space-y-0.5">
                        {directDiscount > 0 && (
                          <div className="text-green-700">
                            ✓ Direct: {directDiscount}%
                          </div>
                        )}
                        {levelDiscounts.map(({ levelName, percentage }) => (
                          <div key={levelName} className="text-blue-700">
                            ✓ {levelName}: {percentage}%
                          </div>
                        ))}
                        {dealerExtra > 0 && (
                          <div className="text-orange-700">
                            ✓ Dealer Extra: {dealerExtra}%
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        <div className="border-t border-gray-300 my-6"></div>

        {/* Footer Sections */}
        <div className="grid grid-cols-2 gap-6">
          {printSettings.showBankDetails && (
            <div>
              <h4 className="font-semibold text-gray-700 mb-2">
                Bank Details:
              </h4>
              <p className="text-xs text-gray-600">
                Bank Name: HDFC Bank
                <br />
                Account No: 1234567890
                <br />
                IFSC Code: HDFC0001234
                <br />
                Branch: Bangalore
              </p>
            </div>
          )}

          {printSettings.showTermsAndConditions && (
            <div>
              <h4 className="font-semibold text-gray-700 mb-2">
                Terms & Conditions:
              </h4>
              <p className="text-xs text-gray-600">
                1. Payment due within {formData.creditDays || 30} days
                <br />
                2. Goods once sold will not be taken back
                <br />
                3. Subject to Bangalore jurisdiction
              </p>
            </div>
          )}
        </div>

        {printSettings.showSignature && (
          <div
            className={`flex justify-between ${isCompact ? "mt-6" : "mt-12"}`}
          >
            <div>
              <div className="border-t border-gray-400 pt-2 w-48 text-center text-xs text-gray-600">
                Customer Signature
              </div>
            </div>
            <div>
              <div className="border-t border-gray-400 pt-2 w-48 text-center text-xs text-gray-600">
                Authorized Signatory
              </div>
            </div>
          </div>
        )}

        {/* Footer Note */}
        <div className="mt-6 text-center text-xs text-gray-500">
          This is a computer-generated invoice and does not require a signature
        </div>
      </div>
    </div>
  );
};

export default InvoiceLivePreview;
