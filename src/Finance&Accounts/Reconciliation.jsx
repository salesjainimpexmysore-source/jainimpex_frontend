// import React, { useState, useEffect } from "react";
// import {
//   Search,
//   Eye,
//   AlertCircle,
//   FileText,
//   ChevronDown,
//   ChevronUp,
// } from "lucide-react";

// // --- Mock Data ---
// const companies = [
//   { id: "c1", name: "AquaFlow Sanitary Solutions" },
//   { id: "c2", name: "Premium Bath Fittings Ltd." },
//   { id: "c3", name: "EcoPlumb Water Systems" },
//   { id: "c4", name: "Global Suppliers Inc." },
//   { id: "c5", name: "Tech Materials Co." },
// ];
// const products = [
//   { id: "p1", name: "Ceramic Wash Basin" },
//   { id: "p2", name: "Wall Mounted WC" },
//   { id: "p3", name: "Chrome Plated Tap Set" },
//   { id: "p4", name: "Shower Panel System" },
//   { id: "p5", name: "PVC Plumbing Pipe (6m)" },
//   { id: "p6", name: "Pencil" },
//   { id: "p7", name: "Notebook" },
// ];
// const purchaseOrders = [
//   {
//     id: "PO-2025-001",
//     companyId: "c1",
//     date: "2025-01-15",
//     lines: [
//       {
//         productId: "p1",
//         quantity: 20,
//         price: 1950,
//         discountRate: 5,
//         discountAmount: 1950 * 20 * 0.05,
//         pointScheme: "Buy 10 get 1 free",
//         quantityPoints: 2,
//       },
//       {
//         productId: "p3",
//         quantity: 35,
//         price: 1350,
//         discountRate: 5.5,
//         discountAmount: 1350 * 35 * 0.055,
//         pointScheme: "8 points per unit",
//         quantityPoints: 35 * 8,
//       },
//     ],
//   },
//   {
//     id: "PO-2025-002",
//     companyId: "c2",
//     date: "2025-01-18",
//     lines: [
//       {
//         productId: "p2",
//         quantity: 15,
//         price: 4450,
//         discountRate: 4.5,
//         discountAmount: 4450 * 15 * 0.045,
//         pointScheme: "15 points per unit",
//         quantityPoints: 15 * 15,
//       },
//       {
//         productId: "p4",
//         quantity: 5,
//         price: 9250,
//         discountRate: 5.4,
//         discountAmount: 9250 * 5 * 0.054,
//         pointScheme: "20 points per unit",
//         quantityPoints: 5 * 20,
//       },
//     ],
//   },
//   {
//     id: "PO-2025-003",
//     companyId: "c3",
//     date: "2025-01-20",
//     lines: [
//       {
//         productId: "p5",
//         quantity: 150,
//         price: 480,
//         discountRate: 4,
//         discountAmount: 480 * 150 * 0.04,
//         pointScheme: "2 points per unit",
//         quantityPoints: 150 * 2,
//       },
//       {
//         productId: "p3",
//         quantity: 25,
//         price: 1350,
//         discountRate: 5.5,
//         discountAmount: 1350 * 25 * 0.055,
//         pointScheme: "8 points per unit",
//         quantityPoints: 25 * 8,
//       },
//     ],
//   },
//   {
//     id: "PO-2025-004",
//     companyId: "c4",
//     date: "2025-01-22",
//     lines: [
//       {
//         productId: "p6",
//         quantity: 100,
//         price: 10,
//         discountRate: 10,
//         discountAmount: 10 * 100 * 0.1,
//         pointScheme: "20 points per 10 units",
//         quantityPoints: (100 / 10) * 20,
//       },
//     ],
//   },
//   {
//     id: "PO-2025-005",
//     companyId: "c5",
//     date: "2025-01-25",
//     lines: [
//       {
//         productId: "p7",
//         quantity: 50,
//         price: 50,
//         discountRate: 5,
//         discountAmount: 50 * 50 * 0.05,
//         pointScheme: "5 points per unit",
//         quantityPoints: 50 * 5,
//       },
//     ],
//   },
//   {
//     id: "PO-2025-006",
//     companyId: "c1",
//     date: "2025-02-01",
//     lines: [
//       {
//         productId: "p2",
//         quantity: 10,
//         price: 4300,
//         discountRate: 6,
//         discountAmount: 4300 * 10 * 0.06,
//         pointScheme: "12 points per unit",
//         quantityPoints: 10 * 12,
//       },
//     ],
//   },
// ];
// const supplierInvoices = [
//   {
//     id: "INV-001",
//     poId: "PO-2025-001",
//     date: "2025-01-20",
//     lines: [
//       {
//         productId: "p1",
//         receivedQuantity: 18,
//         invoicePrice: 2000,
//         discountRate: 4.5,
//         discountAmount: 2000 * 18 * 0.045,
//       },
//       {
//         productId: "p3",
//         receivedQuantity: 35,
//         invoicePrice: 1350,
//         discountRate: 5.5,
//         discountAmount: 1350 * 35 * 0.055,
//       },
//     ],
//   },
//   {
//     id: "INV-002",
//     poId: "PO-2025-002",
//     date: "2025-01-22",
//     lines: [
//       {
//         productId: "p2",
//         receivedQuantity: 14,
//         invoicePrice: 4500,
//         discountRate: 4,
//         discountAmount: 4500 * 14 * 0.04,
//       },
//       {
//         productId: "p4",
//         receivedQuantity: 5,
//         invoicePrice: 9250,
//         discountRate: 5.4,
//         discountAmount: 9250 * 5 * 0.054,
//       },
//     ],
//   },
//   {
//     id: "INV-003",
//     poId: "PO-2025-003",
//     date: "2025-01-25",
//     lines: [
//       {
//         productId: "p5",
//         receivedQuantity: 145,
//         invoicePrice: 500,
//         discountRate: 3.5,
//         discountAmount: 500 * 145 * 0.035,
//       },
//       {
//         productId: "p3",
//         receivedQuantity: 25,
//         invoicePrice: 1350,
//         discountRate: 5.5,
//         discountAmount: 1350 * 25 * 0.055,
//       },
//     ],
//   },
//   {
//     id: "INV-004",
//     poId: "PO-2025-004",
//     date: "2025-01-28",
//     lines: [
//       {
//         productId: "p6",
//         receivedQuantity: 90,
//         invoicePrice: 10,
//         discountRate: 10,
//         discountAmount: 10 * 90 * 0.1,
//       },
//     ],
//   },
//   {
//     id: "INV-005",
//     poId: "PO-2025-005",
//     date: "2025-01-30",
//     lines: [
//       {
//         productId: "p7",
//         receivedQuantity: 48,
//         invoicePrice: 52,
//         discountRate: 4,
//         discountAmount: 52 * 48 * 0.04,
//       },
//     ],
//   },
//   {
//     id: "INV-006",
//     poId: "PO-2025-006",
//     date: "2025-02-05",
//     lines: [
//       {
//         productId: "p2",
//         receivedQuantity: 10,
//         invoicePrice: 4300,
//         discountRate: 6,
//         discountAmount: 4300 * 10 * 0.06,
//       },
//     ],
//   },
// ];

