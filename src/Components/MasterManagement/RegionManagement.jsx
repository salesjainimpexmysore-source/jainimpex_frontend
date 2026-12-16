// import { useState } from "react";

// export default function RegionManagement() {
//   const [regions, setRegions] = useState([
//     { id: 1, name: "Online" },
//     { id: 2, name: "North Zone" },
//   ]);
//   const [newRegion, setNewRegion] = useState("");
//   const [editId, setEditId] = useState(null);
//   const [editName, setEditName] = useState("");

//   // Create Region
//   const addRegion = () => {
//     if (!newRegion.trim()) return;
//     setRegions([...regions, { id: Date.now(), name: newRegion }]);
//     setNewRegion("");
//   };

//   // Update Region
//   const updateRegion = (id) => {
//     setRegions(
//       regions.map((r) => (r.id === id ? { ...r, name: editName } : r))
//     );
//     setEditId(null);
//     setEditName("");
//   };

//   // Delete Region
//   const deleteRegion = (id) => {
//     setRegions(regions.filter((r) => r.id !== id));
//   };

//   const handleKeyPress = (e, action, id = null) => {
//     if (e.key === "Enter") {
//       if (action === "add") {
//         addRegion();
//       } else if (action === "update" && id) {
//         updateRegion(id);
//       }
//     }
//   };

//   return (
//     <div className="min-h-screen bg-slate-50 p-2 sm:p-3">
//       <div className="w-full mx-auto">
//         {/* Header */}
//         <div className="text-center mb-4">
//           <h1 className="text-xl sm:text-2xl font-bold text-blue-600 mb-1">
//             Region Management
//           </h1>
//           <p className="text-gray-600 text-xs sm:text-sm">
//             Manage your regions efficiently
//           </p>
//           <div className="w-12 h-1 bg-blue-600 mx-auto mt-2 rounded-md"></div>
//         </div>

//         {/* Content Card */}
//         <div className="bg-white/90 backdrop-blur-sm rounded-md shadow border border-gray-200 overflow-hidden">
//           {/* Add Region */}
//           <div className="bg-gradient-to-r from-blue-400 to-blue-300 p-3">
//             <h3 className="text-white text-sm font-semibold mb-2 flex items-center">
//               <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
//               </svg>
//               Add New Region
//             </h3>
//             <div className="flex flex-col sm:flex-row gap-2">
//               <input
//                 type="text"
//                 placeholder="Enter region name..."
//                 value={newRegion}
//                 onChange={(e) => setNewRegion(e.target.value)}
//                 onKeyPress={(e) => handleKeyPress(e, "add")}
//                 className="flex-grow bg-white border rounded-md px-2 py-2 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-200"
//               />
//               <button
//                 onClick={addRegion}
//                 disabled={!newRegion.trim()}
//                 className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-semibold px-3 py-2 text-sm rounded-md transition"
//               >
//                 Add
//               </button>
//             </div>
//           </div>

//           {/* Region List */}
//           <div className="p-3">
//             <h3 className="text-base font-bold text-gray-800 flex items-center mb-2">
//               <svg className="w-4 h-4 mr-1 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
//               </svg>
//               Regions ({regions.length})
//             </h3>

//             {regions.length === 0 ? (
//               <div className="text-center py-6">
//                 <p className="text-sm text-gray-500">No regions found. Add your first region.</p>
//               </div>
//             ) : (
//               <div className="grid gap-2">
//                 {regions.map((region) => (
//                   <div
//                     key={region.id}
//                     className="bg-gray-50 border rounded-md p-2 flex items-center justify-between hover:shadow-sm transition"
//                   >
//                     {/* Display / Edit */}
//                     {editId === region.id ? (
//                       <input
//                         type="text"
//                         value={editName}
//                         onChange={(e) => setEditName(e.target.value)}
//                         onKeyPress={(e) => handleKeyPress(e, "update", region.id)}
//                         className="flex-grow border-blue-600 border rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
//                         autoFocus
//                       />
//                     ) : (
//                       <div className="flex items-center">
//                         <div className="w-2 h-2 rounded-full bg-blue-600 mr-2"></div>
//                         <span className="text-sm font-medium text-gray-800">{region.name}</span>
//                         <span className="ml-2 text-xs text-gray-400">#{region.id}</span>
//                       </div>
//                     )}

//                     {/* Buttons */}
//                     <div className="flex gap-1 ml-2">
//                       {editId === region.id ? (
//                         <>
//                           <button
//                             onClick={() => updateRegion(region.id)}
//                             className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs"
//                           >
//                             Save
//                           </button>
//                           <button
//                             onClick={() => {
//                               setEditId(null);
//                               setEditName("");
//                             }}
//                             className="bg-gray-500 hover:bg-gray-600 text-white px-2 py-1 rounded text-xs"
//                           >
//                             Cancel
//                           </button>
//                         </>
//                       ) : (
//                         <>
//                           <button
//                             onClick={() => {
//                               setEditId(region.id);
//                               setEditName(region.name);
//                             }}
//                             className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs"
//                           >
//                             Edit
//                           </button>
//                           <button
//                             onClick={() => deleteRegion(region.id)}
//                             className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"
//                           >
//                             Delete
//                           </button>
//                         </>
//                       )}
//                     </div>
//                   </div>
//                 ))}
//               </div>
//             )}
//           </div>
//         </div>

