// import { useState } from "react";

// import {
//   Plus,
//   Search,
//   FileText,
//   DollarSign,
//   CheckCircle,
//   XCircle,
//   Clock,
//   Eye,
//   Trash2,
//   Edit,
//   IndianRupee,
// } from "lucide-react";

// const ChequeManagement = () => {
//   const [customers, setCustomers] = useState([
//     { id: 1, name: "ABC Corp", code: "CUST001", bankName: "HDFC Bank" },
//     { id: 2, name: "XYZ Ltd", code: "CUST002", bankName: "SBI" },
//     { id: 3, name: "PQR Industries", code: "CUST003", bankName: "ICICI Bank" },
//     {
//       id: 4,
//       name: "Luxry Industries",
//       code: "CUST004",
//       bankName: "AXIS Bank",
//     },
//     { id: 5, name: "Parnets Company", code: "CUST005", bankName: "PNB Bank" },
//     { id: 6, name: "Zoho", code: "CUST006", bankName: "ICICI Bank" },
//     {
//       id: 7,
//       name: "Cotton Industries",
//       code: "CUST007",
//       bankName: "ICICI Bank",
//     },
//   ]);

//   const [cheques, setCheques] = useState([
//     {
//       id: 1,
//       chequeNo: "CHQ001",
//       amount: 15000,
//       date: "2023-05-15",
//       status: "Not Deposited",
//       bankName: "HDFC Bank",
//       customerName: "ABC Corp",
//       customerCode: "CUST001",
//       remarks: "Payment for Invoice INV001",
//     },
//     {
//       id: 2,
//       chequeNo: "CHQ002",
//       amount: 25000,
//       date: "2023-06-01",
//       status: "Cleared",
//       bankName: "SBI",
//       customerName: "XYZ Ltd",
//       customerCode: "CUST002",
//       remarks: "Advance payment",
//     },
//     {
//       id: 3,
//       chequeNo: "CHQ003",
//       amount: 8000,
//       date: "2023-06-10",
//       status: "Bounced",
//       bankName: "ICICI Bank",
//       customerName: "PQR Industries",
//       customerCode: "CUST003",
//       remarks: "Insufficient funds",
//     },
//   ]);

//   const [formData, setFormData] = useState({
//     amount: "",
//     date: "",
//     status: "Not Deposited",
//     remarks: "",
//     selectedCustomerId: "",
//     customerSearch: "",
//   });

//   const [editingId, setEditingId] = useState(null);
//   const [showModal, setShowModal] = useState(false);
//   const [searchTerm, setSearchTerm] = useState("");
//   const [selectedCustomer, setSelectedCustomer] = useState("");
//   const [statusFilter, setStatusFilter] = useState("All");
//   const [sortBy, setSortBy] = useState("date");
//   const [viewCheque, setViewCheque] = useState(null);
//   const [showPrintModal, setShowPrintModal] = useState(false);
//   const [currentPage, setCurrentPage] = useState(1);
//   const [itemsPerPage, setItemsPerPage] = useState(10);

//   const getUniqueCustomers = () => {
//     return customers.filter(
//       (customer) =>
//         customer.name
//           .toLowerCase()
//           .includes(formData.customerSearch.toLowerCase()) ||
//         customer.code
//           .toLowerCase()
//           .includes(formData.customerSearch.toLowerCase())
//     );
//   };

//   const handleChange = (e) => {
//     const { name, value } = e.target;
//     setFormData((prev) => {
//       const updatedFormData = { ...prev, [name]: value };

//       // If the customer search field is updated, automatically select the first matching customer
//       if (name === "customerSearch") {
//         const matchingCustomers = customers.filter(
//           (customer) =>
//             customer.name.toLowerCase().includes(value.toLowerCase()) ||
//             customer.code.toLowerCase().includes(value.toLowerCase())
//         );
//         const firstMatchingCustomer = matchingCustomers[0];
//         return {
//           ...updatedFormData,
//           selectedCustomerId: firstMatchingCustomer
//             ? firstMatchingCustomer.id.toString()
//             : "",
//         };
//       }

//       return updatedFormData;
//     });
//   };

//   const handleSubmit = (e) => {
//     e.preventDefault();
//     if (editingId) {
//       setCheques(
//         cheques.map((c) =>
//           c.id === editingId
//             ? {
//                 ...c,
//                 ...formData,
//                 amount: Number.parseFloat(formData.amount),
//                 customerName:
//                   customers.find(
//                     (cust) => cust.id.toString() === formData.selectedCustomerId
//                   )?.name || c.customerName,
//                 customerCode:
//                   customers.find(
//                     (cust) => cust.id.toString() === formData.selectedCustomerId
//                   )?.code || c.customerCode,
//                 bankName:
//                   customers.find(
//                     (cust) => cust.id.toString() === formData.selectedCustomerId
//                   )?.bankName || c.bankName,
//                 dueDate: formData.date,
//               }
//             : c
//         )
//       );
//       setEditingId(null);
//     } else {
//       const newChequeNo = `CHQ${String(cheques.length + 1).padStart(3, "0")}`;
//       const selectedCustomerDetails = customers.find(
//         (c) => c.id.toString() === formData.selectedCustomerId
//       );

//       const newCheque = {
//         ...formData,
//         id: Date.now(),
//         amount: Number.parseFloat(formData.amount),
//         chequeNo: newChequeNo,
//         bankName: selectedCustomerDetails
//           ? selectedCustomerDetails.bankName
//           : "Default Bank",
//         customerName: selectedCustomerDetails
//           ? selectedCustomerDetails.name
//           : "Default Customer",
//         customerCode: selectedCustomerDetails
//           ? selectedCustomerDetails.code
//           : "CUST000",
//         dueDate: formData.date,
//       };
//       setCheques([...cheques, newCheque]);
//     }
//     resetForm();
//   };

//   const handleView = (cheque) => {
//     setViewCheque(cheque);
//     setShowPrintModal(true);
//   };

//   const handlePrint = () => {
//     if (!viewCheque) return;

//     // Create a new window for the professional cheque report
//     const printWindow = window.open('', '_blank');