// // --- Component ---
// const Reconciliation = () => {
//   const [selectedSupplier, setSelectedSupplier] = useState("");
//   const [selectedPO, setSelectedPO] = useState("");
//   const [selectedInvoice, setSelectedInvoice] = useState("");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [reconciliationData, setReconciliationData] = useState(null);
//   const [showDetails, setShowDetails] = useState(false);

//   // Get POs for selected supplier
//   const supplierPOs = purchaseOrders.filter((po) => po.companyId === selectedSupplier);
//   // Get invoices for selected PO
//   const poInvoices = supplierInvoices.filter((inv) => inv.poId === selectedPO);

//   // Get company name
//   const getCompanyName = (companyId) => {
//     const company = companies.find((c) => c.id === companyId);
//     return company ? company.name : "Unknown Supplier";
//   };
//   // Get product name
//   const getProductName = (productId) => {
//     const product = products.find((p) => p.id === productId);
//     return product ? product.name : "Unknown Product";
//   };
//   // Format date
//   const formatDate = (dateString) => {
//     return new Date(dateString).toLocaleDateString("en-US", {
//       year: "numeric",
//       month: "short",
//       day: "numeric",
//     });
//   };
//   // Format money
//   const formatMoney = (amount) => {
//     return new Intl.NumberFormat("en-IN", {
//       style: "currency",
//       currency: "INR",
//     }).format(amount);
//   };

//   // Calculate reconciliation data
//   useEffect(() => {
//     if (selectedPO && selectedInvoice) {
//       const po = purchaseOrders.find((p) => p.id === selectedPO);
//       const invoice = supplierInvoices.find((i) => i.id === selectedInvoice);

//       if (po && invoice) {
//         const reconciliationResult = {
//           po: { ...po },
//           invoice: { ...invoice },
//           lines: [],
//           summary: {
//             totalQuantityDiff: 0,
//             totalPriceDiff: 0,
//             totalDiscountRateDiff: 0,
//             totalDiscountAmountDiff: 0,
//             totalPointsDiff: 0,
//             totalAmountDiff: 0,
//           },
//         };

//         // Process each line in PO
//         po.lines.forEach((poLine) => {
//           const invoiceLine = invoice.lines.find(
//             (l) => l.productId === poLine.productId
//           );

//           if (invoiceLine) {
//             // Calculate differences
//             const quantityDiff = poLine.quantity - invoiceLine.receivedQuantity;
//             const priceDiff = poLine.price - invoiceLine.invoicePrice;
//             const discountRateDiff = poLine.discountRate - invoiceLine.discountRate;
//             const discountAmountDiff = poLine.discountAmount - invoiceLine.discountAmount;

//             // Calculate points if applicable
//             let pointsDiff = 0;
//             if (poLine.quantityPoints) {
//               const adjustedPoints =
//                 invoiceLine.receivedQuantity * (poLine.quantityPoints / poLine.quantity);
//               pointsDiff = poLine.quantityPoints - adjustedPoints;
//             }

//             // Calculate total amounts
//             const poTotal = poLine.quantity * poLine.price - poLine.discountAmount;
//             const invoiceTotal =
//               invoiceLine.receivedQuantity * invoiceLine.invoicePrice -
//               invoiceLine.discountAmount;
//             const totalDiff = poTotal - invoiceTotal;

//             // Add to reconciliation lines
//             reconciliationResult.lines.push({
//               productId: poLine.productId,
//               po: { ...poLine },
//               invoice: { ...invoiceLine },
//               differences: {
//                 quantity: quantityDiff,
//                 price: priceDiff,
//                 discountRate: discountRateDiff,
//                 discountAmount: discountAmountDiff,
//                 points: pointsDiff,
//                 total: totalDiff,
//               },
//             });

//             // Update summary
//             reconciliationResult.summary.totalQuantityDiff += quantityDiff;
//             reconciliationResult.summary.totalPriceDiff += priceDiff;
//             reconciliationResult.summary.totalDiscountRateDiff += discountRateDiff;
//             reconciliationResult.summary.totalDiscountAmountDiff += discountAmountDiff;
//             reconciliationResult.summary.totalPointsDiff += pointsDiff;
//             reconciliationResult.summary.totalAmountDiff += totalDiff;
//           } else {
//             // PO line with no matching invoice line
//             reconciliationResult.lines.push({
//               productId: poLine.productId,
//               po: { ...poLine },
//               invoice: null,
//               differences: {
//                 quantity: poLine.quantity,
//                 price: poLine.price,
//                 discountRate: poLine.discountRate,
//                 discountAmount: poLine.discountAmount,
//                 points: poLine.quantityPoints,
//                 total: poLine.quantity * poLine.price - poLine.discountAmount,
//               },
//             });

//             // Update summary
//             reconciliationResult.summary.totalQuantityDiff += poLine.quantity;
//             reconciliationResult.summary.totalPriceDiff += poLine.price;
//             reconciliationResult.summary.totalDiscountRateDiff += poLine.discountRate;
//             reconciliationResult.summary.totalDiscountAmountDiff += poLine.discountAmount;
//             reconciliationResult.summary.totalPointsDiff += poLine.quantityPoints;
//             reconciliationResult.summary.totalAmountDiff +=
//               poLine.quantity * poLine.price - poLine.discountAmount;
//           }
//         });

//         // Check for invoice lines with no matching PO lines
//         invoice.lines.forEach((invoiceLine) => {
//           const hasMatchingPoLine = po.lines.some(
//             (l) => l.productId === invoiceLine.productId
//           );

//           if (!hasMatchingPoLine) {
//             // Invoice line with no matching PO line
//             reconciliationResult.lines.push({
//               productId: invoiceLine.productId,
//               po: null,
//               invoice: { ...invoiceLine },
//               differences: {
//                 quantity: -invoiceLine.receivedQuantity,
//                 price: -invoiceLine.invoicePrice,
//                 discountRate: -invoiceLine.discountRate,
//                 discountAmount: -invoiceLine.discountAmount,
//                 points: 0,
//                 total:
//                   -(
//                     invoiceLine.receivedQuantity * invoiceLine.invoicePrice -
//                     invoiceLine.discountAmount
//                   ),
//               },
//             });