//         {/* Footer */}
//         <div className="text-center mt-3">
//           <p className="text-xs text-gray-500">
//             Total Regions: <span className="font-semibold text-blue-600">{regions.length}</span>
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }

import { useState, useEffect } from 'react';
import apiService from '../../services/api';
import RefreshButton from '../RefreshButton';

export default function RegionManagement() {
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: '',
    status: 'active'
  });

  // Pagination states
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
    hasNextPage: false,
    hasPrevPage: false
  });

  // Filter states
  const [filters, setFilters] = useState({
    search: '',
    status: ''
  });

  // Fetch regions on component mount and when filters/pagination change
  useEffect(() => {
    fetchRegions();
  }, [pagination.currentPage, filters]);

  const fetchRegions = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.currentPage,
        limit: pagination.itemsPerPage,
        ...filters
      };

      const response = await apiService.getRegions(params);
      setRegions(response.regions || []);
      setPagination(response.pagination || pagination);
      setError('');
    } catch (error) {
      setError('Failed to fetch regions: ' + error.message);
      console.error('Error fetching regions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({
      ...prev,
      [name]: value
    }));
    // Reset to first page when filters change
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, currentPage: newPage }));
  };

  const handleAddNew = () => {
    setIsEditing(false);
    setSelectedRegion(null);
    setFormData({
      name: '',
      description: '',
      code: '',
      status: 'active'
    });
    setShowModal(true);
    setError('');
    setSuccess('');
  };

  const handleEdit = (region) => {
    setIsEditing(true);
    setSelectedRegion(region);
    setFormData({
      name: region.name,
      description: region.description || '',
      code: region.code || '',
      status: region.status
    });
    setShowModal(true);
    setError('');
    setSuccess('');
  };

  const handleView = (region) => {
    setIsEditing(false);
    setSelectedRegion(region);
    setFormData({
      name: region.name,
      description: region.description || '',
      code: region.code || '',
      status: region.status
    });
    setShowModal(true);
    setError('');
    setSuccess('');
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this region?')) {
      try {
        await apiService.deleteRegion(id);
        setSuccess('Region deleted successfully');
        fetchRegions(); // Refresh the list
        setTimeout(() => setSuccess(''), 3000);
      } catch (error) {
        setError('Failed to delete region: ' + error.message);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);

      if (isEditing) {
        await apiService.updateRegion(selectedRegion._id, formData);
        setSuccess('Region updated successfully');
      } else {
        await apiService.createRegion(formData);
        setSuccess('Region created successfully');
      }

      setShowModal(false);
      fetchRegions(); // Refresh the list
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      setError(`Failed to ${isEditing ? 'update' : 'create'} region: ` + error.message);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setShowModal(false);
    setSelectedRegion(null);
    setError('');
  };

  const handleKeyPress = (e, action, id = null) => {
    if (e.key === 'Enter') {
      if (action === 'add') {
        handleSubmit(e);
      } else if (action === 'update' && id) {
        handleSubmit(e);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="text-center flex-1">
            <h1 className="text-3xl font-bold text-blue-800 mb-2">
              Region Management
            </h1>
            <p className="text-blue-600 text-lg">
              Manage your regions efficiently
            </p>
            <div className="w-16 h-1 bg-blue-600 mx-auto mt-3 rounded-md"></div>
          </div>
          <RefreshButton onClick={fetchRegions} refreshing={loading} />
        </div>

        {/* Success Message */}
        {success && (
          <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
            {success}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {/* Stats Card */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-md p-4 border border-blue-100">
            <div className="flex items-center">
              <div className="p-2 rounded-full bg-blue-100 mr-3">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">Total Regions</p>
                <p className="text-2xl font-bold text-blue-600">{pagination.totalItems}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Card */}
        <div className="bg-white rounded-xl shadow-lg border border-blue-100 overflow-hidden">
          {/* Header with Filters and Add Button */}
          <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-6">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center space-y-4 lg:space-y-0">
              <h3 className="text-white text-xl font-semibold flex items-center">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                </svg>
                Region Management
              </h3>
              
              <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                {/* Search Filter */}
                <div className="relative">
                  <input
                    type="text"
                    name="search"
                    placeholder="Search regions..."
                    value={filters.search}
                    onChange={handleFilterChange}
                    className="pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300 w-full sm:w-64"
                  />
                  <svg className="w-4 h-4 absolute left-3 top-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                {/* Status Filter */}
                <select
                  name="status"
                  value={filters.status}
                  onChange={handleFilterChange}
                  className="px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300"
                >
                  <option value="">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>

                {/* Add Region Button */}
                <button
                  onClick={handleAddNew}
                  className="bg-white text-blue-600 hover:bg-blue-50 font-semibold px-4 py-2 rounded-lg transition flex items-center justify-center"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Add Region
                </button>
              </div>
            </div>
          </div>

          {/* Region List */}
          <div className="p-6">
            {loading ? (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
                <p className="mt-2 text-gray-600">Loading regions...</p>
              </div>
            ) : regions.length === 0 ? (
              <div className="text-center py-8">
                <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                </svg>
                <p className="text-gray-500 text-lg">No regions found.</p>
                <p className="text-gray-400 mt-1">Add your first region to get started.</p>
                <button
                  onClick={handleAddNew}
                  className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded-lg transition"
                >
                  Add First Region
                </button>
              </div>
            ) : (
              <>
                {/* Regions Table */}
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Region
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Code
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Created
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {regions.map((region) => (
                        <tr key={region._id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="w-3 h-3 rounded-full bg-blue-500 mr-3"></div>
                              <div>
                                <div className="text-sm font-medium text-gray-900">{region.name}</div>
                                {region.description && (
                                  <div className="text-sm text-gray-500 truncate max-w-xs">
                                    {region.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              {region.code}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              region.status === 'active' 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {region.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(region.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handleView(region)}
                                className="text-blue-600 hover:text-blue-900 p-1 rounded-full hover:bg-blue-100 transition-colors"
                                title="View"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleEdit(region)}
                                className="text-green-600 hover:text-green-900 p-1 rounded-full hover:bg-green-100 transition-colors"
                                title="Edit"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(region._id)}
                                className="text-red-600 hover:text-red-900 p-1 rounded-full hover:bg-red-100 transition-colors"
                                title="Delete"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between mt-6 px-2">
                  <div className="text-sm text-gray-700">
                    Showing <span className="font-semibold">{(pagination.currentPage - 1) * pagination.itemsPerPage + 1}</span> to{' '}
                    <span className="font-semibold">
                      {Math.min(pagination.currentPage * pagination.itemsPerPage, pagination.totalItems)}
                    </span>{' '}
                    of <span className="font-semibold">{pagination.totalItems}</span> regions
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handlePageChange(pagination.currentPage - 1)}
                      disabled={!pagination.hasPrevPage}
                      className={`px-3 py-1 rounded-lg border ${
                        pagination.hasPrevPage
                          ? 'bg-white text-gray-700 hover:bg-gray-50 border-gray-300'
                          : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                      }`}
                    >
                      Previous
                    </button>
                    
                    <div className="flex items-center space-x-1">
                      {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                        .filter(page => 
                          page === 1 || 
                          page === pagination.totalPages || 
                          Math.abs(page - pagination.currentPage) <= 1
                        )
                        .map((page, index, array) => {
                          // Add ellipsis for gaps in pagination
                          const showEllipsis = index > 0 && page - array[index - 1] > 1;
                          return (
                            <div key={page} className="flex items-center">
                              {showEllipsis && (
                                <span className="px-2 text-gray-500">...</span>
                              )}
                              <button
                                onClick={() => handlePageChange(page)}
                                className={`w-8 h-8 rounded-lg ${
                                  page === pagination.currentPage
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                                }`}
                              >
                                {page}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                    
                    <button
                      onClick={() => handlePageChange(pagination.currentPage + 1)}
                      disabled={!pagination.hasNextPage}
                      className={`px-3 py-1 rounded-lg border ${
                        pagination.hasNextPage
                          ? 'bg-white text-gray-700 hover:bg-gray-50 border-gray-300'
                          : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                      }`}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit/View Region Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-white text-xl font-semibold">
                  {isEditing ? 'Edit Region' : selectedRegion ? 'View Region' : 'Add New Region'}
                </h3>
                <button
                  onClick={resetForm}
                  className="text-white hover:text-blue-200 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Region Name *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  onKeyPress={(e) => handleKeyPress(e, isEditing ? 'update' : 'add', selectedRegion?._id)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter region name"
                  required
                  disabled={!!selectedRegion && !isEditing}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows="3"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter region description"
                  disabled={!!selectedRegion && !isEditing}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Region Code
                  </label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Auto-generated"
                    disabled={!!selectedRegion && !isEditing}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={!!selectedRegion && !isEditing}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Created Info for View Mode */}
              {selectedRegion && !isEditing && (
                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Region Information</h4>
                  <div className="space-y-1 text-sm text-gray-600">
                    <p><span className="font-medium">Created:</span> {new Date(selectedRegion.createdAt).toLocaleDateString()}</p>
                    {selectedRegion.createdBy && (
                      <p><span className="font-medium">Created By:</span> {selectedRegion.createdBy.name}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Form Actions */}
              {(!selectedRegion || isEditing) && (
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Saving...' : (isEditing ? 'Update Region' : 'Add Region')}
                  </button>
                </div>
              )}

              {/* View Mode Actions */}
              {selectedRegion && !isEditing && (
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(selectedRegion)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Edit Region
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