//     const printHTML = `
//       <!DOCTYPE html>
//       <html>
//       <head>
//         <title>Cheque Details - ${viewCheque.chequeNo}</title>
//         <style>
//           body {
//             font-family: Arial, sans-serif;
//             margin: 0;
//             padding: 20px;
//             background-color: #f8f9fa;
//             color: #333;
//             line-height: 1.6;
//           }
//           .cheque-container {
//             max-width: 800px;
//             margin: 0 auto;
//             background: white;
//             padding: 40px;
//             box-shadow: 0 0 20px rgba(0,0,0,0.1);
//             border-radius: 10px;
//           }
//           .header {
//             text-align: center;
//             margin-bottom: 40px;
//             border-bottom: 3px solid #4f46e5;
//             padding-bottom: 20px;
//           }
//           .logo {
//             width: 120px;
//             height: 90px;
//             margin-bottom: 15px;
//             object-fit: contain;
//           }
//           .company-name {
//             font-size: 28px;
//             font-weight: bold;
//             color: #1f2937;
//             margin-bottom: 8px;
//           }
//           .company-subtitle {
//             font-size: 14px;
//             color: #6b7280;
//             margin-bottom: 5px;
//           }
//           .report-title {
//             font-size: 24px;
//             font-weight: bold;
//             color: #4f46e5;
//             margin: 25px 0 15px 0;
//           }
//           .cheque-details {
//             background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
//             padding: 30px;
//             border-radius: 12px;
//             margin: 30px 0;
//             border-left: 5px solid #4f46e5;
//           }
//           .detail-row {
//             display: flex;
//             justify-content: space-between;
//             align-items: center;
//             padding: 12px 0;
//             border-bottom: 1px solid #e5e7eb;
//           }
//           .detail-row:last-child {
//             border-bottom: none;
//           }
//           .detail-label {
//             font-weight: 600;
//             color: #374151;
//             font-size: 16px;
//             min-width: 150px;
//           }
//           .detail-value {
//             font-size: 16px;
//             color: #1f2937;
//             text-align: right;
//             flex: 1;
//           }
//           .amount-highlight {
//             font-size: 20px;
//             font-weight: bold;
//             color: #059669;
//             background: #d1fae5;
//             padding: 8px 16px;
//             border-radius: 8px;
//           }
//           .status-badge {
//             padding: 6px 12px;
//             border-radius: 20px;
//             font-size: 14px;
//             font-weight: 600;
//             text-transform: uppercase;
//           }
//           .status-not-deposited {
//             background: #fef3c7;
//             color: #92400e;
//           }
//           .status-deposited {
//             background: #d1fae5;
//             color: #065f46;
//           }
//           .status-bounced {
//             background: #fee2e2;
//             color: #991b1b;
//           }
//           .status-cleared {
//             background: #dbeafe;
//             color: #1e40af;
//           }
//           .footer {
//             margin-top: 40px;
//             text-align: center;
//             padding-top: 20px;
//             border-top: 2px solid #e5e7eb;
//             color: #6b7280;
//             font-size: 12px;
//           }
//           .generated-info {
//             background: #f3f4f6;
//             padding: 15px;
//             border-radius: 8px;
//             margin-top: 20px;
//             text-align: center;
//             font-size: 12px;
//             color: #6b7280;
//           }
//           @media print {
//             body { 
//               background-color: white; 
//               margin: 0;
//               padding: 10px;
//             }
//             .cheque-container { 
//               box-shadow: none; 
//               margin: 0;
//               padding: 20px;
//             }
//             .header {
//               border-bottom: 2px solid #4f46e5;
//             }
//           }
//         </style>
//       </head>
//       <body>
//         <div class="cheque-container">
//           <div class="header">
//             <img 
//               src="/logo.jpeg" 
//               alt="Company Logo" 
//               class="logo"
//               onerror="this.style.display='none'"
//             />
//             <div class="company-name">JAIN IMPEX</div>
//             <div class="company-subtitle">Plumbing Solutions</div>
//             <div class="company-subtitle">123 Market Road, New Delhi - 110001</div>
//             <div class="company-subtitle">GSTIN: 07ABCDE1234F1Z5 | PAN: ABCDE1234F</div>
//             <div class="company-subtitle">Contact: +91 99999 88888 | Email: info@jainimpex.com</div>
//             <div class="report-title">CHEQUE DETAILS REPORT</div>
//           </div>

//           <div class="cheque-details">
//             <div class="detail-row">
//               <span class="detail-label">Cheque Number:</span>
//               <span class="detail-value" style="font-weight: bold; font-size: 18px;">${viewCheque.chequeNo}</span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Amount:</span>
//               <span class="detail-value amount-highlight">₹${viewCheque.amount.toLocaleString('en-IN')}</span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Received Date:</span>
//               <span class="detail-value">${new Date(viewCheque.date).toLocaleDateString('en-IN', { 
//                 year: 'numeric', 
//                 month: 'long', 
//                 day: 'numeric' 
//               })}</span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Status:</span>
//               <span class="detail-value">
//                 <span class="status-badge ${
//                   viewCheque.status === 'Not Deposited' ? 'status-not-deposited' :
//                   viewCheque.status === 'Deposited' ? 'status-deposited' :
//                   viewCheque.status === 'Bounced' ? 'status-bounced' :
//                   viewCheque.status === 'Cleared' ? 'status-cleared' : 'status-not-deposited'
//                 }">${viewCheque.status}</span>
//               </span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Bank Name:</span>
//               <span class="detail-value">${viewCheque.bankName}</span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Customer Name:</span>
//               <span class="detail-value">${viewCheque.customerName}</span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Customer Code:</span>
//               <span class="detail-value">${viewCheque.customerCode}</span>
//             </div>

//             <div class="detail-row">
//               <span class="detail-label">Remarks:</span>
//               <span class="detail-value">${viewCheque.remarks || 'No remarks'}</span>
//             </div>
//           </div>

//           <div class="generated-info">
//             <strong>Generated on:</strong> ${new Date().toLocaleDateString('en-IN', { 
//               year: 'numeric', 
//               month: 'long', 
//               day: 'numeric',
//               hour: '2-digit',
//               minute: '2-digit'
//             })}
//           </div>

//           <div class="footer">
//             <p><strong>JAIN IMPEX - Plumbing Solutions</strong></p>
//             <p>This is a computer-generated document. No signature required.</p>
//           </div>
//         </div>

//         <script>
//           window.onload = function() {
//             window.print();
//           }
//         </script>
//       </body>
//       </html>
//     `;

//     printWindow.document.write(printHTML);
//     printWindow.document.close();
//   };

//   const closePrintModal = () => {
//     setViewCheque(null);
//     setShowPrintModal(false);
//   };

//   const resetForm = () => {
//     setFormData({
//       amount: "",
//       date: "",
//       status: "Not Deposited",
//       remarks: "",
//       selectedCustomerId: "",
//       customerSearch: "",
//     });
//     setEditingId(null);
//     setShowModal(false);
//   };

//   const handleEdit = (cheque) => {
//     setFormData({
//       amount: cheque.amount,
//       date: cheque.date,
//       status: cheque.status,
//       remarks: cheque.remarks,
//       selectedCustomerId:
//         customers.find((c) => c.code === cheque.customerCode)?.id.toString() ||
//         "",
//       customerSearch: "",
//     });
//     setEditingId(cheque.id);
//     setShowModal(true);
//   };

//   const handleDelete = (id) => {
//     setCheques(cheques.filter((c) => c.id !== id));
//   };

//   const getStatusColor = (status) => {
//     switch (status) {
//       case "Cleared":
//         return "bg-green-100 text-green-800 border-green-200";
//       case "Bounced":
//         return "bg-red-100 text-red-800 border-red-200";
//       case "Not Deposited":
//         return "bg-blue-100 text-blue-800 border-blue-200";
//       case "Deposited":
//         return "bg-yellow-100 text-yellow-800 border-yellow-200";
//       default:
//         return "bg-gray-100 text-gray-800 border-gray-200";
//     }
//   };