//             // Update summary
//             reconciliationResult.summary.totalQuantityDiff -= invoiceLine.receivedQuantity;
//             reconciliationResult.summary.totalPriceDiff -= invoiceLine.invoicePrice;
//             reconciliationResult.summary.totalDiscountRateDiff -= invoiceLine.discountRate;
//             reconciliationResult.summary.totalDiscountAmountDiff -=
//               invoiceLine.discountAmount;
//             reconciliationResult.summary.totalAmountDiff -=
//               invoiceLine.receivedQuantity * invoiceLine.invoicePrice -
//               invoiceLine.discountAmount;
//           }
//         });

//         setReconciliationData(reconciliationResult);
//       }
//     } else {
//       setReconciliationData(null);
//     }
//   }, [selectedPO, selectedInvoice]);

//   // Filter suppliers based on search term
//   const filteredSuppliers = companies.filter((company) =>
//     company.name.toLowerCase().includes(searchTerm.toLowerCase())
//   );

//   return (
//     <div className="min-h-screen bg-gray-50 p-4 md:p-8">
//       <div className="max-w-7xl mx-auto bg-white rounded-xl shadow-lg p-6 md:p-8">
//         <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-6 flex items-center gap-2">
//           <Eye className="w-6 h-6 md:w-8 md:h-8 text-blue-600" />
//           Supplier Auto Reconciliation
//         </h1>
//         <div className="space-y-6">
//           {/* Supplier Selection */}
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Search Supplier
//               </label>
//               <div className="relative">
//                 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5" />
//                 <input
//                   type="text"
//                   placeholder="Search supplier..."
//                   value={searchTerm}
//                   onChange={(e) => setSearchTerm(e.target.value)}
//                   className="w-full pl-9 md:pl-10 pr-4 py-2 md:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
//                 />
//               </div>
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Select Supplier
//               </label>
//               <select
//                 value={selectedSupplier}
//                 onChange={(e) => {
//                   setSelectedSupplier(e.target.value);
//                   setSelectedPO("");
//                   setSelectedInvoice("");
//                   setReconciliationData(null);
//                 }}
//                 className="w-full px-4 py-2 md:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
//               >
//                 <option value="">Select a supplier</option>
//                 {filteredSuppliers.map((company) => (
//                   <option key={company.id} value={company.id}>
//                     {company.name}
//                   </option>
//                 ))}
//               </select>
//             </div>
//           </div>
//           {/* PO and Invoice Selection */}
//           {selectedSupplier && (
//             <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
//               <div>
//                 <label className="block text-sm font-medium text-gray-700 mb-2">
//                   Select Purchase Order
//                 </label>
//                 <select
//                   value={selectedPO}
//                   onChange={(e) => {
//                     setSelectedPO(e.target.value);
//                     setSelectedInvoice("");
//                     setReconciliationData(null);
//                   }}
//                   className="w-full px-4 py-2 md:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm"
//                 >
//                   <option value="">Select a PO</option>
//                   {supplierPOs.map((po) => (
//                     <option key={po.id} value={po.id}>
//                       {po.id} - {formatDate(po.date)}
//                     </option>
//                   ))}
//                 </select>
//               </div>
//               <div>
//                 <label className="block text-sm font-medium text-gray-700 mb-2">
//                   Select Invoice
//                 </label>
//                 <select
//                   value={selectedInvoice}
//                   onChange={(e) => setSelectedInvoice(e.target.value)}
//                   disabled={!selectedPO}
//                   className="w-full px-4 py-2 md:py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
//                 >
//                   <option value="">Select an invoice</option>
//                   {poInvoices.map((inv) => (
//                     <option key={inv.id} value={inv.id}>
//                       {inv.id} - {formatDate(inv.date)}
//                     </option>
//                   ))}
//                 </select>
//               </div>
//             </div>
//           )}
//           {/* Reconciliation Results */}
//           {reconciliationData && (
//             <div className="mt-8 border rounded-lg overflow-hidden">
//               {/* PO & Invoice Detail Cards */}
//               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 border-b">
//                 {/* PO Details */}
//                 <div className="bg-white rounded shadow p-3">
//                   <div className="text-blue-700 font-semibold mb-1">
//                     PO: {reconciliationData.po.id}
//                   </div>
//                   <div className="text-gray-600 text-sm mb-2">
//                     Supplier: {getCompanyName(reconciliationData.po.companyId)}
//                   </div>
//                   <div className="text-xs text-gray-400 mb-2">
//                     Date: {formatDate(reconciliationData.po.date)}
//                   </div>
//                   <table className="w-full text-xs border">
//                     <thead>
//                       <tr className="bg-gray-100">
//                         <th className="p-1 font-medium">Product</th>
//                         <th className="p-1 font-medium">Qty</th>
//                         <th className="p-1 font-medium">Rate</th>
//                         <th className="p-1 font-medium">Discount</th>
//                         <th className="p-1 font-medium">Points/Scheme</th>
//                       </tr>
//                     </thead>
//                     <tbody>
//                       {reconciliationData.po.lines.map((poLine, idx) => (
//                         <tr key={idx} className={idx % 2 ? "bg-gray-50" : ""}>
//                           <td className="p-1">{getProductName(poLine.productId)}</td>
//                           <td className="p-1">{poLine.quantity}</td>
//                           <td className="p-1">{formatMoney(poLine.price)}</td>
//                           <td className="p-1">{formatMoney(poLine.discountAmount)}</td>
//                           <td className="p-1">
//                             {poLine.pointScheme}
//                             {poLine.quantityPoints ? (
//                               <span className="text-gray-500 ml-1">
//                                 ({poLine.quantityPoints})
//                               </span>
//                             ) : null}
//                           </td>
//                         </tr>
//                       ))}
//                     </tbody>
//                   </table>
//                 </div>
//                 {/* Invoice Details */}
//                 <div className="bg-white rounded shadow p-3">
//                   <div className="text-green-700 font-semibold mb-1">
//                     Invoice: {reconciliationData.invoice.id}
//                   </div>
//                   <div className="text-gray-600 text-sm mb-2">
//                     Linked PO: {reconciliationData.invoice.poId}
//                   </div>
//                   <div className="text-xs text-gray-400 mb-2">
//                     Date: {formatDate(reconciliationData.invoice.date)}
//                   </div>
//                   <table className="w-full text-xs border">
//                     <thead>
//                       <tr className="bg-gray-100">
//                         <th className="p-1 font-medium">Product</th>
//                         <th className="p-1 font-medium">Received Qty</th>
//                         <th className="p-1 font-medium">Rate</th>
//                         <th className="p-1 font-medium">Discount</th>
//                       </tr>
//                     </thead>
//                     <tbody>
//                       {reconciliationData.invoice.lines.map((invLine, idx) => (
//                         <tr key={idx} className={idx % 2 ? "bg-gray-50" : ""}>
//                           <td className="p-1">{getProductName(invLine.productId)}</td>
//                           <td className="p-1">{invLine.receivedQuantity}</td>
//                           <td className="p-1">{formatMoney(invLine.invoicePrice)}</td>
//                           <td className="p-1">{formatMoney(invLine.discountAmount)}</td>
//                         </tr>
//                       ))}
//                     </tbody>
//                   </table>
//                 </div>
//               </div>
//               {/* Header */}
//               <div
//                 className="bg-blue-50 p-4 flex justify-between items-center cursor-pointer"
//                 onClick={() => setShowDetails(!showDetails)}
//               >
//                 <div>
//                   <h2 className="text-lg font-semibold text-blue-800">
//                     Reconciliation Results: {reconciliationData.po.id} vs {reconciliationData.invoice.id}
//                   </h2>
//                   <p className="text-sm text-blue-600">
//                     {getCompanyName(selectedSupplier)} • PO Date: {formatDate(reconciliationData.po.date)}
//                     {" • "}Invoice Date: {formatDate(reconciliationData.invoice.date)}
//                   </p>
//                 </div>
//                 <div className="text-blue-600">
//                   {showDetails ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
//                 </div>
//               </div>
//               {/* Summary */}
//               <div className="p-4 bg-gray-50 border-b">
//                 <h3 className="font-medium text-gray-700 mb-2">Summary</h3>
//                 <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
//                   <div className="text-center p-3 bg-white rounded shadow-sm">
//                     <div className="text-sm text-gray-500">Qty Difference</div>
//                     <div className={`text-lg font-bold ${reconciliationData.summary.totalQuantityDiff !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                       {reconciliationData.summary.totalQuantityDiff}
//                     </div>
//                   </div>
//                   <div className="text-center p-3 bg-white rounded shadow-sm">
//                     <div className="text-sm text-gray-500">Price Difference</div>
//                     <div className={`text-lg font-bold ${reconciliationData.summary.totalPriceDiff !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                       {formatMoney(reconciliationData.summary.totalPriceDiff)}
//                     </div>
//                   </div>
//                   <div className="text-center p-3 bg-white rounded shadow-sm">
//                     <div className="text-sm text-gray-500">Discount Diff</div>
//                     <div className={`text-lg font-bold ${reconciliationData.summary.totalDiscountAmountDiff !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                       {formatMoney(reconciliationData.summary.totalDiscountAmountDiff)}
//                     </div>
//                   </div>
//                   <div className="text-center p-3 bg-white rounded shadow-sm">
//                     <div className="text-sm text-gray-500">Points Difference</div>
//                     <div className={`text-lg font-bold ${reconciliationData.summary.totalPointsDiff !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                       {reconciliationData.summary.totalPointsDiff ? reconciliationData.summary.totalPointsDiff.toFixed(2) : 0}
//                     </div>
//                   </div>
//                   <div className="text-center p-3 bg-white rounded shadow-sm">
//                     <div className="text-sm text-gray-500">Total Difference</div>
//                     <div className={`text-lg font-bold ${reconciliationData.summary.totalAmountDiff !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                       {formatMoney(reconciliationData.summary.totalAmountDiff)}
//                     </div>
//                   </div>
//                   <div className="text-center p-3 bg-white rounded shadow-sm">
//                     <div className="text-sm text-gray-500">Status</div>
//                     <div className={`text-lg font-bold ${reconciliationData.summary.totalAmountDiff === 0 ? 'text-green-600' : 'text-red-600'}`}>
//                       {reconciliationData.summary.totalAmountDiff === 0 ? "Matched" : "Mismatched"}
//                     </div>
//                   </div>
//                 </div>
//               </div>
//               {/* Detailed Results */}
//               {showDetails && (
//                 <div className="overflow-x-auto">
//                   <table className="w-full">
//                     <thead className="bg-gray-100">
//                       <tr>
//                         <th className="text-left p-3 font-semibold text-gray-700">Product</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">PO Qty</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">Inv Qty</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">Qty Diff</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">PO Price</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">Inv Price</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">Price Diff</th>
//                         <th className="text-left p-3 font-semibold text-gray-700">Total Diff</th>
//                       </tr>
//                     </thead>
//                     <tbody>
//                       {reconciliationData.lines.map((line, index) => (
//                         <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
//                           <td className="p-3 border-b">{getProductName(line.productId)}</td>
//                           <td className="p-3 border-b">{line.po ? line.po.quantity : '-'}</td>
//                           <td className="p-3 border-b">{line.invoice ? line.invoice.receivedQuantity : '-'}</td>
//                           <td className={`p-3 border-b font-medium ${line.differences.quantity !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                             {line.differences.quantity !== 0 ? line.differences.quantity : "0"}
//                           </td>
//                           <td className="p-3 border-b">{line.po ? formatMoney(line.po.price) : '-'}</td>
//                           <td className="p-3 border-b">{line.invoice ? formatMoney(line.invoice.invoicePrice) : '-'}</td>
//                           <td className={`p-3 border-b font-medium ${line.differences.price !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                             {line.differences.price !== 0 ? formatMoney(line.differences.price) : "₹0.00"}
//                           </td>
//                           <td className={`p-3 border-b font-medium ${line.differences.total !== 0 ? 'text-red-600' : 'text-green-600'}`}>
//                             {line.differences.total !== 0 ? formatMoney(line.differences.total) : "₹0.00"}
//                           </td>
//                         </tr>
//                       ))}
//                     </tbody>
//                   </table>
//                 </div>
//               )}
//             </div>
//           )}
//           {/* Helper UI */}
//           {selectedSupplier && !selectedPO && (
//             <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg">
//               <FileText className="w-12 h-12 mx-auto text-gray-400 mb-2" />
//               <p>Select a purchase order to view reconciliation details</p>
//             </div>
//           )}
//           {selectedPO && !selectedInvoice && (
//             <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg">
//               <AlertCircle className="w-12 h-12 mx-auto text-gray-400 mb-2" />
//               <p>Select an invoice to compare with the purchase order</p>
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Reconciliation;




