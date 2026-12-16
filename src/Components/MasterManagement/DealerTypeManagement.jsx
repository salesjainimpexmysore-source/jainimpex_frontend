// // DealerTypeManagement.js
// import React, { useEffect, useState, useRef } from 'react';

// const STORAGE_KEY = 'dealer_types_v1';

// function loadFromStorage() {
//   try {
//     const raw = localStorage.getItem(STORAGE_KEY);
//     return raw ? JSON.parse(raw) : [];
//   } catch {
//     return [];
//   }
// }

// function saveToStorage(items) {
//   try {
//     localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
//   } catch {
//     // ignore storage errors
//   }
// }

// const DealerTypeManagement = () => {
//   const [items, setItems] = useState(() => loadFromStorage());
//   const [name, setName] = useState('');
//   const [description, setDescription] = useState('');
//   const [editingId, setEditingId] = useState(null);
//   const [error, setError] = useState('');
//   const [success, setSuccess] = useState('');
//   const [filter, setFilter] = useState('');
//   const nameInputRef = useRef(null);

//   useEffect(() => {
//     saveToStorage(items);
//   }, [items]);

//   useEffect(() => {
//     // focus name input on mount
//     if (nameInputRef.current) nameInputRef.current.focus();
//   }, []);

//   const resetForm = () => {
//     setName('');
//     setDescription('');
//     setEditingId(null);
//     setError('');
//     setSuccess('');
//     if (nameInputRef.current) nameInputRef.current.focus();
//   };

//   const handleSubmit = (e) => {
//     e.preventDefault();
//     const trimmedName = name.trim();
//     if (!trimmedName) {
//       setError('Name is required.');
//       return;
//     }

//     // prevent duplicate names (case-insensitive), unless editing same item
//     const exists = items.some(
//       (it) =>
//         it.name.toLowerCase() === trimmedName.toLowerCase() &&
//         it.id !== editingId
//     );
//     if (exists) {
//       setError('A dealer type with this name already exists.');
//       return;
//     }

//     if (editingId) {
//       // update
//       setItems((prev) =>
//         prev.map((it) =>
//           it.id === editingId ? { ...it, name: trimmedName, description } : it
//         )
//       );
//       setSuccess('Dealer type updated successfully!');
//     } else {
//       // create
//       const newItem = {
//         id: Date.now().toString() + Math.random().toString(36).slice(2, 8),
//         name: trimmedName,
//         description,
//       };
//       setItems((prev) => [newItem, ...prev]);
//       setSuccess('Dealer type created successfully!');
//     }

//     resetForm();
    
//     // Clear success message after 3 seconds
//     setTimeout(() => {
//       setSuccess('');
//     }, 3000);
//   };

//   const startEdit = (id) => {
//     const it = items.find((i) => i.id === id);
//     if (!it) return;
//     setEditingId(id);
//     setName(it.name);
//     setDescription(it.description || '');
//     setError('');
//     setSuccess('');
//     if (nameInputRef.current) nameInputRef.current.focus();
//   };

//   const handleDelete = (id) => {
//     const it = items.find((i) => i.id === id);
//     if (!it) return;
//     if (!window.confirm(`Delete "${it.name}"? This cannot be undone.`)) return;
//     setItems((prev) => prev.filter((i) => i.id !== id));
//     setSuccess('Dealer type deleted successfully!');
//     // if currently editing the deleted item, reset form
//     if (editingId === id) resetForm();
    
//     // Clear success message after 3 seconds
//     setTimeout(() => {
//       setSuccess('');
//     }, 3000);
//   };

//   // Filter items based on search input
//   const filteredItems = items.filter(item => 
//     item.name.toLowerCase().includes(filter.toLowerCase()) ||
//     (item.description && item.description.toLowerCase().includes(filter.toLowerCase()))
//   );

//   return (
//     <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-md">
//       <h1 className="text-3xl font-bold text-gray-800 mb-6">Dealer Type Management</h1>
      
//       {/* Form Section */}
//       <div className="bg-gray-50 p-6 rounded-lg shadow-sm mb-8">
//         <h2 className="text-xl font-semibold text-gray-700 mb-4">
//           {editingId ? 'Edit Dealer Type' : 'Add New Dealer Type'}
//         </h2>
        
//         <form onSubmit={handleSubmit} className="space-y-4">
//           <div>
//             <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
//               Name <span className="text-red-500">*</span>
//             </label>
//             <input
//               id="name"
//               ref={nameInputRef}
//               value={name}
//               onChange={(e) => setName(e.target.value)}
//               className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
//               placeholder="Enter dealer type name"
//             />
//           </div>