//   const getStatusIcon = (status) => {
//     switch (status) {
//       case "Cleared":
//         return <CheckCircle className="w-4 h-4" />;
//       case "Bounced":
//         return <XCircle className="w-4 h-4" />;
//       case "Not Deposited":
//         return <FileText className="w-4 h-4" />;
//       case "Deposited":
//         return <Clock className="w-4 h-4" />;
//       default:
//         return <FileText className="w-4 h-4" />;
//     }
//   };

//   const filteredCheques = cheques
//     .filter((cheque) => {
//       const matchesSearch =
//         cheque.chequeNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
//         cheque.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
//         cheque.customerCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
//         cheque.bankName.toLowerCase().includes(searchTerm.toLowerCase());
//       const matchesCustomer =
//         selectedCustomer === "" || cheque.customerCode === selectedCustomer;
//       const matchesStatus =
//         statusFilter === "All" || cheque.status === statusFilter;
//       return matchesSearch && matchesCustomer && matchesStatus;
//     })
//     .sort((a, b) => {
//       switch (sortBy) {
//         case "amount":
//           return b.amount - a.amount;
//         case "status":
//           return a.status.localeCompare(b.status);
//         case "dueDate":
//           return new Date(a.dueDate) - new Date(b.dueDate);
//         default:
//           return new Date(b.date) - new Date(a.date);
//       }
//     });

//   const totalPages = Math.ceil(filteredCheques.length / itemsPerPage);
//   const startIndex = (currentPage - 1) * itemsPerPage;
//   const paginatedCheques = filteredCheques.slice(
//     startIndex,
//     startIndex + itemsPerPage
//   );

//   const handleItemsPerPageChange = (e) => {
//     setItemsPerPage(Number(e.target.value));
//     setCurrentPage(1);
//   };

//   const getTotalAmount = () => {
//     return cheques.reduce((sum, cheque) => sum + cheque.amount, 0);
//   };

//   const getStatusCounts = () => {
//     return cheques.reduce((acc, cheque) => {
//       acc[cheque.status] = (acc[cheque.status] || 0) + 1;
//       return acc;
//     }, {});
//   };

//   const statusCounts = getStatusCounts();

//   return (
//     <div className="min-h-screen p-4 bg-gray-50">
//       <div className="mx-auto max-w-7xl">
//         <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
//           <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
//             <div>
//               <h1 className="text-2xl font-bold text-gray-900">
//                 Cheque Management
//               </h1>
//               <p className="mt-1 text-gray-600">
//                 Track and manage all your cheque transactions
//               </p>
//             </div>
//             <div className="flex gap-2">
//               <button
//                 onClick={() => setShowModal(true)}
//                 className="flex items-center gap-2 px-4 py-2 font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
//               >
//                 <Plus className="w-4 h-4" />
//                 Add Cheque Details
//               </button>
//             </div>
//           </div>
//         </div>

//         <div className="grid grid-cols-1 gap-6 mb-6 md:grid-cols-4">
//           <div className="p-6 bg-white rounded-lg shadow-sm">
//             <div className="flex items-center">
//               <div className="p-2 bg-[#EF7F1B]/10 rounded-lg">
//                 <IndianRupee className="w-6 h-6 text-blue-600" />
//               </div>
//               <div className="ml-4">
//                 <p className="text-sm font-medium text-gray-600">
//                   Total Amount
//                 </p>
//                 <p className="text-2xl font-bold text-gray-900">
//                   ₹{getTotalAmount().toLocaleString()}
//                 </p>
//               </div>
//             </div>
//           </div>
//           <div className="p-6 bg-white rounded-lg shadow-sm">
//             <div className="flex items-center">
//               <div className="p-2 bg-green-100 rounded-lg">
//                 <CheckCircle className="w-6 h-6 text-green-600" />
//               </div>
//               <div className="ml-4">
//                 <p className="text-sm font-medium text-gray-600">Cleared</p>
//                 <p className="text-2xl font-bold text-gray-900">
//                   {statusCounts.Cleared || 0}
//                 </p>
//               </div>
//             </div>
//           </div>
//           <div className="p-6 bg-white rounded-lg shadow-sm">
//             <div className="flex items-center">
//               <div className="p-2 bg-yellow-100 rounded-lg">
//                 <Clock className="w-6 h-6 text-yellow-600" />
//               </div>
//               <div className="ml-4">
//                 <p className="text-sm font-medium text-gray-600">Pending</p>
//                 <p className="text-2xl font-bold text-gray-900">
//                   {(statusCounts["Not Deposited"] || 0) +
//                     (statusCounts.Deposited || 0)}
//                 </p>
//               </div>
//             </div>
//           </div>
//           <div className="p-6 bg-white rounded-lg shadow-sm">
//             <div className="flex items-center">
//               <div className="p-2 bg-red-100 rounded-lg">
//                 <XCircle className="w-6 h-6 text-red-600" />
//               </div>
//               <div className="ml-4">
//                 <p className="text-sm font-medium text-gray-600">Bounced</p>
//                 <p className="text-2xl font-bold text-gray-900">
//                   {statusCounts.Bounced || 0}
//                 </p>
//               </div>
//             </div>
//           </div>
//         </div>

//         <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
//           <div className="flex flex-col gap-4 sm:flex-row">
//             <div className="relative flex-1">
//               <Search className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
//               <input
//                 type="text"
//                 placeholder="Search by customer name/code..."
//                 value={searchTerm}
//                 onChange={(e) => setSearchTerm(e.target.value)}
//                 className="w-full py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//               />
//             </div>
//             <div className="flex gap-2">
//               <select
//                 value={selectedCustomer}
//                 onChange={(e) => setSelectedCustomer(e.target.value)}
//                 className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//               >
//                 <option value="">All Customers</option>
//                 {customers.map((customer) => (
//                   <option key={customer.code} value={customer.code}>
//                     {customer.name} ({customer.code})
//                   </option>
//                 ))}
//               </select>
//               <select
//                 value={statusFilter}
//                 onChange={(e) => setStatusFilter(e.target.value)}
//                 className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//               >
//                 <option value="All">All Status</option>
//                 <option value="Not Deposited">Not Deposited</option>
//                 <option value="Deposited">Deposited</option>
//                 <option value="Cleared">Cleared</option>
//                 <option value="Bounced">Bounced</option>
//               </select>
//               <select
//                 value={sortBy}
//                 onChange={(e) => setSortBy(e.target.value)}
//                 className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//               >
//                 <option value="date">Sort by Date</option>
//                 <option value="amount">Sort by Amount</option>
//                 <option value="dueDate">Sort by Due Date</option>
//                 <option value="status">Sort by Status</option>
//               </select>
//             </div>
//           </div>
//         </div>

