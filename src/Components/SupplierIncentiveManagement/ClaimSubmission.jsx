// import React, { useState } from 'react';
// import { Plus, Upload, FileText, Eye, Download, X, Check, Clock, AlertCircle } from 'lucide-react';

// const ClaimSubmission = () => {
//   const [claims, setClaims] = useState([
//     {
//       id: 'CLM001',
//       supplierId: 'SUP001',
//       supplierName: 'ABC Industries',
//       schemeType: 'Volume Discount',
//       claimAmount: 25000,
//       claimPeriod: '2024-Q1',
//       submissionDate: '2024-03-15',
//       status: 'Pending',
//       documents: [
//         { name: 'purchase_summary.pdf', size: '2.1 MB', type: 'pdf' },
//         { name: 'invoice_copies.zip', size: '5.8 MB', type: 'zip' }
//       ],
//       description: 'Quarterly volume discount claim for Q1 2024'
//     },
//     {
//       id: 'CLM002',
//       supplierId: 'SUP002',
//       supplierName: 'XYZ Corp',
//       schemeType: 'Cash Back',
//       claimAmount: 15000,
//       claimPeriod: '2024-Q1',
//       submissionDate: '2024-03-10',
//       status: 'Approved',
//       approvedAmount: 15000,
//       documents: [
//         { name: 'cashback_calculation.xlsx', size: '1.2 MB', type: 'excel' }
//       ],
//       description: 'Cashback claim for electronic items'
//     }
//   ]);

//   const [showClaimForm, setShowClaimForm] = useState(false);
//   const [newClaim, setNewClaim] = useState({
//     supplierId: '',
//     supplierName: '',
//     schemeType: '',
//     claimAmount: '',
//     claimPeriod: '',
//     description: '',
//     documents: []
//   });

//   const [suppliers] = useState([
//     { id: 'SUP001', name: 'ABC Industries' },
//     { id: 'SUP002', name: 'XYZ Corp' },
//     { id: 'SUP003', name: 'PQR Ltd' }
//   ]);

//   const [schemeTypes] = useState([
//     'Volume Discount',
//     'Cash Back',
//     'Trade Scheme',
//     'Display Scheme',
//     'Promotional Offer'
//   ]);

//   const handleFileUpload = (event) => {
//     const files = Array.from(event.target.files);
//     const fileData = files.map(file => ({
//       name: file.name,
//       size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
//       type: file.type.includes('pdf') ? 'pdf' : 
//             file.type.includes('excel') || file.type.includes('sheet') ? 'excel' : 
//             file.type.includes('zip') ? 'zip' : 'file'
//     }));
    
//     setNewClaim(prev => ({
//       ...prev,
//       documents: [...prev.documents, ...fileData]
//     }));
//   };

//   const submitClaim = () => {
//     if (!newClaim.supplierId || !newClaim.claimAmount || !newClaim.schemeType) {
//       alert('Please fill all required fields');
//       return;
//     }

//     const claim = {
//       id: `CLM${String(claims.length + 1).padStart(3, '0')}`,
//       ...newClaim,
//       claimAmount: parseFloat(newClaim.claimAmount),
//       submissionDate: new Date().toISOString().split('T')[0],
//       status: 'Pending'
//     };

//     setClaims(prev => [...prev, claim]);
//     setNewClaim({
//       supplierId: '',
//       supplierName: '',
//       schemeType: '',
//       claimAmount: '',
//       claimPeriod: '',
//       description: '',
//       documents: []
//     });
//     setShowClaimForm(false);
//   };

//   const getStatusColor = (status) => {
//     switch(status) {
//       case 'Approved': return 'text-green-600 bg-green-50';
//       case 'Rejected': return 'text-red-600 bg-red-50';
//       case 'Pending': return 'text-yellow-600 bg-yellow-50';
//       default: return 'text-gray-600 bg-gray-50';
//     }
//   };

//   const getFileIcon = (type) => {
//     switch(type) {
//       case 'pdf': return <FileText className="w-4 h-4 text-red-500" />;
//       case 'excel': return <FileText className="w-4 h-4 text-green-500" />;
//       case 'zip': return <FileText className="w-4 h-4 text-blue-500" />;
//       default: return <FileText className="w-4 h-4 text-gray-500" />;
//     }
//   };

//   return (
//     <div className="min-h-screen bg-gray-50 p-6">
//       <div className="max-w-7xl mx-auto">
//         <div className="mb-6">
//           <h1 className="text-2xl font-bold text-gray-900">Claim Submissions</h1>
//           <p className="text-gray-600">Submit and manage supplier claims</p>
//         </div>

//         <div className="space-y-6">
//           <div className="flex justify-between items-center">
//             <h3 className="text-lg font-semibold">Claim Submissions</h3>
//             <button
//               onClick={() => setShowClaimForm(true)}
//               className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
//             >
//               <Plus className="w-4 h-4" />
//               New Claim
//             </button>
//           </div>

//           {showClaimForm && (
//             <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
//               <div className="bg-white p-6 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
//                 <div className="flex justify-between items-center mb-4">
//                   <h4 className="text-lg font-semibold">Submit New Claim</h4>
//                   <button
//                     onClick={() => setShowClaimForm(false)}
//                     className="text-gray-400 hover:text-gray-600"
//                   >
//                     <X className="w-5 h-5" />
//                   </button>
//                 </div>

//                 <div className="space-y-4">
//                   <div className="grid grid-cols-2 gap-4">
//                     <div>
//                       <label className="block text-sm font-medium mb-1">Supplier *</label>
//                       <select
//                         value={newClaim.supplierId}
//                         onChange={(e) => {
//                           const supplier = suppliers.find(s => s.id === e.target.value);
//                           setNewClaim(prev => ({
//                             ...prev,
//                             supplierId: e.target.value,
//                             supplierName: supplier ? supplier.name : ''
//                           }));
//                         }}
//                         className="w-full border rounded-lg px-3 py-2"
//                         required
//                       >
//                         <option value="">Select Supplier</option>
//                         {suppliers.map(supplier => (
//                           <option key={supplier.id} value={supplier.id}>
//                             {supplier.name}
//                           </option>
//                         ))}
//                       </select>
//                     </div>

//                     <div>
//                       <label className="block text-sm font-medium mb-1">Scheme Type *</label>
//                       <select
//                         value={newClaim.schemeType}
//                         onChange={(e) => setNewClaim(prev => ({ ...prev, schemeType: e.target.value }))}
//                         className="w-full border rounded-lg px-3 py-2"
//                         required
//                       >
//                         <option value="">Select Scheme Type</option>
//                         {schemeTypes.map(type => (
//                           <option key={type} value={type}>{type}</option>
//                         ))}
//                       </select>
//                     </div>
//                   </div>

//                   <div className="grid grid-cols-2 gap-4">
//                     <div>
//                       <label className="block text-sm font-medium mb-1">Claim Amount *</label>
//                       <input
//                         type="number"
//                         value={newClaim.claimAmount}
//                         onChange={(e) => setNewClaim(prev => ({ ...prev, claimAmount: e.target.value }))}
//                         className="w-full border rounded-lg px-3 py-2"
//                         placeholder="Enter amount"
//                         required
//                       />
//                     </div>

//                     <div>
//                       <label className="block text-sm font-medium mb-1">Claim Period</label>
//                       <input
//                         type="text"
//                         value={newClaim.claimPeriod}
//                         onChange={(e) => setNewClaim(prev => ({ ...prev, claimPeriod: e.target.value }))}
//                         className="w-full border rounded-lg px-3 py-2"
//                         placeholder="e.g., 2024-Q1"
//                       />
//                     </div>
//                   </div>

//                   <div>
//                     <label className="block text-sm font-medium mb-1">Description</label>
//                     <textarea
//                       value={newClaim.description}
//                       onChange={(e) => setNewClaim(prev => ({ ...prev, description: e.target.value }))}
//                       className="w-full border rounded-lg px-3 py-2 h-20 resize-none"
//                       placeholder="Enter claim description"
//                     />
//                   </div>

//                   <div>
//                     <label className="block text-sm font-medium mb-1">Upload Documents</label>
//                     <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
//                       <input
//                         type="file"
//                         multiple
//                         onChange={handleFileUpload}
//                         className="hidden"
//                         id="file-upload"
//                         accept=".pdf,.xlsx,.xls,.zip,.jpg,.png"
//                       />
//                       <label
//                         htmlFor="file-upload"
//                         className="flex items-center justify-center gap-2 text-gray-600 hover:text-blue-600 cursor-pointer"
//                       >
//                         <Upload className="w-5 h-5" />
//                         Click to upload or drag and drop
//                       </label>
//                     </div>

//                     {newClaim.documents.length > 0 && (
//                       <div className="mt-3 space-y-2">
//                         {newClaim.documents.map((doc, index) => (
//                           <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
//                             {getFileIcon(doc.type)}
//                             <span className="text-sm">{doc.name}</span>
//                             <span className="text-xs text-gray-500">({doc.size})</span>
//                             <button
//                               onClick={() => {
//                                 setNewClaim(prev => ({
//                                   ...prev,
//                                   documents: prev.documents.filter((_, i) => i !== index)
//                                 }));
//                               }}
//                               className="ml-auto text-red-500 hover:text-red-700"
//                             >
//                               <X className="w-4 h-4" />
//                             </button>
//                           </div>
//                         ))}
//                       </div>
//                     )}
//                   </div>

//                   <div className="flex gap-3 pt-4">
//                     <button
//                       onClick={submitClaim}
//                       className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
//                     >
//                       Submit Claim
//                     </button>
//                     <button
//                       onClick={() => setShowClaimForm(false)}
//                       className="flex-1 border border-gray-300 py-2 px-4 rounded-lg hover:bg-gray-50 transition-colors"
//                     >
//                       Cancel
//                     </button>
//                   </div>
//                 </div>
//               </div>
//             </div>
//           )}

//           <div className="bg-white rounded-lg border overflow-hidden">
//             <div className="overflow-x-auto">
//               <table className="w-full">
//                 <thead className="bg-gray-50">
//                   <tr>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Claim ID
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Supplier
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Scheme Type
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Amount
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Period
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Status
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Documents
//                     </th>
//                     <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                       Actions
//                     </th>
//                   </tr>
//                 </thead>
//                 <tbody className="bg-white divide-y divide-gray-200">
//                   {claims.map((claim) => (
//                     <tr key={claim.id} className="hover:bg-gray-50">
//                       <td className="px-4 py-3 text-sm font-medium text-gray-900">
//                         {claim.id}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-gray-900">
//                         {claim.supplierName}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-gray-900">
//                         {claim.schemeType}
//                       </td>
//                       <td className="px-4 py-3 text-sm font-medium text-gray-900">
//                         ₹{claim.claimAmount.toLocaleString()}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-gray-900">
//                         {claim.claimPeriod}
//                       </td>
//                       <td className="px-4 py-3 text-sm">
//                         <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(claim.status)}`}>
//                           {claim.status}
//                         </span>
//                       </td>
//                       <td className="px-4 py-3 text-sm">
//                         <div className="flex items-center gap-2">
//                           <FileText className="w-4 h-4 text-gray-400" />
//                           {claim.documents?.length || 0}
//                         </div>
//                       </td>
//                       <td className="px-4 py-3 text-sm">
//                         <div className="flex items-center gap-2">
//                           <button className="text-blue-600 hover:text-blue-800">
//                             <Eye className="w-4 h-4" />
//                           </button>
//                           <button className="text-green-600 hover:text-green-800">
//                             <Download className="w-4 h-4" />
//                           </button>
//                         </div>
//                       </td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default ClaimSubmission;
import React, { useState } from 'react';

const ClaimSubmission = () => {
  const [claimData, setClaimData] = useState({
    poNumber: '',
    grnNumber: '',
    supplier: '',
    claimType: '',
    quantity: '',
    amount: '',
    description: ''
  });
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState('draft');

  const handleInputChange = (e) => {
    setClaimData({
      ...claimData,
      [e.target.name]: e.target.value
    });
  };

  const handleFileUpload = (e) => {
    setFiles([...files, ...Array.from(e.target.files)]);
  };

  const removeFile = (index) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setStatus('submitted');
    // Here you would typically send data to backend
    console.log('Claim submitted:', { claimData, files });
  };

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Submit Claim to Supplier</h2>
      
      {status === 'submitted' ? (
        <div className="bg-green-100 p-4 rounded-lg">
          <h3 className="text-green-800 font-semibold">Claim Submitted Successfully!</h3>
          <p className="text-green-600">Your claim has been sent to the supplier. Tracking ID: #CLM-{Date.now()}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700">PO Number</label>
              <input
                type="text"
                name="poNumber"
                value={claimData.poNumber}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">GRN Number</label>
              <input
                type="text"
                name="grnNumber"
                value={claimData.grnNumber}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Supplier</label>
            <input
              type="text"
              name="supplier"
              value={claimData.supplier}
              onChange={handleInputChange}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Claim Type</label>
            <select
              name="claimType"
              value={claimData.claimType}
              onChange={handleInputChange}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
              required
            >
              <option value="">Select Claim Type</option>
              <option value="damage">Damage</option>
              <option value="short-quantity">Short Quantity</option>
              <option value="quality">Quality Issue</option>
              <option value="warranty">Warranty Claim</option>
              <option value="wrong-product">Wrong Product</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700">Quantity Affected</label>
              <input
                type="number"
                name="quantity"
                value={claimData.quantity}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Amount Involved ($)</label>
              <input
                type="number"
                name="amount"
                value={claimData.amount}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              name="description"
              value={claimData.description}
              onChange={handleInputChange}
              rows={3}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 p-2 border"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Upload Supporting Documents</label>
            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-md">
              <div className="space-y-1 text-center">
                <div className="flex text-sm text-gray-600">
                  <label className="relative cursor-pointer bg-white rounded-md font-medium text-blue-600 hover:text-blue-500">
                    <span>Upload files</span>
                    <input
                      type="file"
                      multiple
                      onChange={handleFileUpload}
                      className="sr-only"
                      accept="image/*,.pdf,.doc,.docx"
                    />
                  </label>
                </div>
                <p className="text-xs text-gray-500">PNG, JPG, PDF up to 10MB each</p>
              </div>
            </div>
          </div>

          {files.length > 0 && (
            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-medium text-gray-700 mb-2">Attached Files:</h3>
              <ul className="space-y-2">
                {files.map((file, index) => (
                  <li key={index} className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="text-red-600 hover:text-red-800 text-sm"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Submit Claim
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ClaimSubmission;