//           <div>
//             <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
//               Description
//             </label>
//             <textarea
//               id="description"
//               value={description}
//               onChange={(e) => setDescription(e.target.value)}
//               className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition min-h-[100px]"
//               placeholder="Optional description"
//             />
//           </div>

//           {error && (
//             <div className="p-3 bg-red-50 text-red-700 rounded-md flex items-center">
//               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                 <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
//               </svg>
//               {error}
//             </div>
//           )}

//           {success && (
//             <div className="p-3 bg-green-50 text-green-700 rounded-md flex items-center">
//               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                 <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
//               </svg>
//               {success}
//             </div>
//           )}

//           <div className="flex space-x-3 pt-2">
//             <button
//               type="submit"
//               className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition flex items-center"
//             >
//               {editingId ? (
//                 <>
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                     <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
//                   </svg>
//                   Update
//                 </>
//               ) : (
//                 <>
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                     <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
//                   </svg>
//                   Create
//                 </>
//               )}
//             </button>
            
//             {editingId && (
//               <button
//                 type="button"
//                 onClick={resetForm}
//                 className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition flex items-center"
//               >
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                   <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
//                 </svg>
//                 Cancel
//               </button>
//             )}
//           </div>
//         </form>
//       </div>

//       {/* List Section */}
//       <div className="bg-gray-50 p-6 rounded-lg shadow-sm">
//         <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
//           <h2 className="text-xl font-semibold text-gray-700">
//             Dealer Types <span className="text-blue-600">({items.length})</span>
//           </h2>
          
//           <div className="mt-3 sm:mt-0 relative">
//             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
//                 <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
//               </svg>
//             </div>
//             <input
//               type="text"
//               value={filter}
//               onChange={(e) => setFilter(e.target.value)}
//               className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition w-full sm:w-64"
//               placeholder="Search dealer types..."
//             />
//           </div>
//         </div>

//         <p className="text-gray-600 mb-6 text-sm">
//           Use the search box to filter by name or description. Click Edit to modify details.
//         </p>

//         {filteredItems.length === 0 ? (
//           <div className="text-center py-8 bg-white rounded-lg border border-gray-200">
//             <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
//             </svg>
//             <p className="mt-3 text-gray-600">
//               {items.length === 0 
//                 ? "No dealer types yet. Start by adding one above." 
//                 : "No dealer types match your search."}
//             </p>
//           </div>
//         ) : (
//           <div className="overflow-hidden rounded-lg border border-gray-200">
//             <table className="min-w-full divide-y divide-gray-200">
//               <thead className="bg-gray-100">
//                 <tr>
//                   <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Name
//                   </th>
//                   <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
//                     Description
//                   </th>
//                   <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Actions
//                   </th>
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {filteredItems.map((it) => (
//                   <tr key={it.id} className="hover:bg-gray-50 transition">
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="font-medium text-gray-900">{it.name}</div>
//                     </td>
//                     <td className="px-6 py-4 text-gray-600 hidden md:table-cell">
//                       {it.description || <span className="text-gray-400 italic">No description</span>}
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
//                       <button
//                         onClick={() => startEdit(it.id)}
//                         className="text-blue-600 hover:text-blue-900 mr-4 transition"
//                         title="Edit"
//                       >
//                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
//                           <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
//                         </svg>
//                       </button>
//                       <button
//                         onClick={() => handleDelete(it.id)}
//                         className="text-red-600 hover:text-red-900 transition"
//                         title="Delete"
//                       >
//                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
//                           <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
//                         </svg>
//                       </button>
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default DealerTypeManagement;



// DealerTypeManagement.js
// import React, { useEffect, useState, useRef } from "react";
// import apiService from "../../services/api"; // Import your centralized API service

// const DealerTypeManagement = () => {
//   const [items, setItems] = useState([]);
//   const [name, setName] = useState("");
//   const [description, setDescription] = useState("");
//   const [editingId, setEditingId] = useState(null); 
//   const [error, setError] = useState("");
//   const [success, setSuccess] = useState("");
//   const [filter, setFilter] = useState("");
//   const [loading, setLoading] = useState(false);
//   const [operationInProgress, setOperationInProgress] = useState(false);

//   // Pagination state
//   const [currentPage, setCurrentPage] = useState(1);
//   const [itemsPerPage, setItemsPerPage] = useState(10);
//   const [totalItems, setTotalItems] = useState(0);
//   const [totalPages, setTotalPages] = useState(0);

//   const nameInputRef = useRef(null);

//   // Load dealer types when component mounts or when page/filter changes
//   useEffect(() => {
//     loadDealerTypes();
//   }, [currentPage, itemsPerPage, filter]);

//   const loadDealerTypes = async () => {
//     setLoading(true);
//     setError("");

//     try {
//       const params = {
//         page: currentPage,
//         limit: itemsPerPage,
//         ...(filter && { search: filter }),
//       };

//       const response = await apiService.axios.get("/dealers", { params });
//       setItems(response.dealerTypes);
//       setTotalItems(response.pagination.totalItems);
//       setTotalPages(response.pagination.totalPages);
//     } catch (error) {
//       console.error("Error loading dealer types:", error);
//       setError(
//         error.message || "Failed to load dealer types. Please try again."
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (nameInputRef.current) {
//       nameInputRef.current.focus();
//     }
//   }, []);

//   const resetForm = () => {
//     setName("");
//     setDescription("");
//     setEditingId(null);
//     setError("");
//     setSuccess("");
//     if (nameInputRef.current) {
//       nameInputRef.current.focus();
//     }
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();

//     if (operationInProgress) return;

//     const trimmedName = name.trim();
//     const trimmedDescription = description.trim();

//     if (!trimmedName) {
//       setError("Name is required.");
//       return;
//     }

//     setOperationInProgress(true);
//     setError("");

//     try {
//       if (editingId) {
//         // Update existing dealer type
//         const response = await apiService.axios.put(`/dealers/${editingId}`, {
//           name: trimmedName,
//           description: trimmedDescription,
//         });

//         // Update local state
//         setItems((prev) =>
//           prev.map((it) =>
//             it._id === editingId ? response.updatedDealerType : it
//           )
//         );
//         setSuccess("Dealer type updated successfully!");
//       } else {
//         // Create new dealer type
//         await apiService.axios.post("/dealers", {
//           name: trimmedName,
//           description: trimmedDescription,
//         });

//         // Reload data to get updated pagination
//         await loadDealerTypes();
//         setSuccess("Dealer type created successfully!");
//         // Reset to first page to show the newly created item
//         setCurrentPage(1);
//       }

//       resetForm();
//     } catch (error) {
//       setError(error.message || "Operation failed. Please try again.");
//     } finally {
//       setOperationInProgress(false);

//       // Clear success message after 3 seconds
//       setTimeout(() => {
//         setSuccess("");
//       }, 3000);
//     }
//   };

//   const startEdit = (id) => {
//     const it = items.find((i) => i._id === id);
//     if (!it) return;
//     setEditingId(id);
//     setName(it.name);
//     setDescription(it.description || "");
//     setError("");
//     setSuccess("");
//     if (nameInputRef.current) {
//       nameInputRef.current.focus();
//     }
//   };

//   const handleDelete = async (id) => {
//     if (operationInProgress) return;

//     const it = items.find((i) => i._id === id);
//     if (!it) return;

//     if (!window.confirm(`Delete "${it.name}"? This cannot be undone.`)) return;

//     setOperationInProgress(true);
//     setError("");

//     try {
//       await apiService.axios.delete(`/dealers/${id}`);

//       // Reload data to get updated pagination
//       await loadDealerTypes();
//       setSuccess("Dealer type deleted successfully!");

//       // If currently editing the deleted item, reset form
//       if (editingId === id) resetForm();

//       // Adjust current page if the last item on the page was deleted
//       if (items.length === 1 && currentPage > 1) {
//         setCurrentPage(currentPage - 1);
//       }
//     } catch (error) {
//       setError(
//         error.message || "Failed to delete dealer type. Please try again."
//       );
//     } finally {
//       setOperationInProgress(false);

//       setTimeout(() => {
//         setSuccess("");
//       }, 3000);
//     }
//   };

//   // Handle page change
//   const handlePageChange = (page) => {
//     if (page >= 1 && page <= totalPages) {
//       setCurrentPage(page);
//     }
//   };

//   // Handle items per page change
//   const handleItemsPerPageChange = (e) => {
//     const newItemsPerPage = parseInt(e.target.value, 10);
//     setItemsPerPage(newItemsPerPage);
//     setCurrentPage(1); // Reset to first page when changing items per page
//   };

//   // Handle filter change
//   const handleFilterChange = (e) => {
//     setFilter(e.target.value);
//     setCurrentPage(1); // Reset to first page when filtering
//   };

//   // Generate page numbers for pagination controls
//   const getPageNumbers = () => {
//     const pageNumbers = [];
//     const maxVisiblePages = 5;

//     let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
//     let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

//     // Adjust start page if we're near the end
//     if (endPage - startPage + 1 < maxVisiblePages) {
//       startPage = Math.max(1, endPage - maxVisiblePages + 1);
//     }

//     for (let i = startPage; i <= endPage; i++) {
//       pageNumbers.push(i);
//     }

//     return pageNumbers;
//   };

//   // Calculate display range
//   const startIndex = (currentPage - 1) * itemsPerPage + 1;
//   const endIndex = Math.min(currentPage * itemsPerPage, totalItems);

//   return (
//     <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg shadow-md">
//       <h1 className="text-3xl font-bold text-gray-800 mb-6">
//         Dealer Type Management
//       </h1>

//       {/* Loading State */}
//       {loading && (
//         <div className="mb-6 p-4 bg-blue-50 text-blue-700 rounded-md flex items-center justify-center">
//           <svg
//             className="animate-spin -ml-1 mr-3 h-5 w-5 text-blue-500"
//             xmlns="http://www.w3.org/2000/svg"
//             fill="none"
//             viewBox="0 0 24 24"
//           >
//             <circle
//               className="opacity-25"
//               cx="12"
//               cy="12"
//               r="10"
//               stroke="currentColor"
//               strokeWidth="4"
//             ></circle>
//             <path
//               className="opacity-75"
//               fill="currentColor"
//               d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
//             ></path>
//           </svg>
//           Loading dealer types...
//         </div>
//       )}

//       {/* Form Section */}
//       <div className="bg-gray-50 p-6 rounded-lg shadow-sm mb-8">
//         <h2 className="text-xl font-semibold text-gray-700 mb-4">
//           {editingId ? "Edit Dealer Type" : "Add New Dealer Type"}
//         </h2>

//         <form onSubmit={handleSubmit} className="space-y-4">
//           <div>
//             <label
//               htmlFor="name"
//               className="block text-sm font-medium text-gray-700 mb-1"
//             >
//               Name <span className="text-red-500">*</span>
//             </label>
//             <input
//               id="name"
//               ref={nameInputRef}
//               value={name}
//               onChange={(e) => setName(e.target.value)}
//               disabled={operationInProgress}
//               className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition disabled:opacity-50 disabled:cursor-not-allowed"
//               placeholder="Enter dealer type name"
//             />
//           </div>

//           <div>
//             <label
//               htmlFor="description"
//               className="block text-sm font-medium text-gray-700 mb-1"
//             >
//               Description
//             </label>
//             <textarea
//               id="description"
//               value={description}
//               onChange={(e) => setDescription(e.target.value)}
//               disabled={operationInProgress}
//               className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition min-h-[100px] disabled:opacity-50 disabled:cursor-not-allowed"
//               placeholder="Optional description"
//             />
//           </div>

//           {error && (
//             <div className="p-3 bg-red-50 text-red-700 rounded-md flex items-center">
//               <svg
//                 xmlns="http://www.w3.org/2000/svg"
//                 className="h-5 w-5 mr-2"
//                 viewBox="0 0 20 20"
//                 fill="currentColor"
//               >
//                 <path
//                   fillRule="evenodd"
//                   d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
//                   clipRule="evenodd"
//                 />
//               </svg>
//               {error}
//             </div>
//           )}

//           {success && (
//             <div className="p-3 bg-green-50 text-green-700 rounded-md flex items-center">
//               <svg
//                 xmlns="http://www.w3.org/2000/svg"
//                 className="h-5 w-5 mr-2"
//                 viewBox="0 0 20 20"
//                 fill="currentColor"
//               >
//                 <path
//                   fillRule="evenodd"
//                   d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
//                   clipRule="evenodd"
//                 />
//               </svg>
//               {success}
//             </div>
//           )}

//           <div className="flex space-x-3 pt-2">
//             <button
//               type="submit"
//               disabled={operationInProgress}
//               className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               {operationInProgress ? (
//                 <>
//                   <svg
//                     className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
//                     xmlns="http://www.w3.org/2000/svg"
//                     fill="none"
//                     viewBox="0 0 24 24"
//                   >
//                     <circle
//                       className="opacity-25"
//                       cx="12"
//                       cy="12"
//                       r="10"
//                       stroke="currentColor"
//                       strokeWidth="4"
//                     ></circle>
//                     <path
//                       className="opacity-75"
//                       fill="currentColor"
//                       d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
//                     ></path>
//                   </svg>
//                   {editingId ? "Updating..." : "Creating..."}
//                 </>
//               ) : editingId ? (
//                 <>
//                   <svg
//                     xmlns="http://www.w3.org/2000/svg"
//                     className="h-5 w-5 mr-1"
//                     viewBox="0 0 20 20"
//                     fill="currentColor"
//                   >
//                     <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
//                   </svg>
//                   Update
//                 </>
//               ) : (
//                 <>
//                   <svg
//                     xmlns="http://www.w3.org/2000/svg"
//                     className="h-5 w-5 mr-1"
//                     viewBox="0 0 20 20"
//                     fill="currentColor"
//                   >
//                     <path
//                       fillRule="evenodd"
//                       d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
//                       clipRule="evenodd"
//                     />
//                   </svg>
//                   Create
//                 </>
//               )}
//             </button>

//             {editingId && (
//               <button
//                 type="button"
//                 onClick={resetForm}
//                 disabled={operationInProgress}
//                 className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
//               >
//                 <svg
//                   xmlns="http://www.w3.org/2000/svg"
//                   className="h-5 w-5 mr-1"
//                   viewBox="0 0 20 20"
//                   fill="currentColor"
//                 >
//                   <path
//                     fillRule="evenodd"
//                     d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
//                     clipRule="evenodd"
//                   />
//                 </svg>
//                 Cancel
//               </button>
//             )}
//           </div>
//         </form>
//       </div>

//       {/* List Section */}
//       <div className="bg-gray-50 p-6 rounded-lg shadow-sm">
//         <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
//           <h2 className="text-xl font-semibold text-gray-700">
//             Dealer Types <span className="text-blue-600">({totalItems})</span>
//           </h2>

//           <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 mt-3 sm:mt-0">
//             <button
//               onClick={loadDealerTypes}
//               disabled={loading || operationInProgress}
//               className="px-3 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition flex items-center text-sm disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               <svg
//                 xmlns="http://www.w3.org/2000/svg"
//                 className="h-4 w-4 mr-1"
//                 viewBox="0 0 20 20"
//                 fill="currentColor"
//               >
//                 <path
//                   fillRule="evenodd"
//                   d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"
//                   clipRule="evenodd"
//                 />
//               </svg>
//               Refresh
//             </button>

//             <div className="flex items-center space-x-2">
//               <label
//                 htmlFor="itemsPerPage"
//                 className="text-sm text-gray-700 whitespace-nowrap"
//               >
//                 Show:
//               </label>
//               <select
//                 id="itemsPerPage"
//                 value={itemsPerPage}
//                 onChange={handleItemsPerPageChange}
//                 className="px-2 py-1 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition text-sm"
//               >
                
//                 <option value="10">10</option>
//                 <option value="20">20</option>
//                 <option value="50">50</option>
//               </select>
//             </div>

//             <div className="relative">
//               <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                 <svg
//                   xmlns="http://www.w3.org/2000/svg"
//                   className="h-5 w-5 text-gray-400"
//                   viewBox="0 0 20 20"
//                   fill="currentColor"
//                 >
//                   <path
//                     fillRule="evenodd"
//                     d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
//                     clipRule="evenodd"
//                   />
//                 </svg>
//               </div>
//               <input
//                 type="text"
//                 value={filter}
//                 onChange={handleFilterChange}
//                 className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition w-full sm:w-64"
//                 placeholder="Search dealer types..."
//               />
//             </div>
//           </div>
//         </div>

//         <p className="text-gray-600 mb-6 text-sm">
//           Showing {startIndex}-{endIndex} of {totalItems} dealer types
//           {filter && <span> (filtered)</span>}.
//         </p>

//         {items.length === 0 ? (
//           <div className="text-center py-8 bg-white rounded-lg border border-gray-200">
//             <svg
//               xmlns="http://www.w3.org/2000/svg"
//               className="h-12 w-12 mx-auto text-gray-400"
//               fill="none"
//               viewBox="0 0 24 24"
//               stroke="currentColor"
//             >
//               <path
//                 strokeLinecap="round"
//                 strokeLinejoin="round"
//                 strokeWidth={2}
//                 d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
//               />
//             </svg>
//             <p className="mt-3 text-gray-600">
//               {!filter && totalItems === 0 && !loading
//                 ? "No dealer types yet. Start by adding one above."
//                 : "No dealer types match your search."}
//             </p>
//           </div>
//         ) : (
//           <>
//             <div className="overflow-hidden rounded-lg border border-gray-200 mb-4">
//               <table className="min-w-full divide-y divide-gray-200">
//                 <thead className="bg-gray-100">
//                   <tr>
//                     <th
//                       scope="col"
//                       className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
//                     >
//                       Name
//                     </th>
//                     <th
//                       scope="col"
//                       className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell"
//                     >
//                       Description
//                     </th>
//                     <th
//                       scope="col"
//                       className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider"
//                     >
//                       Actions
//                     </th>
//                   </tr>
//                 </thead>
//                 <tbody className="bg-white divide-y divide-gray-200">
//                   {items.map((it) => (
//                     <tr key={it._id} className="hover:bg-gray-50 transition">
//                       <td className="px-6 py-4 whitespace-nowrap">
//                         <div className="font-medium text-gray-900">
//                           {it.name}
//                         </div>
//                       </td>
//                       <td className="px-6 py-4 text-gray-600 hidden md:table-cell">
//                         {it.description || (
//                           <span className="text-gray-400 italic">
//                             No description
//                           </span>
//                         )}
//                       </td>
//                       <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
//                         <button
//                           onClick={() => startEdit(it._id)}
//                           disabled={operationInProgress}
//                           className="text-blue-600 hover:text-blue-900 mr-4 transition disabled:opacity-50 disabled:cursor-not-allowed"
//                           title="Edit"
//                         >
//                           <svg
//                             xmlns="http://www.w3.org/2000/svg"
//                             className="h-5 w-5"
//                             viewBox="0 0 20 20"
//                             fill="currentColor"
//                           >
//                             <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
//                           </svg>
//                         </button>
//                         <button
//                           onClick={() => handleDelete(it._id)}
//                           disabled={operationInProgress}
//                           className="text-red-600 hover:text-red-900 transition disabled:opacity-50 disabled:cursor-not-allowed"
//                           title="Delete"
//                         >
//                           <svg
//                             xmlns="http://www.w3.org/2000/svg"
//                             className="h-5 w-5"
//                             viewBox="0 0 20 20"
//                             fill="currentColor"
//                           >
//                             <path
//                               fillRule="evenodd"
//                               d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
//                               clipRule="evenodd"
//                             />
//                           </svg>
//                         </button>
//                       </td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>

//             {/* Pagination Controls */}
//             {totalPages > 1 && (
//               <div className="flex flex-col sm:flex-row items-center justify-between space-y-4 sm:space-y-0">
//                 <div className="text-sm text-gray-700">
//                   Page {currentPage} of {totalPages}
//                 </div>

//                 <div className="flex items-center space-x-1">
//                   {/* First Page Button */}
//                   <button
//                     onClick={() => handlePageChange(1)}
//                     disabled={currentPage === 1}
//                     className="px-3 py-1 rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
//                     title="First Page"
//                   >
//                     <svg
//                       xmlns="http://www.w3.org/2000/svg"
//                       className="h-4 w-4"
//                       viewBox="0 0 20 20"
//                       fill="currentColor"
//                     >
//                       <path
//                         fillRule="evenodd"
//                         d="M15.707 15.707a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 010 1.414zm-6 0a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 011.414 1.414L5.414 10l4.293 4.293a1 1 0 010 1.414z"
//                         clipRule="evenodd"
//                       />
//                     </svg>
//                   </button>

//                   {/* Previous Page Button */}
//                   <button
//                     onClick={() => handlePageChange(currentPage - 1)}
//                     disabled={currentPage === 1}
//                     className="px-3 py-1 rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
//                     title="Previous Page"
//                   >
//                     <svg
//                       xmlns="http://www.w3.org/2000/svg"
//                       className="h-4 w-4"
//                       viewBox="0 0 20 20"
//                       fill="currentColor"
//                     >
//                       <path
//                         fillRule="evenodd"
//                         d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
//                         clipRule="evenodd"
//                       />
//                     </svg>
//                   </button>

//                   {/* Page Numbers */}
//                   {getPageNumbers().map((page) => (
//                     <button
//                       key={page}
//                       onClick={() => handlePageChange(page)}
//                       className={`px-3 py-1 rounded-md border transition ${
//                         currentPage === page
//                           ? "bg-blue-600 text-white border-blue-600"
//                           : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
//                       }`}
//                     >
//                       {page}
//                     </button>
//                   ))}

//                   {/* Next Page Button */}
//                   <button
//                     onClick={() => handlePageChange(currentPage + 1)}
//                     disabled={currentPage === totalPages}
//                     className="px-3 py-1 rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
//                     title="Next Page"
//                   >
//                     <svg
//                       xmlns="http://www.w3.org/2000/svg"
//                       className="h-4 w-4"
//                       viewBox="0 0 20 20"
//                       fill="currentColor"
//                     >
//                       <path
//                         fillRule="evenodd"
//                         d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
//                         clipRule="evenodd"
//                       />
//                     </svg>
//                   </button>

//                   {/* Last Page Button */}
//                   <button
//                     onClick={() => handlePageChange(totalPages)}
//                     disabled={currentPage === totalPages}
//                     className="px-3 py-1 rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
//                     title="Last Page"
//                   >
//                     <svg
//                       xmlns="http://www.w3.org/2000/svg"
//                       className="h-4 w-4"
//                       viewBox="0 0 20 20"
//                       fill="currentColor"
//                     >
//                       <path
//                         fillRule="evenodd"
//                         d="M10.293 15.707a1 1 0 010-1.414L14.586 10l-4.293-4.293a1 1 0 111.414-1.414l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414 0z"
//                         clipRule="evenodd"
//                       />
//                       <path
//                         fillRule="evenodd"
//                         d="M4.293 15.707a1 1 0 010-1.414L8.586 10 4.293 5.707a1 1 0 011.414-1.414l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414 0z"
//                         clipRule="evenodd"
//                       />
//                     </svg>
//                   </button>
//                 </div>
//               </div>
//             )}
//           </>
//         )}
//       </div>
//     </div>
//   );
// };

// export default DealerTypeManagement;



import React, { useEffect, useState, useRef } from "react";
import apiService from "../../services/api";
import RefreshButton from "../RefreshButton";

const DealerTypeManagement = () => {
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [operationInProgress, setOperationInProgress] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const nameInputRef = useRef(null);

  useEffect(() => {
    loadDealerTypes();
  }, [currentPage, itemsPerPage, filter]);

  const loadDealerTypes = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        ...(filter && { search: filter })
      };
      
      const response = await apiService.getDealerTypes(params);
      setItems(response.dealerTypes || []);
      setTotalItems(response.pagination?.totalItems || 0);
      setTotalPages(response.pagination?.totalPages || 1);
    } catch (err) {
      console.error(err);
      setError("Failed to load dealer types.");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setName("");
    setDescription("");
    setEditingId(null);
    setError("");
    setSuccess("");
    if (nameInputRef.current) nameInputRef.current.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (operationInProgress) return;

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName) {
      setError("Name is required.");
      return;
    }

    setOperationInProgress(true);
    setError("");

    try {
      if (editingId) {
        const response = await apiService.updateDealerType(editingId, {
          name: trimmedName,
          description: trimmedDescription,
        });
        setItems((prev) =>
          prev.map((it) => (it._id === editingId ? response.updatedDealerType : it))
        );
        setSuccess("Dealer type updated successfully!");
      } else {
        await apiService.createDealerType({
          name: trimmedName,
          description: trimmedDescription,
        });
        setSuccess("Dealer type created successfully!");
        setCurrentPage(1);
        await loadDealerTypes();
      }
      resetForm();
    } catch (err) {
      console.error(err);
      setError(err.message || "Operation failed.");
    } finally {
      setOperationInProgress(false);
      setTimeout(() => setSuccess(""), 3000);
    }
  };

  const startEdit = (id) => {
    const it = items.find((i) => i._id === id);
    if (!it) return;
    setEditingId(id);
    setName(it.name);
    setDescription(it.description || "");
    setError("");
    setSuccess("");
    if (nameInputRef.current) nameInputRef.current.focus();
  };

  const handleDelete = async (id) => {
    if (operationInProgress) return;
    const it = items.find((i) => i._id === id);
    if (!it) return;
    if (!window.confirm(`Delete "${it.name}"? This cannot be undone.`)) return;

    setOperationInProgress(true);
    setError("");
    try {
      await apiService.deleteDealerType(id);
      setSuccess("Dealer type deleted successfully!");
      if (editingId === id) resetForm();
      await loadDealerTypes();
      if (items.length === 1 && currentPage > 1) setCurrentPage(currentPage - 1);
    } catch (err) {
      console.error(err);
      setError("Failed to delete dealer type.");
    } finally {
      setOperationInProgress(false);
      setTimeout(() => setSuccess(""), 3000);
    }
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };

  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(parseInt(e.target.value, 10));
    setCurrentPage(1);
  };

  const handleFilterChange = (e) => {
    setFilter(e.target.value);
    setCurrentPage(1);
  };

  const getPageNumbers = () => {
    const pageNumbers = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return pageNumbers;
  };

  const startIndex = (currentPage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Dealer Type Management</h1>
        <RefreshButton onClick={loadDealerTypes} refreshing={loading} />
      </div>

      {/* Form */}
      <div className="bg-gray-50 p-6 rounded-lg shadow-sm mb-8 border border-gray-200">
        <h2 className="text-xl font-semibold mb-4 text-gray-700">
          {editingId ? "Edit Dealer Type" : "Add New Dealer Type"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={nameInputRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={operationInProgress}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="Enter dealer type name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={operationInProgress}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[100px] resize-vertical disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="Optional description"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg border border-red-200 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 bg-green-50 text-green-700 rounded-lg border border-green-200 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              {success}
            </div>
          )}

          <div className="flex space-x-3 pt-2">
            <button
              type="submit"
              disabled={operationInProgress}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition flex items-center disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {operationInProgress ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {editingId ? "Updating..." : "Creating..."}
                </>
              ) : editingId ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                  </svg>
                  Update Type
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                  </svg>
                  Create Type
                </>
              )}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={operationInProgress}
                className="px-6 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition flex items-center disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* List */}
      <div className="bg-gray-50 p-6 rounded-lg shadow-sm border border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-700">
            Dealer Types <span className="text-blue-600">({totalItems})</span>
          </h2>

          <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 mt-3 sm:mt-0">
            <button
              onClick={loadDealerTypes}
              disabled={loading || operationInProgress}
              className="px-4 py-2 bg-white text-gray-700 rounded-lg border border-gray-300 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition flex items-center text-sm disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
              </svg>
              Refresh
            </button>

            <div className="flex items-center space-x-2 bg-white px-3 py-2 rounded-lg border border-gray-300 shadow-sm">
              <label htmlFor="itemsPerPage" className="text-sm text-gray-700 whitespace-nowrap">
                Show:
              </label>
              <select
                id="itemsPerPage"
                value={itemsPerPage}
                onChange={handleItemsPerPageChange}
                className="px-2 py-1 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition text-sm bg-white"
              >
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
              </select>
            </div>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                </svg>
              </div>
              <input
                type="text"
                value={filter}
                onChange={handleFilterChange}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition w-full sm:w-64 bg-white shadow-sm"
                placeholder="Search dealer types..."
              />
            </div>
          </div>
        </div>

        <p className="text-gray-600 mb-4 text-sm">
          Showing {startIndex}-{endIndex} of {totalItems} dealer types{filter && " (filtered)"}.
        </p>

        {loading && (
          <div className="mb-6 p-4 bg-blue-50 text-blue-700 rounded-lg border border-blue-200 flex items-center justify-center">
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Loading dealer types...
          </div>
        )}

        {!loading && items.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border-2 border-dashed border-gray-300">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No dealer types found</h3>
            <p className="text-gray-500 max-w-sm mx-auto">
              {!filter && totalItems === 0 && !loading
                ? "Get started by creating your first dealer type above."
                : "Try adjusting your search or filter to find what you're looking for."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-lg border border-gray-200 mb-6 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-b">
                      Name
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-b hidden md:table-cell">
                      Description
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider border-b">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {items.map((it) => (
                    <tr key={it._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-600" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{it.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600 hidden md:table-cell">
                        <div className="text-sm max-w-xs truncate">
                          {it.description || <span className="text-gray-400 italic">No description provided</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          <button
                            onClick={() => startEdit(it._id)}
                            disabled={operationInProgress}
                            className="inline-flex items-center px-3 py-1.5 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                            title="Edit"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                            </svg>
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(it._id)}
                            disabled={operationInProgress}
                            className="inline-flex items-center px-3 py-1.5 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 transition disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                            title="Delete"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between space-y-4 sm:space-y-0 bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                <div className="text-sm text-gray-700">
                  Page {currentPage} of {totalPages} • {totalItems} total items
                </div>
                
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                    title="First Page"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M15.707 15.707a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 010 1.414zm-6 0a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 011.414 1.414L5.414 10l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                    </svg>
                  </button>

                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                    title="Previous Page"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>

                  {getPageNumbers().map(page => (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-2 rounded-lg border transition shadow-sm ${
                        currentPage === page
                          ? 'bg-blue-600 text-white border-blue-600 shadow-blue-200'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                    title="Next Page"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>

                  <button
                    onClick={() => handlePageChange(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                    title="Last Page"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10.293 15.707a1 1 0 010-1.414L14.586 10l-4.293-4.293a1 1 0 111.414-1.414l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414 0z" clipRule="evenodd" />
                      <path fillRule="evenodd" d="M4.293 15.707a1 1 0 010-1.414L8.586 10 4.293 5.707a1 1 0 011.414-1.414l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DealerTypeManagement;