import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Eye,
  AlertCircle,
  FileText,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  CheckCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  Calendar,
  Filter,
  Download,
  Loader,
  BarChart3,
  Users,
  DollarSign,
  Package,
  Receipt,
  CreditCard,
  ArrowRight,
  ArrowLeft,
  Clock,
  Zap,
  Target,
  Activity,
  PieChart,
  TrendingUp as TrendingUpIcon,
  AlertTriangle,
  Info,
  ExternalLink,
  ChevronRight,
  ChevronLeft
} from "lucide-react";
import apiService from "../services/api";

const Reconciliation = () => {
  // State management
  const [suppliers, setSuppliers] = useState([]);
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [reconciliationData, setReconciliationData] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [summary, setSummary] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('checking'); // 'checking', 'connected', 'disconnected'
  
  // Date range filter
  const [dateRange, setDateRange] = useState({
    startDate: "",
    endDate: ""
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  // Ref for dropdown
  const dropdownRef = useRef(null);

  // Pagination handlers
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1); // Reset to first page when changing items per page
  };

  const handleNextPage = () => {
    if (reconciliationData?.pagination?.hasNextPage) {
      setCurrentPage(prev => prev + 1);
    }
  };

  const handlePrevPage = () => {
    if (reconciliationData?.pagination?.hasPrevPage) {
      setCurrentPage(prev => prev - 1);
    }
  };

  // Fetch initial data
  useEffect(() => {
    fetchSuppliers();
    fetchSummary();
  }, []);

  // Trigger reconciliation when pagination changes (if supplier is selected)
  useEffect(() => {
    if (selectedSupplier && reconciliationData) {
      performReconciliation();
    }
  }, [currentPage, itemsPerPage]);

  // Fetch suppliers
  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getSuppliersForReconciliation({ search: searchTerm });
      console.log('Suppliers response:', response); // Debug log
      
      // Check if response has the expected structure
      if (response && response.success) {
        setSuppliers(response.suppliers || []);
        setConnectionStatus('connected');
      } else if (response && response.data && response.data.success) {
        // Fallback for nested structure
        setSuppliers(response.data.suppliers || []);
        setConnectionStatus('connected');
      } else {
        console.error('Invalid response structure:', response);
        setSuppliers([]);
        setConnectionStatus('disconnected');
        // Show user-friendly error message
        if (response && response.message) {
          console.warn('API Error:', response.message);
        }
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      setSuppliers([]);
      setConnectionStatus('disconnected');
      
      // Check if it's a network error
      if (error.code === 'ECONNREFUSED' || error.message.includes('Network Error')) {
        console.error('Backend server is not running or not accessible');
      }
    } finally {
      setLoading(false);
    }
  };

  // Fetch reconciliation summary
  const fetchSummary = async () => {
    try {
      const response = await apiService.getReconciliationSummary();
      console.log('Summary response:', response); // Debug log
      
      // Check if response has the expected structure
      if (response && response.success) {
        setSummary(response.summary || null);
      } else if (response && response.data && response.data.success) {
        // Fallback for nested structure
        setSummary(response.data.summary || null);
      } else {
        console.error('Invalid summary response structure:', response);
        setSummary(null);
      }
    } catch (error) {
      console.error('Error fetching summary:', error);
      setSummary(null);
    }
  };

  // Perform auto reconciliation
  const performReconciliation = async () => {
    if (!selectedSupplier) {
      alert('Please select a supplier first');
      return;
    }

    try {
      setReconciling(true);
      const response = await apiService.performAutoReconciliation({
        supplierId: selectedSupplier,
        dateRange: dateRange.startDate && dateRange.endDate ? dateRange : null,
        page: currentPage,
        limit: itemsPerPage
      });
      
      console.log('Reconciliation response:', response); // Debug log

      // Check if response has the expected structure
      if (response && response.success) {
        setReconciliationData(response.reconciliation);
        setShowDetails(true);
      } else if (response && response.data && response.data.success) {
        // Fallback for nested structure
        setReconciliationData(response.data.reconciliation);
        setShowDetails(true);
      } else {
        console.error('Invalid reconciliation response structure:', response);
        alert('Failed to perform reconciliation. Please try again.');
      }
    } catch (error) {
      console.error('Error performing reconciliation:', error);
      alert('Error performing reconciliation: ' + (error.message || 'Unknown error'));
    } finally {
      setReconciling(false);
    }
  };

  // Handle supplier search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchSuppliers();
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  // Handle click outside dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setSearchTerm("");
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Get supplier name
  const getSupplierName = (supplierId) => {
    const supplier = suppliers.find(s => s._id === supplierId);
    return supplier ? supplier.name : "Unknown Supplier";
  };

  // Format date
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Format money
  const formatMoney = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(amount);
  };

  // Get discrepancy type color
  const getDiscrepancyTypeColor = (type) => {
    switch (type) {
      case 'PO_GRN_MISMATCH':
        return 'text-orange-600 bg-orange-100';
      case 'GRN_INVOICE_MISMATCH':
        return 'text-red-600 bg-red-100';
      case 'INVOICE_PAYMENT_MISMATCH':
        return 'text-purple-600 bg-purple-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  // Get discrepancy type icon
  const getDiscrepancyTypeIcon = (type) => {
    switch (type) {
      case 'PO_GRN_MISMATCH':
        return <Package className="w-4 h-4" />;
      case 'GRN_INVOICE_MISMATCH':
        return <Receipt className="w-4 h-4" />;
      case 'INVOICE_PAYMENT_MISMATCH':
        return <CreditCard className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header Section */}
      <div className="bg-white shadow-xl border-b border-gray-200">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl shadow-lg">
                <BarChart3 className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  Supplier Auto Reconciliation
                </h1>
                <p className="text-gray-600 mt-1">
                  Intelligent comparison of purchase orders, GRNs, invoices, and payments
                </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Connection Status */}
              <div className="flex items-center space-x-2 px-4 py-2 bg-gray-100 rounded-lg">
                <div className={`w-2 h-2 rounded-full ${
                  connectionStatus === 'connected' ? 'bg-green-500 animate-pulse' : 
                  connectionStatus === 'disconnected' ? 'bg-red-500' : 
                  'bg-yellow-500 animate-pulse'
                }`}></div>
                <span className="text-sm font-medium text-gray-700">
                  {connectionStatus === 'connected' ? 'Connected' : 
                   connectionStatus === 'disconnected' ? 'Disconnected' : 
                   'Checking...'}
                </span>
              </div>
              
              <button
                onClick={fetchSummary}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all duration-200 shadow-md hover:shadow-lg"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Enhanced Summary Cards */}
          {summary && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pb-6">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-xl transform hover:scale-105 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-100 text-sm font-medium">Total Suppliers</p>
                    <p className="text-3xl font-bold mt-1">{summary.totalSuppliers}</p>
                    <p className="text-blue-200 text-xs mt-1">Active suppliers</p>
                  </div>
                  <div className="p-3 bg-blue-400 bg-opacity-30 rounded-xl">
                    <Users className="w-8 h-8 text-blue-100" />
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 text-white shadow-xl transform hover:scale-105 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-green-100 text-sm font-medium">Reconciliation Rate</p>
                    <p className="text-3xl font-bold mt-1">{summary.reconciliationRate}%</p>
                    <div className="w-full bg-green-400 bg-opacity-30 rounded-full h-2 mt-2">
                      <div 
                        className="bg-green-100 h-2 rounded-full transition-all duration-500" 
                        style={{ width: `${summary.reconciliationRate}%` }}
                      ></div>
                    </div>
                  </div>
                  <div className="p-3 bg-green-400 bg-opacity-30 rounded-xl">
                    <TrendingUpIcon className="w-8 h-8 text-green-100" />
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl p-6 text-white shadow-xl transform hover:scale-105 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-orange-100 text-sm font-medium">Pending Reconciliations</p>
                    <p className="text-3xl font-bold mt-1">{summary.pendingReconciliations}</p>
                    <p className="text-orange-200 text-xs mt-1">Requires attention</p>
                  </div>
                  <div className="p-3 bg-orange-400 bg-opacity-30 rounded-xl">
                    <AlertTriangle className="w-8 h-8 text-orange-100" />
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 text-white shadow-xl transform hover:scale-105 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-purple-100 text-sm font-medium">Total Transactions</p>
                    <p className="text-3xl font-bold mt-1">
                      {summary.totalPOs + summary.totalInvoices + summary.totalPayments}
                    </p>
                    <p className="text-purple-200 text-xs mt-1">Across all suppliers</p>
                  </div>
                  <div className="p-3 bg-purple-400 bg-opacity-30 rounded-xl">
                    <Activity className="w-8 h-8 text-purple-100" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
          {/* Left Panel - Enhanced Supplier Selection */}
          <div className="xl:col-span-1">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
                <h2 className="text-xl font-bold flex items-center space-x-2">
                  <Search className="w-5 h-5" />
                  <span>Select Supplier</span>
                </h2>
                <p className="text-blue-100 text-sm mt-1">Choose a supplier to reconcile</p>
              </div>
              
              <div className="p-6">
                {/* Enhanced Search */}
                <div className="relative mb-6" ref={dropdownRef}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                      type="text"
                      placeholder="Search supplier..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                    />
                    {selectedSupplier && (
                      <button
                        onClick={() => {
                          setSelectedSupplier("");
                          setSearchTerm("");
                        }}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  
                  {/* Enhanced Dropdown */}
                  {searchTerm && (
                    <div className="absolute z-10 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-2xl max-h-80 overflow-y-auto">
                      {loading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader className="w-6 h-6 animate-spin text-blue-600" />
                          <span className="ml-2 text-gray-600">Searching...</span>
                        </div>
                      ) : connectionStatus === 'disconnected' ? (
                        <div className="p-6 text-center">
                          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <AlertCircle className="w-8 h-8 text-red-600" />
                          </div>
                          <h3 className="text-red-600 font-semibold mb-2">Backend Disconnected</h3>
                          <p className="text-gray-600 text-sm mb-4">Please ensure server is running</p>
                          <button
                            onClick={fetchSuppliers}
                            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            Retry Connection
                          </button>
                        </div>
                      ) : suppliers.length === 0 ? (
                        <div className="p-6 text-center">
                          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Search className="w-8 h-8 text-gray-400" />
                          </div>
                          <h3 className="text-gray-600 font-semibold mb-2">No suppliers found</h3>
                          <p className="text-gray-500 text-sm">Try a different search term</p>
                        </div>
                      ) : (
                        suppliers.map((supplier) => (
                          <div
                            key={supplier._id}
                            className={`p-4 cursor-pointer transition-all duration-200 border-b border-gray-100 last:border-b-0 ${
                              selectedSupplier === supplier._id
                                ? 'bg-blue-50 border-l-4 border-l-blue-500'
                                : 'hover:bg-gray-50'
                            }`}
                            onClick={() => {
                              setSelectedSupplier(supplier._id);
                              setSearchTerm(supplier.name);
                            }}
                          >
                            <div className="flex items-center space-x-3">
                              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                                selectedSupplier === supplier._id ? 'bg-blue-500' : 'bg-gray-200'
                              }`}>
                                <span className={`text-sm font-bold ${
                                  selectedSupplier === supplier._id ? 'text-white' : 'text-gray-600'
                                }`}>
                                  {supplier.name.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div className="flex-1">
                                <div className="font-semibold text-gray-900">{supplier.name}</div>
                                <div className="text-sm text-gray-600">{supplier.code}</div>
                                {supplier.gstin && (
                                  <div className="text-xs text-gray-500 mt-1">GST: {supplier.gstin}</div>
                                )}
                              </div>
                              {selectedSupplier === supplier._id && (
                                <CheckCircle className="w-5 h-5 text-blue-500" />
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Selected Supplier Display */}
                {selectedSupplier && (
                  <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold text-lg">
                            {getSupplierName(selectedSupplier).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="font-bold text-blue-900">
                            {getSupplierName(selectedSupplier)}
                          </div>
                          <div className="text-sm text-blue-700">
                            {suppliers.find(s => s._id === selectedSupplier)?.code}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedSupplier("");
                          setSearchTerm("");
                        }}
                        className="text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Enhanced Date Range Filter */}
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center space-x-2">
                    <Calendar className="w-4 h-4" />
                    <span>Date Range (Optional)</span>
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-2">Start Date</label>
                      <input
                        type="date"
                        value={dateRange.startDate}
                        onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-2">End Date</label>
                      <input
                        type="date"
                        value={dateRange.endDate}
                        onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Enhanced Reconcile Button */}
                <button
                  onClick={performReconciliation}
                  disabled={!selectedSupplier || reconciling}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 disabled:transform-none disabled:shadow-none flex items-center justify-center space-x-2"
                >
                  {reconciling ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      <span>Reconciling...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-5 h-5" />
                      <span>Perform Reconciliation</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel - Enhanced Results */}
          <div className="xl:col-span-3">
            {reconciliationData ? (
              <div className="space-y-6">
                {/* Results Header */}
                <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                  <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-6 text-white">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-bold flex items-center space-x-2">
                          <CheckCircle className="w-6 h-6" />
                          <span>Reconciliation Results</span>
                        </h2>
                        <p className="text-green-100 mt-2">
                          {getSupplierName(selectedSupplier)} • 
                          {dateRange.startDate && dateRange.endDate ? 
                            ` ${formatDate(dateRange.startDate)} - ${formatDate(dateRange.endDate)}` :
                            ' All Time'
                          }
                        </p>
                      </div>
                      <button
                        onClick={() => setShowDetails(!showDetails)}
                        className="text-green-200 hover:text-white transition-colors p-2 hover:bg-green-500 rounded-lg"
                      >
                        {showDetails ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                      </button>
                    </div>
                  </div>

                  {/* Enhanced Summary Stats */}
                  <div className="p-6 bg-gray-50">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
                      <div className="text-center p-4 bg-white rounded-xl shadow-sm border border-gray-200">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                          <FileText className="w-6 h-6 text-blue-600" />
                        </div>
                        <div className="text-2xl font-bold text-blue-600 mb-1">
                          {reconciliationData.summary.totalPOs}
                        </div>
                        <div className="text-sm text-gray-600">Purchase Orders</div>
                        {reconciliationData.summary.currentPagePOs !== reconciliationData.summary.totalPOs && (
                          <div className="text-xs text-gray-500 mt-1">({reconciliationData.summary.currentPagePOs} on page)</div>
                        )}
                      </div>
                      
                      <div className="text-center p-4 bg-white rounded-xl shadow-sm border border-gray-200">
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                          <Package className="w-6 h-6 text-green-600" />
                        </div>
                        <div className="text-2xl font-bold text-green-600 mb-1">
                          {reconciliationData.summary.totalGRNs}
                        </div>
                        <div className="text-sm text-gray-600">GRNs</div>
                        {reconciliationData.summary.currentPageGRNs !== reconciliationData.summary.totalGRNs && (
                          <div className="text-xs text-gray-500 mt-1">({reconciliationData.summary.currentPageGRNs} on page)</div>
                        )}
                      </div>
                      
                      <div className="text-center p-4 bg-white rounded-xl shadow-sm border border-gray-200">
                        <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-3">
                          <Receipt className="w-6 h-6 text-orange-600" />
                        </div>
                        <div className="text-2xl font-bold text-orange-600 mb-1">
                          {reconciliationData.summary.totalInvoices}
                        </div>
                        <div className="text-sm text-gray-600">Invoices</div>
                        {reconciliationData.summary.currentPageInvoices !== reconciliationData.summary.totalInvoices && (
                          <div className="text-xs text-gray-500 mt-1">({reconciliationData.summary.currentPageInvoices} on page)</div>
                        )}
                      </div>
                      
                      <div className="text-center p-4 bg-white rounded-xl shadow-sm border border-gray-200">
                        <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                          <CreditCard className="w-6 h-6 text-purple-600" />
                        </div>
                        <div className="text-2xl font-bold text-purple-600 mb-1">
                          {reconciliationData.summary.totalPayments}
                        </div>
                        <div className="text-sm text-gray-600">Payments</div>
                        {reconciliationData.summary.currentPagePayments !== reconciliationData.summary.totalPayments && (
                          <div className="text-xs text-gray-500 mt-1">({reconciliationData.summary.currentPagePayments} on page)</div>
                        )}
                      </div>
                    </div>
                    
                    {/* Match Rate Visualization */}
                    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900">Reconciliation Overview</h3>
                        <div className="flex items-center space-x-2">
                          <Target className="w-5 h-5 text-blue-600" />
                          <span className="text-sm text-gray-600">Match Rate</span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-3 gap-6">
                        <div className="text-center">
                          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                            <CheckCircle className="w-8 h-8 text-green-600" />
                          </div>
                          <div className="text-2xl font-bold text-green-600 mb-1">
                            {reconciliationData.summary.totalMatches}
                          </div>
                          <div className="text-sm text-gray-600">Successful Matches</div>
                        </div>
                        
                        <div className="text-center">
                          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
                            <AlertCircle className="w-8 h-8 text-red-600" />
                          </div>
                          <div className="text-2xl font-bold text-red-600 mb-1">
                            {reconciliationData.summary.totalDiscrepancies}
                          </div>
                          <div className="text-sm text-gray-600">Discrepancies</div>
                        </div>
                        
                        <div className="text-center">
                          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                            <PieChart className="w-8 h-8 text-blue-600" />
                          </div>
                          <div className="text-2xl font-bold text-blue-600 mb-1">
                            {reconciliationData.summary.reconciliationRate}%
                          </div>
                          <div className="text-sm text-gray-600">Match Rate</div>
                          <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                            <div 
                              className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full transition-all duration-1000" 
                              style={{ width: `${reconciliationData.summary.reconciliationRate}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Enhanced Discrepancies */}
                {reconciliationData.discrepancies.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                    <div className="bg-gradient-to-r from-red-600 to-red-700 p-6 text-white">
                      <h3 className="text-xl font-bold flex items-center space-x-2">
                        <AlertTriangle className="w-6 h-6" />
                        <span>Discrepancies Found</span>
                        <span className="bg-red-500 text-white px-3 py-1 rounded-full text-sm font-medium">
                          {reconciliationData.discrepancies.length}
                        </span>
                      </h3>
                      <p className="text-red-100 mt-1">Issues requiring immediate attention</p>
                    </div>
                    
                    <div className="p-6">
                      <div className="space-y-6">
                        {reconciliationData.discrepancies.map((discrepancy, index) => (
                          <div key={index} className="border border-red-200 rounded-xl p-6 bg-gradient-to-r from-red-50 to-orange-50 shadow-sm hover:shadow-md transition-all duration-200">
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex items-center space-x-3">
                                <div className={`p-2 rounded-lg ${getDiscrepancyTypeColor(discrepancy.type)}`}>
                                  {getDiscrepancyTypeIcon(discrepancy.type)}
                                </div>
                                <div>
                                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getDiscrepancyTypeColor(discrepancy.type)}`}>
                                    {discrepancy.type.replace(/_/g, ' ')}
                                  </span>
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm text-gray-600">
                                  {discrepancy.poDate && formatDate(discrepancy.poDate)}
                                  {discrepancy.grnDate && formatDate(discrepancy.grnDate)}
                                  {discrepancy.invoiceDate && formatDate(discrepancy.invoiceDate)}
                                </div>
                                <div className="text-xs text-gray-500 mt-1">Date</div>
                              </div>
                            </div>
                            
                            <div className="bg-white rounded-lg p-4 shadow-sm">
                              <div className="font-semibold text-gray-900 mb-4 text-lg">
                                {discrepancy.productName}
                              </div>
                              
                              {discrepancy.type === 'PO_GRN_MISMATCH' && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                  <div className="text-center p-3 bg-blue-50 rounded-lg">
                                    <div className="text-xs text-blue-600 font-medium mb-1">PO Quantity</div>
                                    <div className="text-lg font-bold text-blue-800">{discrepancy.poQuantity}</div>
                                  </div>
                                  <div className="text-center p-3 bg-green-50 rounded-lg">
                                    <div className="text-xs text-green-600 font-medium mb-1">Received Qty</div>
                                    <div className="text-lg font-bold text-green-800">{discrepancy.receivedQuantity}</div>
                                  </div>
                                  <div className="text-center p-3 bg-purple-50 rounded-lg">
                                    <div className="text-xs text-purple-600 font-medium mb-1">Accepted Qty</div>
                                    <div className="text-lg font-bold text-purple-800">{discrepancy.acceptedQuantity}</div>
                                  </div>
                                  <div className="text-center p-3 bg-red-50 rounded-lg">
                                    <div className="text-xs text-red-600 font-medium mb-1">Difference</div>
                                    <div className={`text-lg font-bold ${discrepancy.difference > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                      {discrepancy.difference > 0 ? '+' : ''}{discrepancy.difference}
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {discrepancy.type === 'GRN_INVOICE_MISMATCH' && (
                                <div className="grid grid-cols-3 gap-4">
                                  <div className="text-center p-3 bg-green-50 rounded-lg">
                                    <div className="text-xs text-green-600 font-medium mb-1">GRN Accepted</div>
                                    <div className="text-lg font-bold text-green-800">{discrepancy.grnAcceptedQuantity}</div>
                                  </div>
                                  <div className="text-center p-3 bg-orange-50 rounded-lg">
                                    <div className="text-xs text-orange-600 font-medium mb-1">Invoice Qty</div>
                                    <div className="text-lg font-bold text-orange-800">{discrepancy.invoiceQuantity}</div>
                                  </div>
                                  <div className="text-center p-3 bg-red-50 rounded-lg">
                                    <div className="text-xs text-red-600 font-medium mb-1">Difference</div>
                                    <div className={`text-lg font-bold ${discrepancy.difference > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                      {discrepancy.difference > 0 ? '+' : ''}{discrepancy.difference}
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {discrepancy.type === 'INVOICE_PAYMENT_MISMATCH' && (
                                <div className="grid grid-cols-3 gap-4">
                                  <div className="text-center p-3 bg-blue-50 rounded-lg">
                                    <div className="text-xs text-blue-600 font-medium mb-1">Invoice Amount</div>
                                    <div className="text-lg font-bold text-blue-800">{formatMoney(discrepancy.invoiceAmount)}</div>
                                  </div>
                                  <div className="text-center p-3 bg-green-50 rounded-lg">
                                    <div className="text-xs text-green-600 font-medium mb-1">Paid Amount</div>
                                    <div className="text-lg font-bold text-green-800">{formatMoney(discrepancy.paidAmount)}</div>
                                  </div>
                                  <div className="text-center p-3 bg-red-50 rounded-lg">
                                    <div className="text-xs text-red-600 font-medium mb-1">Outstanding</div>
                                    <div className="text-lg font-bold text-red-600">{formatMoney(discrepancy.outstandingAmount)}</div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Enhanced Matches */}
                {reconciliationData.matches.length > 0 && showDetails && (
                  <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
                    <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-6 text-white">
                      <h3 className="text-xl font-bold flex items-center space-x-2">
                        <CheckCircle className="w-6 h-6" />
                        <span>Successful Matches</span>
                        <span className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-medium">
                          {reconciliationData.matches.length}
                        </span>
                      </h3>
                      <p className="text-green-100 mt-1">Perfectly reconciled transactions</p>
                    </div>
                    
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {reconciliationData.matches.map((match, index) => (
                          <div key={index} className="border border-green-200 rounded-xl p-4 bg-gradient-to-r from-green-50 to-emerald-50 shadow-sm hover:shadow-md transition-all duration-200">
                            <div className="flex items-center space-x-2 mb-3">
                              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                                <CheckCircle className="w-4 h-4 text-green-600" />
                              </div>
                              <span className="text-sm font-semibold text-green-800">
                                {match.type.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="space-y-2">
                              {match.productName && (
                                <div className="font-semibold text-gray-900">{match.productName}</div>
                              )}
                              {match.invoiceNumber && (
                                <div className="text-sm text-gray-600">
                                  <span className="font-medium">Invoice:</span> {match.invoiceNumber}
                                </div>
                              )}
                              {match.quantity && (
                                <div className="text-sm text-gray-600">
                                  <span className="font-medium">Quantity:</span> {match.quantity}
                                </div>
                              )}
                              {match.amount && (
                                <div className="text-sm text-gray-600">
                                  <span className="font-medium">Amount:</span> {formatMoney(match.amount)}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Enhanced Pagination Controls */}
                {reconciliationData?.pagination && (
                  <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-6">
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
                      {/* Items per page selector */}
                      <div className="flex items-center space-x-3">
                        <span className="text-sm font-medium text-gray-700">Items per page:</span>
                        <select
                          value={itemsPerPage}
                          onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
                          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                        </select>
                      </div>

                      {/* Page info */}
                      <div className="text-center">
                        <div className="text-sm font-medium text-gray-700">
                          Page {reconciliationData.pagination.currentPage} of {reconciliationData.pagination.totalPages}
                        </div>
                        <div className="text-xs text-gray-500">
                          {reconciliationData.pagination.totalItems} total items
                        </div>
                      </div>

                      {/* Enhanced Pagination buttons */}
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={handlePrevPage}
                          disabled={!reconciliationData.pagination.hasPrevPage}
                          className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 transition-all duration-200 hover:shadow-sm"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Previous</span>
                        </button>
                        
                        {/* Page numbers */}
                        <div className="flex items-center space-x-1">
                          {Array.from({ length: Math.min(5, reconciliationData.pagination.totalPages) }, (_, i) => {
                            const startPage = Math.max(1, reconciliationData.pagination.currentPage - 2);
                            const pageNum = startPage + i;
                            if (pageNum > reconciliationData.pagination.totalPages) return null;
                            
                            return (
                              <button
                                key={pageNum}
                                onClick={() => handlePageChange(pageNum)}
                                className={`px-3 py-2 text-sm border rounded-lg transition-all duration-200 ${
                                  pageNum === reconciliationData.pagination.currentPage
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                                    : 'border-gray-300 hover:bg-gray-50 hover:shadow-sm'
                                }`}
                              >
                                {pageNum}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          onClick={handleNextPage}
                          disabled={!reconciliationData.pagination.hasNextPage}
                          className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 transition-all duration-200 hover:shadow-sm"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-12 text-center">
                <div className="w-24 h-24 bg-gradient-to-r from-blue-100 to-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <BarChart3 className="w-12 h-12 text-blue-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">
                  Select a Supplier to Start Reconciliation
                </h3>
                <p className="text-gray-600 text-lg max-w-md mx-auto">
                  Choose a supplier from the list to automatically compare their purchase orders, 
                  GRNs, invoices, and payments for discrepancies.
                </p>
                <div className="mt-6 flex items-center justify-center space-x-4 text-sm text-gray-500">
                  <div className="flex items-center space-x-1">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span>Automatic matching</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <AlertCircle className="w-4 h-4 text-orange-500" />
                    <span>Discrepancy detection</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <TrendingUp className="w-4 h-4 text-blue-500" />
                    <span>Real-time analysis</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reconciliation;