//         <div className="flex justify-end mb-4">
//           <label className="mr-2 text-sm text-gray-600">Rows per page:</label>
//           <select
//             value={itemsPerPage}
//             onChange={handleItemsPerPageChange}
//             className="px-3 py-1 text-sm border border-gray-300 rounded-lg"
//           >
//             <option value={10}>10</option>
//             <option value={20}>20</option>
//             <option value={50}>50</option>
//           </select>
//         </div>

//         <div className="overflow-hidden bg-white rounded-lg shadow-sm">
//           <div className="overflow-x-auto">
//             <table className="w-full">
//               <thead className="bg-gray-50">
//                 <tr>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Customer Name
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Customer Code
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Cheque Details
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Cheque Amount
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Cheque Date
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Status
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Remarks
//                   </th>
//                   <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
//                     Actions
//                   </th>
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {paginatedCheques.map((cheque) => (
//                   <tr key={cheque.id} className="hover:bg-gray-50">
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="text-sm font-medium text-gray-900">
//                         {cheque.customerName}
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="text-sm text-gray-900">
//                         {cheque.customerCode}
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="text-sm font-medium text-gray-900">
//                         {cheque.chequeNo}
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="text-sm font-medium text-gray-900">
//                         ₹{cheque.amount.toLocaleString()}
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="text-sm text-gray-900">{cheque.date}</div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <span
//                         className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(
//                           cheque.status
//                         )}`}
//                       >
//                         {getStatusIcon(cheque.status)}
//                         {cheque.status}
//                       </span>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="text-sm text-gray-900">
//                         {cheque.remarks}
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
//                       <div className="flex space-x-2">
//                         <button
//                           onClick={() => handleView(cheque)}
//                           className="p-1 text-gray-600 hover:text-gray-900"
//                           title="View"
//                         >
//                           <Eye className="w-4 h-4" />
//                         </button>
//                         <button
//                           onClick={() => handleEdit(cheque)}
//                           className="p-1 text-blue-600 hover:text-blue-900"
//                           title="Edit"
//                         >
//                           <Edit className="w-4 h-4" />
//                         </button>
//                         <button
//                           onClick={() => handleDelete(cheque.id)}
//                           className="p-1 text-red-600 hover:text-red-900"
//                           title="Delete"
//                         >
//                           <Trash2 className="w-4 h-4" />
//                         </button>
//                       </div>
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//           {filteredCheques.length === 0 && (
//             <div className="py-12 text-center">
//               <FileText className="w-12 h-12 mx-auto text-gray-400" />
//               <h3 className="mt-2 text-sm font-medium text-gray-900">
//                 No cheques found
//               </h3>
//               <p className="mt-1 text-sm text-gray-500">
//                 Get started by adding a new cheque.
//               </p>
//             </div>
//           )}
//         </div>

//         {filteredCheques.length > 0 && (
//           <div className="flex items-center justify-between mt-4">
//             <p className="text-sm text-gray-600">
//               Showing {startIndex + 1}–
//               {Math.min(startIndex + itemsPerPage, filteredCheques.length)} of{" "}
//               {filteredCheques.length}
//             </p>
//             <div className="flex space-x-2">
//               <button
//                 onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
//                 disabled={currentPage === 1}
//                 className={`px-3 py-1 border rounded ${
//                   currentPage === 1
//                     ? "text-gray-400 cursor-not-allowed"
//                     : "hover:bg-gray-100"
//                 }`}
//               >
//                 Prev
//               </button>
//               {[...Array(totalPages)].map((_, index) => {
//                 const page = index + 1;
//                 return (
//                   <button
//                     key={page}
//                     onClick={() => setCurrentPage(page)}
//                     className={`px-3 py-1 border rounded ${
//                       page === currentPage
//                         ? "bg-blue-600 text-white"
//                         : "hover:bg-gray-100"
//                     }`}
//                   >
//                     {page}
//                   </button>
//                 );
//               })}
//               <button
//                 onClick={() =>
//                   setCurrentPage((prev) => Math.min(prev + 1, totalPages))
//                 }
//                 disabled={currentPage === totalPages}
//                 className={`px-3 py-1 border rounded ${
//                   currentPage === totalPages
//                     ? "text-gray-400 cursor-not-allowed"
//                     : "hover:bg-gray-100"
//                 }`}
//               >
//                 Next
//               </button>
//             </div>
//           </div>
//         )}

//         {showModal && (
//           <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
//             <div className="w-full max-w-2xl bg-white rounded-lg shadow-xl">
//               <div className="p-6 border-b">
//                 <h2 className="text-xl font-semibold text-gray-900">
//                   {editingId ? "Edit Cheque" : "Add Cheque Details"}
//                 </h2>
//               </div>

//               <form onSubmit={handleSubmit} className="p-6 space-y-4">
//                 <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
//                   <div className="md:col-span-2">
//                     <label className="block mb-2 text-sm font-medium text-gray-700">
//                       Search Customer
//                     </label>
//                     <div className="relative">
//                       <Search className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
//                       <input
//                         type="text"
//                         name="customerSearch"
//                         value={formData.customerSearch}
//                         onChange={handleChange}
//                         placeholder="Search by customer name or code..."
//                         className="w-full py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//                       />
//                     </div>
//                   </div>
//                   <div className="md:col-span-2">
//                     <label className="block mb-2 text-sm font-medium text-gray-700">
//                       Select Customer
//                     </label>
//                     <select
//                       name="selectedCustomerId"
//                       value={formData.selectedCustomerId}
//                       onChange={handleChange}
//                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//                       required
//                     >
//                       <option value="">Select a customer</option>
//                       {getUniqueCustomers().map((customer) => (
//                         <option key={customer.id} value={customer.id}>
//                           {customer.name} ({customer.code})
//                         </option>
//                       ))}
//                     </select>
//                   </div>
//                   <div>
//                     <label className="block mb-2 text-sm font-medium text-gray-700">
//                       Cheque Amount
//                     </label>
//                     <input
//                       type="number"
//                       name="amount"
//                       value={formData.amount}
//                       onChange={handleChange}
//                       placeholder="15000"
//                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//                       required
//                     />
//                   </div>
//                   <div>
//                     <label className="block mb-2 text-sm font-medium text-gray-700">
//                       Cheque Date
//                     </label>
//                     <input
//                       type="date"
//                       name="date"
//                       value={formData.date}
//                       onChange={handleChange}
//                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//                       required
//                     />
//                   </div>
//                   <div className="md:col-span-2">
//                     <label className="block mb-2 text-sm font-medium text-gray-700">
//                       Status
//                     </label>
//                     <select
//                       name="status"
//                       value={formData.status}
//                       onChange={handleChange}
//                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//                       required
//                     >
//                       <option value="Not Deposited">Not Deposited</option>
//                       <option value="Deposited">Deposited</option>
//                       <option value="Cleared">Cleared</option>
//                       <option value="Bounced">Bounced</option>
//                     </select>
//                   </div>
//                   <div className="md:col-span-2">
//                     <label className="block mb-2 text-sm font-medium text-gray-700">
//                       Remarks
//                     </label>
//                     <textarea
//                       name="remarks"
//                       value={formData.remarks}
//                       onChange={handleChange}
//                       placeholder="Additional notes..."
//                       rows="3"
//                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
//                     />
//                   </div>
//                 </div>

//                 <div className="flex justify-end pt-6 space-x-3 border-t">
//                   <button
//                     type="button"
//                     onClick={resetForm}
//                     className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
//                   >
//                     Cancel
//                   </button>
//                   <button
//                     type="submit"
//                     className="px-6 py-2 font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
//                   >
//                     {editingId ? "Update" : "Save"} Cheque
//                   </button>
//                 </div>
//               </form>
//             </div>
//           </div>
//         )}

//         {showPrintModal && viewCheque && (
//           <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
//             <div className="w-full max-w-md bg-white rounded-lg shadow-xl">
//               <div className="flex items-center justify-between p-6 mb-4 border-b">
//                 <h2 className="text-xl font-semibold text-gray-900">
//                   Cheque Details
//                 </h2>
//                 <button
//                   onClick={closePrintModal}
//                   className="text-gray-600 hover:text-gray-900"
//                 >
//                   ✕
//                 </button>
//               </div>
//               <div className="p-6 space-y-3">
//                 <p>
//                   <b>Cheque No:</b> {viewCheque.chequeNo}
//                 </p>
//                 <p>
//                   <b>Amount:</b> ₹{viewCheque.amount.toLocaleString()}
//                 </p>
//                 <p>
//                   <b>Received Date:</b> {viewCheque.date}
//                 </p>
//                 {/* <p>
//                   <b>Due Date:</b> {viewCheque.dueDate}
//                 </p> */}
//                 <p>
//                   <b>Status:</b> {viewCheque.status}
//                 </p>
//                 <p>
//                   <b>Bank Name:</b> {viewCheque.bankName}
//                 </p>
//                 <p>
//                   <b>Customer:</b> {viewCheque.customerName} (
//                   {viewCheque.customerCode})
//                 </p>
//                 <p>
//                   <b>Remarks:</b> {viewCheque.remarks}
//                 </p>
//               </div>
//               <div className="flex justify-end p-6 space-x-3 border-t">
//                 <button
//                   onClick={handlePrint}
//                   className="px-6 py-2 font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
//                 >
//                   Print
//                 </button>
//                 <button
//                   onClick={closePrintModal}
//                   className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
//                 >
//                   Close
//                 </button>
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default ChequeManagement;

import { useState, useEffect } from "react";
import apiService from "../services/api";

import {
  Plus,
  Search,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Trash2,
  Edit,
  IndianRupee,
  Loader,
} from "lucide-react";

const ChequeManagement = () => {
  const [dealers, setDealers] = useState([]);
  const [cheques, setCheques] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [lifecycleCheque, setLifecycleCheque] = useState(null);
  const [lifecycleStatus, setLifecycleStatus] = useState('');
  const [lifecycleBank, setLifecycleBank] = useState('');
  const [bounceReason, setBounceReason] = useState('');

  const [formData, setFormData] = useState({
    chequeNo: "",
    amount: "",
    date: "",
    status: "Not Deposited",
    bankName: "",
    remarks: "",
    selectedDealerId: "",
  });

  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDealer, setSelectedDealer] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("date");
  const [viewCheque, setViewCheque] = useState(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState({});
  const [searchLoading, setSearchLoading] = useState(false);
  const [stats, setStats] = useState({
    statusCounts: {},
    totalCount: 0,
    totalAmount: 0
  });

  // Fetch dealers and cheques on component mount
  useEffect(() => {
    fetchDealers();
    fetchCheques();
    fetchStats();
    apiService.getBankAccounts().then((response) => {
      const accounts = response?.data || [];
      setBankAccounts(accounts);
      const preferred = accounts.find((account) => account.isPrimary) || (accounts.length === 1 ? accounts[0] : null);
      if (preferred) setLifecycleBank(preferred._id);
    }).catch(() => setBankAccounts([]));
  }, []);

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setCurrentPage(1); // Reset to first page when searching
      setSearchLoading(true);
      fetchCheques().finally(() => setSearchLoading(false));
    }, 300); // 300ms delay for better responsiveness

    return () => clearTimeout(timeoutId);
  }, [searchTerm, statusFilter, selectedDealer, sortBy]);

  // Fetch cheques when pagination changes
  useEffect(() => {
    if (!searchLoading) {
      fetchCheques();
    }
  }, [currentPage, itemsPerPage]);

  const fetchDealers = async () => {
    try {
      const response = await apiService.getDealers({ page: 1, limit: 1000 });
      if (response.success) {
        setDealers(response.dealers);
      }
    } catch (error) {
      console.error('Error fetching dealers:', error);
      setError('Failed to load dealers');
    }
  };

  const fetchCheques = async () => {
    try {
      // Don't set main loading state for search operations
      if (!searchLoading) {
        setLoading(true);
      }
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        status: statusFilter === 'All' ? '' : statusFilter,
        dealer: selectedDealer,
        sortBy: sortBy,
        sortOrder: 'desc'
      };

      const response = await apiService.getCheques(params);
      if (response.success) {
        setCheques(response.cheques);
        setPagination(response.pagination);
      }
    } catch (error) {
      console.error('Error fetching cheques:', error);
      setError('Failed to load cheques');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getChequeStats();
      if (response.success) {
        setStats(response);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
      // Don't set error for stats failure as it's not critical
    }
  };


  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError("");

      // Validate required fields
      if (!formData.chequeNo.trim()) {
        setError("Cheque number is required");
        return;
      }

      if (!formData.amount || parseFloat(formData.amount) <= 0) {
        setError("Valid amount is required");
        return;
      }

      if (!formData.date) {
        setError("Cheque date is required");
        return;
      }

      if (!formData.bankName.trim()) {
        setError("Bank name is required");
        return;
      }

      if (!formData.selectedDealerId) {
        setError("Please select a dealer");
        return;
      }

      const chequeData = {
        chequeNo: formData.chequeNo.trim(),
        amount: parseFloat(formData.amount),
        date: formData.date,
        status: formData.status,
        bankName: formData.bankName.trim(),
        dealerId: formData.selectedDealerId,
        remarks: formData.remarks.trim(),
      };

      if (editingId) {
        await apiService.updateCheque(editingId, { remarks: chequeData.remarks });
      } else {
        await apiService.createCheque(chequeData);
        // message.success("Cheque created successfully");
      }

      // Refresh data
      fetchCheques();
      fetchStats();
      resetForm();
    } catch (error) {
      console.error('Error saving cheque:', error);
      setError(error.response?.data?.message || 'Failed to save cheque');
    }
  };

  const handleView = (cheque) => {
    setViewCheque(cheque);
    setShowPrintModal(true);
  };

  const handlePrint = () => {
    if (!viewCheque) return;

    const printWindow = window.open('', '_blank');

    const printHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Cheque Details - ${viewCheque.chequeNo}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #f8f9fa;
            color: #333;
            line-height: 1.6;
          }
          .cheque-container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            padding: 40px;
            box-shadow: 0 0 20px rgba(0,0,0,0.1);
            border-radius: 10px;
          }
          .header {
            text-align: center;
            margin-bottom: 40px;
            border-bottom: 3px solid #4f46e5;
            padding-bottom: 20px;
          }
          .logo {
            width: 120px;
            height: 90px;
            margin-bottom: 15px;
            object-fit: contain;
          }
          .company-name {
            font-size: 28px;
            font-weight: bold;
            color: #1f2937;
            margin-bottom: 8px;
          }
          .company-subtitle {
            font-size: 14px;
            color: #6b7280;
            margin-bottom: 5px;
          }
          .report-title {
            font-size: 24px;
            font-weight: bold;
            color: #4f46e5;
            margin: 25px 0 15px 0;
          }
          .cheque-details {
            background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
            padding: 30px;
            border-radius: 12px;
            margin: 30px 0;
            border-left: 5px solid #4f46e5;
          }
          .detail-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 12px 0;
            border-bottom: 1px solid #e5e7eb;
          }
          .detail-row:last-child {
            border-bottom: none;
          }
          .detail-label {
            font-weight: 600;
            color: #374151;
            font-size: 16px;
            min-width: 150px;
          }
          .detail-value {
            font-size: 16px;
            color: #1f2937;
            text-align: right;
            flex: 1;
          }
          .amount-highlight {
            font-size: 20px;
            font-weight: bold;
            color: #059669;
            background: #d1fae5;
            padding: 8px 16px;
            border-radius: 8px;
          }
          .status-badge {
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 14px;
            font-weight: 600;
            text-transform: uppercase;
          }
          .status-not-deposited {
            background: #fef3c7;
            color: #92400e;
          }
          .status-deposited {
            background: #d1fae5;
            color: #065f46;
          }
          .status-bounced {
            background: #fee2e2;
            color: #991b1b;
          }
          .status-cleared {
            background: #dbeafe;
            color: #1e40af;
          }
          .footer {
            margin-top: 40px;
            text-align: center;
            padding-top: 20px;
            border-top: 2px solid #e5e7eb;
            color: #6b7280;
            font-size: 12px;
          }
          .generated-info {
            background: #f3f4f6;
            padding: 15px;
            border-radius: 8px;
            margin-top: 20px;
            text-align: center;
            font-size: 12px;
            color: #6b7280;
          }
          @media print {
            body { 
              background-color: white; 
              margin: 0;
              padding: 10px;
            }
            .cheque-container { 
              box-shadow: none; 
              margin: 0;
              padding: 20px;
            }
            .header {
              border-bottom: 2px solid #4f46e5;
            }
          }
        </style>
      </head>
      <body>
        <div class="cheque-container">
          <div class="header">
            <img 
              src="/logo.jpeg" 
              alt="Company Logo" 
              class="logo"
              onerror="this.style.display='none'"
            />
            <div class="company-name">JAIN IMPEX</div>
            <div class="company-subtitle">Plumbing Solutions</div>
            <div class="company-subtitle">123 Market Road, New Delhi - 110001</div>
            <div class="company-subtitle">GSTIN: 07ABCDE1234F1Z5 | PAN: ABCDE1234F</div>
            <div class="company-subtitle">Contact: +91 99999 88888 | Email: info@jainimpex.com</div>
            <div class="report-title">CHEQUE DETAILS REPORT</div>
          </div>
          
          <div class="cheque-details">
            <div class="detail-row">
              <span class="detail-label">Cheque Number:</span>
              <span class="detail-value" style="font-weight: bold; font-size: 18px;">${viewCheque.chequeNo}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Amount:</span>
              <span class="detail-value amount-highlight">₹${viewCheque.amount.toLocaleString('en-IN')}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Received Date:</span>
              <span class="detail-value">${new Date(viewCheque.date).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Status:</span>
              <span class="detail-value">
                <span class="status-badge ${viewCheque.status === 'Not Deposited' ? 'status-not-deposited' :
        viewCheque.status === 'Deposited' ? 'status-deposited' :
          viewCheque.status === 'Bounced' ? 'status-bounced' :
            viewCheque.status === 'Cleared' ? 'status-cleared' : 'status-not-deposited'
      }">${viewCheque.status}</span>
              </span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Bank Name:</span>
              <span class="detail-value">${viewCheque.bankName}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Dealer Name:</span>
              <span class="detail-value">${viewCheque.dealerName || 'N/A'}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Dealer Code:</span>
              <span class="detail-value">${viewCheque.dealerCode || 'N/A'}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">Remarks:</span>
              <span class="detail-value">${viewCheque.remarks || 'No remarks'}</span>
            </div>
          </div>
          
          <div class="generated-info">
            <strong>Generated on:</strong> ${new Date().toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })}
          </div>
          
          <div class="footer">
            <p><strong>JAIN IMPEX - Plumbing Solutions</strong></p>
            <p>This is a computer-generated document. No signature required.</p>
          </div>
        </div>
        
        <script>
          window.onload = function() {
            window.print();
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(printHTML);
    printWindow.document.close();
  };

  const closePrintModal = () => {
    setViewCheque(null);
    setShowPrintModal(false);
  };

  const resetForm = () => {
    setFormData({
      chequeNo: "",
      amount: "",
      date: "",
      status: "Not Deposited",
      bankName: "",
      remarks: "",
      selectedDealerId: "",
    });
    setEditingId(null);
    setShowModal(false);
    setError("");
  };

  const handleEdit = (cheque) => {
    setFormData({
      chequeNo: cheque.chequeNo,
      amount: cheque.amount,
      date: cheque.date.split('T')[0],
      status: cheque.status,
      bankName: cheque.bankName,
      remarks: cheque.remarks,
      selectedDealerId: cheque.dealerId?._id || cheque.dealerId || "",
    });
    setEditingId(cheque._id);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this cheque?')) {
      try {
        await apiService.deleteCheque(id);
        fetchCheques();
        fetchStats();
      } catch (error) {
        console.error('Error deleting cheque:', error);
        setError(error.response?.data?.message || 'Failed to delete cheque');
      }
    }
  };

  const openLifecycle = (cheque, status) => {
    setLifecycleCheque(cheque);
    setLifecycleStatus(status);
    setBounceReason('');
    setError('');
  };

  const submitLifecycle = async () => {
    if (!lifecycleCheque || !lifecycleStatus) return;
    if (['Deposited', 'Cleared'].includes(lifecycleStatus) && !lifecycleBank) {
      setError('Select the company bank account');
      return;
    }
    if (lifecycleStatus === 'Bounced' && !bounceReason.trim()) {
      setError('Bounce reason is required');
      return;
    }
    try {
      setLoading(true);
      await apiService.updateChequeStatus(lifecycleCheque._id, lifecycleStatus, {
        bankAccount: lifecycleBank || undefined,
        bounceReason: bounceReason.trim() || undefined,
      });
      setLifecycleCheque(null);
      setLifecycleStatus('');
      setBounceReason('');
      await Promise.all([fetchCheques(), fetchStats()]);
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to update cheque status');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Cleared":
        return "bg-green-100 text-green-800 border-green-200";
      case "Bounced":
        return "bg-red-100 text-red-800 border-red-200";
      case "Not Deposited":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "Deposited":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "Cleared":
        return <CheckCircle className="w-4 h-4" />;
      case "Bounced":
        return <XCircle className="w-4 h-4" />;
      case "Not Deposited":
        return <FileText className="w-4 h-4" />;
      case "Deposited":
        return <Clock className="w-4 h-4" />;
      default:
        return <FileText className="w-4 h-4" />;
    }
  };

  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(Number(e.target.value));
    setCurrentPage(1);
  };

  // Calculate stats locally if API fails
  const getLocalStats = () => {
    const statusCounts = cheques.reduce((acc, cheque) => {
      acc[cheque.status] = (acc[cheque.status] || 0) + 1;
      return acc;
    }, {});

    const totalAmount = cheques.reduce((sum, cheque) => sum + cheque.amount, 0);

    return {
      statusCounts,
      totalCount: cheques.length,
      totalAmount
    };
  };

  const localStats = getLocalStats();
  const displayStats = stats.totalCount > 0 ? stats : localStats;

  return (
    <div className="min-h-screen p-4 bg-gray-50">
      <div className="mx-auto max-w-7xl">
        {/* Error Alert */}
        {error && (
          <div className="p-4 mb-6 text-red-700 bg-red-100 border border-red-300 rounded-lg">
            <div className="flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => setError("")} className="text-red-700 hover:text-red-900">
                ✕
              </button>
            </div>
          </div>
        )}

        <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Cheque Management
              </h1>
              <p className="mt-1 text-gray-600">
                Track and manage all your cheque transactions
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowModal(true)}
                className="flex items-center gap-2 px-4 py-2 font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Add Cheque Details
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-6 mb-6 md:grid-cols-4">
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="p-2 bg-[#EF7F1B]/10 rounded-lg">
                <IndianRupee className="w-6 h-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">
                  Total Amount
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  ₹{displayStats.totalAmount?.toLocaleString() || 0}
                </p>
              </div>
            </div>
          </div>
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Cleared</p>
                <p className="text-2xl font-bold text-gray-900">
                  {displayStats.statusCounts?.Cleared || 0}
                </p>
              </div>
            </div>
          </div>
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="w-6 h-6 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Pending</p>
                <p className="text-2xl font-bold text-gray-900">
                  {(displayStats.statusCounts?.["Not Deposited"] || 0) +
                    (displayStats.statusCounts?.Deposited || 0)}
                </p>
              </div>
            </div>
          </div>
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="w-6 h-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Bounced</p>
                <p className="text-2xl font-bold text-gray-900">
                  {displayStats.statusCounts?.Bounced || 0}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
              <input
                type="text"
                placeholder="Search by cheque no, dealer name, code, or bank..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`w-full py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${searchLoading ? 'pr-10' : ''}`}
                disabled={loading && !searchLoading}
                autoComplete="off"
              />
              {searchLoading && (
                <Loader className="absolute w-4 h-4 text-gray-400 animate-spin transform -translate-y-1/2 right-3 top-1/2" />
              )}
            </div>
            <div className="flex gap-2">
              <select
                value={selectedDealer}
                onChange={(e) => setSelectedDealer(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                disabled={loading && !searchLoading}
              >
                <option value="">All Dealers</option>
                {dealers.map((dealer) => (
                  <option key={dealer.code} value={dealer.code}>
                    {dealer.name} ({dealer.code})
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                disabled={loading && !searchLoading}
              >
                <option value="All">All Status</option>
                <option value="Not Deposited">Not Deposited</option>
                <option value="Deposited">Deposited</option>
                <option value="Cleared">Cleared</option>
                <option value="Bounced">Bounced</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                disabled={loading && !searchLoading}
              >
                <option value="date">Sort by Date</option>
                <option value="amount">Sort by Amount</option>
                <option value="chequeNo">Sort by Cheque No</option>
                <option value="status">Sort by Status</option>
              </select>
            </div>
          </div>
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <label className="text-sm text-gray-600">Rows per page:</label>
            <select
              value={itemsPerPage}
              onChange={handleItemsPerPageChange}
              className="px-3 py-1 text-sm border border-gray-300 rounded-lg"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
          {pagination.totalItems > 0 && (
            <p className="text-sm text-gray-600">
              Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, pagination.totalItems)} of {pagination.totalItems}
            </p>
          )}
        </div>

        {/* Cheques Table */}
        <div className="overflow-hidden bg-white rounded-lg shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Dealer Name
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Dealer Code
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Cheque Details
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Cheque Amount
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Cheque Date
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Status
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Remarks
                      </th>
                      <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {cheques.map((cheque) => (
                      <tr key={cheque._id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {cheque.dealerName || 'N/A'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {cheque.dealerCode || 'N/A'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {cheque.chequeNo}
                          </div>
                          <div className="text-xs text-gray-500">
                            {cheque.bankName}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            ₹{cheque.amount.toLocaleString()}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {new Date(cheque.date).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(
                              cheque.status
                            )}`}
                          >
                            {getStatusIcon(cheque.status)}
                            {cheque.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900 max-w-xs truncate">
                            {cheque.remarks}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                          <div className="flex flex-wrap gap-2">
                            <button onClick={() => handleView(cheque)} className="p-1 text-gray-600 hover:text-gray-900" title="View"><Eye className="w-4 h-4" /></button>
                            <button onClick={() => handleEdit(cheque)} className="p-1 text-blue-600 hover:text-blue-900" title="Edit remarks"><Edit className="w-4 h-4" /></button>
                            {cheque.status === 'Not Deposited' && <button onClick={() => openLifecycle(cheque, 'Deposited')} className="p-1 text-amber-600 hover:text-amber-900" title="Mark deposited"><Clock className="w-4 h-4" /></button>}
                            {cheque.status === 'Deposited' && <button onClick={() => openLifecycle(cheque, 'Cleared')} className="p-1 text-green-600 hover:text-green-900" title="Mark cleared"><CheckCircle className="w-4 h-4" /></button>}
                            {cheque.status !== 'Bounced' && <button onClick={() => openLifecycle(cheque, 'Bounced')} className="p-1 text-red-600 hover:text-red-900" title="Mark bounced"><XCircle className="w-4 h-4" /></button>}
                            {!cheque.receiptVoucher && <button onClick={() => handleDelete(cheque._id)} className="p-1 text-red-600 hover:text-red-900" title="Delete legacy unposted cheque"><Trash2 className="w-4 h-4" /></button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {cheques.length === 0 && !loading && (
                <div className="py-12 text-center">
                  <FileText className="w-12 h-12 mx-auto text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">
                    No cheques found
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Get started by adding a new cheque.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-sm text-gray-600">
              Page {pagination.currentPage} of {pagination.totalPages}
            </p>
            <div className="flex space-x-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className={`px-3 py-1 border rounded ${currentPage === 1
                    ? "text-gray-400 cursor-not-allowed"
                    : "hover:bg-gray-100"
                  }`}
              >
                Prev
              </button>
              {[...Array(pagination.totalPages)].map((_, index) => {
                const page = index + 1;
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-1 border rounded ${page === currentPage
                        ? "bg-blue-600 text-white"
                        : "hover:bg-gray-100"
                      }`}
                  >
                    {page}
                  </button>
                );
              })}
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, pagination.totalPages))}
                disabled={currentPage === pagination.totalPages}
                className={`px-3 py-1 border rounded ${currentPage === pagination.totalPages
                    ? "text-gray-400 cursor-not-allowed"
                    : "hover:bg-gray-100"
                  }`}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {lifecycleCheque && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-gray-900">{lifecycleStatus} cheque {lifecycleCheque.chequeNo}</h2>
              <p className="mt-1 text-sm text-gray-600">₹{Number(lifecycleCheque.amount || 0).toLocaleString('en-IN')}</p>
              {['Deposited', 'Cleared'].includes(lifecycleStatus) && (
                <div className="mt-4">
                  <label className="mb-2 block text-sm font-medium text-gray-700">Company bank account *</label>
                  <select value={lifecycleBank} onChange={(event) => setLifecycleBank(event.target.value)} className="w-full rounded-lg border px-3 py-2">
                    <option value="">Select bank account</option>
                    {bankAccounts.filter((account) => account.isActive !== false).map((account) => <option key={account._id} value={account._id}>{account.accountName} — {account.bankName}</option>)}
                  </select>
                </div>
              )}
              {lifecycleStatus === 'Bounced' && (
                <div className="mt-4">
                  <label className="mb-2 block text-sm font-medium text-gray-700">Bounce reason *</label>
                  <textarea value={bounceReason} onChange={(event) => setBounceReason(event.target.value)} className="w-full rounded-lg border px-3 py-2" rows={3} />
                </div>
              )}
              <div className="mt-5 flex gap-3">
                <button type="button" onClick={submitLifecycle} disabled={loading} className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">Confirm</button>
                <button type="button" onClick={() => setLifecycleCheque(null)} className="rounded-lg border px-4 py-2">Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* Add/Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
            <div className="w-full max-w-2xl bg-white rounded-lg shadow-xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold text-gray-900">
                  {editingId ? "Edit Cheque" : "Add Cheque Details"}
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {editingId && (
                    <p className="md:col-span-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
                      Posted cheque number, amount, date, bank, dealer, and status are immutable. Only remarks can be edited; use lifecycle actions for deposit, clearance, or bounce.
                    </p>
                  )}
                  {/* Cheque Number - MANUAL ENTRY */}
                  <div>
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Cheque Number *
                    </label>
                    <input
                      type="text"
                      name="chequeNo"
                      value={formData.chequeNo}
                      onChange={handleChange}
                      disabled={Boolean(editingId)}
                      placeholder="Enter cheque number (e.g., 123456)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>

                  {/* Amount */}
                  <div>
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Cheque Amount *
                    </label>
                    <input
                      type="number"
                      name="amount"
                      value={formData.amount}
                      onChange={handleChange}
                      disabled={Boolean(editingId)}
                      placeholder="15000"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                      min="0"
                      step="0.01"
                    />
                  </div>

                  {/* Date */}
                  <div>
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Cheque Date *
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleChange}
                      disabled={Boolean(editingId)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>

                  {/* Bank Name - MANUAL ENTRY */}
                  <div>
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Bank Name *
                    </label>
                    <input
                      type="text"
                      name="bankName"
                      value={formData.bankName}
                      onChange={handleChange}
                      disabled={Boolean(editingId)}
                      placeholder="Enter bank name"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    />
                  </div>

                  {/* Dealer Selection */}
                  <div className="md:col-span-2">
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Select Dealer *
                    </label>
                    <select
                      name="selectedDealerId"
                      value={formData.selectedDealerId}
                      onChange={handleChange}
                      disabled={Boolean(editingId)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      required
                    >
                      <option value="">Select a dealer</option>
                      {dealers.map((dealer) => (
                        <option key={dealer._id} value={dealer._id}>
                          {dealer.name} ({dealer.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status */}
                  <div className="md:col-span-2">
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Status
                    </label>
                    <select
                      name="status"
                      value={formData.status}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                      required
                    >
                      <option value="Not Deposited">Not Deposited — use lifecycle actions after receipt</option>
                      <option value="Deposited">Deposited</option>
                      <option value="Cleared">Cleared</option>
                      <option value="Bounced">Bounced</option>
                    </select>
                  </div>

                  {/* Remarks */}
                  <div className="md:col-span-2">
                    <label className="block mb-2 text-sm font-medium text-gray-700">
                      Remarks
                    </label>
                    <textarea
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleChange}
                      placeholder="Additional notes..."
                      rows="3"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-6 space-x-3 border-t">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    {editingId ? "Update" : "Save"} Cheque
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Print Modal */}
        {showPrintModal && viewCheque && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
            <div className="w-full max-w-md bg-white rounded-lg shadow-xl">
              <div className="flex items-center justify-between p-6 mb-4 border-b">
                <h2 className="text-xl font-semibold text-gray-900">
                  Cheque Details
                </h2>
                <button
                  onClick={closePrintModal}
                  className="text-gray-600 hover:text-gray-900"
                >
                  ✕
                </button>
              </div>
              <div className="p-6 space-y-3">
                <p>
                  <b>Cheque No:</b> {viewCheque.chequeNo}
                </p>
                <p>
                  <b>Amount:</b> ₹{viewCheque.amount.toLocaleString()}
                </p>
                <p>
                  <b>Received Date:</b> {new Date(viewCheque.date).toLocaleDateString()}
                </p>
                <p>
                  <b>Status:</b> {viewCheque.status}
                </p>
                <p>
                  <b>Bank Name:</b> {viewCheque.bankName}
                </p>
                <p>
                  <b>Dealer:</b> {viewCheque.dealerName || 'N/A'} ({viewCheque.dealerCode || 'N/A'})
                </p>
                <p>
                  <b>Remarks:</b> {viewCheque.remarks || 'No remarks'}
                </p>
              </div>
              <div className="flex justify-end p-6 space-x-3 border-t">
                <button
                  onClick={handlePrint}
                  className="px-6 py-2 font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Print
                </button>
                <button
                  onClick={closePrintModal}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChequeManagement;