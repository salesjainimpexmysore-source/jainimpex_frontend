import React, { useState, useEffect } from 'react';
import { MapPin, Calendar, User, Clock, Image as ImageIcon, RefreshCw, Search, Filter } from 'lucide-react';
import apiService from '../services/api';

const AttendanceViewer = () => {
  const [attendanceData, setAttendanceData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [filterType, setFilterType] = useState('all'); // all, check-in, check-out
  const [selectedRecord, setSelectedRecord] = useState(null); // For detail modal
  const [employeeHistory, setEmployeeHistory] = useState([]); // Employee's attendance history
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0
  });
  const [historyPagination, setHistoryPagination] = useState({
    page: 1,
    limit: 5
  });

  useEffect(() => {
    fetchAttendanceData();
  }, [selectedDate]);

  const fetchAttendanceData = async () => {
    setLoading(true);
    try {
      // Make direct axios call to avoid the response interceptor that clears token
      const token = sessionStorage.getItem('token');
      if (!token) {
        alert('Please login first');
        setLoading(false);
        return;
      }

      const response = await fetch(`${apiService.axios.defaults.baseURL}/se/attendance/all?date=${selectedDate}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        setAttendanceData(data.data || []);
      } else {
        console.error('Error fetching attendance:', data);
        alert(data.message || 'Failed to fetch attendance data');
      }
    } catch (error) {
      console.error('Error fetching attendance:', error);
      alert('Failed to fetch attendance data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const openGoogleMaps = (latitude, longitude) => {
    window.open(`https://www.google.com/maps?q=${latitude},${longitude}`, '_blank');
  };

  const filteredData = attendanceData.filter(record => {
    const matchesSearch = record.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.user?.phone?.includes(searchTerm);
    const matchesFilter = filterType === 'all' || 
                         (filterType === 'check-in' && record.checkInTime) ||
                         (filterType === 'check-out' && record.checkOutTime);
    return matchesSearch && matchesFilter;
  });

  // Pagination
  const totalPages = Math.ceil(filteredData.length / pagination.limit);
  const startIndex = (pagination.page - 1) * pagination.limit;
  const endIndex = startIndex + pagination.limit;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  // Update total when filtered data changes
  useEffect(() => {
    setPagination(prev => ({ ...prev, total: filteredData.length, page: 1 }));
  }, [filteredData.length]);

  const fetchEmployeeHistory = async (userId) => {
    setHistoryLoading(true);
    try {
      // Fetch last 30 days of attendance for this employee
      const endDate = new Date().toISOString().split('T')[0];
      const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      const response = await fetch(
        `${apiService.axios.defaults.baseURL}/se/attendance/all?userId=${userId}&startDate=${startDate}&endDate=${endDate}`,
        {
          headers: {
            'Authorization': `Bearer ${sessionStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const data = await response.json();
      
      if (response.ok && data.success) {
        setEmployeeHistory(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching employee history:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleViewDetails = (record) => {
    setSelectedRecord(record);
    setHistoryPagination({ page: 1, limit: 5 }); // Reset pagination when opening new modal
    fetchEmployeeHistory(record.user._id);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Sales Executive Attendance</h1>
        <p className="text-gray-600">View attendance records with selfies and GPS locations</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Date Picker */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Calendar size={16} className="inline mr-1" />
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#EF7F1B] focus:border-transparent"
            />
          </div>

          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Search size={16} className="inline mr-1" />
              Search Employee
            </label>
            <input
              type="text"
              placeholder="Name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#EF7F1B] focus:border-transparent"
            />
          </div>

          {/* Filter Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Filter size={16} className="inline mr-1" />
              Filter Type
            </label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#EF7F1B] focus:border-transparent"
            >
              <option value="all">All Records</option>
              <option value="check-in">Check-In Only</option>
              <option value="check-out">Check-Out Only</option>
            </select>
          </div>

          {/* Refresh Button */}
          <div className="flex items-end">
            <button
              onClick={fetchAttendanceData}
              disabled={loading}
              className="w-full px-4 py-2 bg-[#1B4F8A] text-white rounded-lg hover:bg-[#153D6E] transition-colors disabled:opacity-50 flex items-center justify-center"
            >
              <RefreshCw size={16} className={`mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Records</p>
              <p className="text-2xl font-bold text-gray-800">{filteredData.length}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-full">
              <User size={24} className="text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Check-Ins</p>
              <p className="text-2xl font-bold text-green-600">
                {filteredData.filter(r => r.checkInTime).length}
              </p>
            </div>
            <div className="bg-green-100 p-3 rounded-full">
              <Clock size={24} className="text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Check-Outs</p>
              <p className="text-2xl font-bold text-orange-600">
                {filteredData.filter(r => r.checkOutTime).length}
              </p>
            </div>
            <div className="bg-orange-100 p-3 rounded-full">
              <Clock size={24} className="text-orange-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">With Selfies</p>
              <p className="text-2xl font-bold text-purple-600">
                {filteredData.filter(r => r.checkInSelfie || r.checkOutSelfie).length}
              </p>
            </div>
            <div className="bg-purple-100 p-3 rounded-full">
              <ImageIcon size={24} className="text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Records */}
      {loading ? (
        <div className="flex justify-center items-center h-64">
          <RefreshCw size={32} className="animate-spin text-[#EF7F1B]" />
        </div>
      ) : filteredData.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <Calendar size={48} className="mx-auto text-gray-400 mb-4" />
          <p className="text-gray-600 text-lg">No attendance records found</p>
          <p className="text-gray-400 text-sm mt-2">Try selecting a different date or adjusting filters</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Check-In</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Check-In Address</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Check-Out</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedData.map((record) => (
                <tr key={record._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-[#EF7F1B] rounded-full flex items-center justify-center">
                        <User size={20} className="text-white" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{record.user?.name || 'Unknown'}</div>
                        <div className="text-sm text-gray-500">{record.user?.phone || 'N/A'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {record.checkInTime ? (
                      <div className="text-sm">
                        <div className="text-gray-900 font-medium">{new Date(record.checkInTime).toLocaleTimeString()}</div>
                        <div className="text-gray-500 text-xs">{new Date(record.checkInTime).toLocaleDateString()}</div>
                      </div>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  {/* Address column */}
                  <td className="px-6 py-4 max-w-xs">
                    {record.checkInLocation?.address ? (
                      <div className="flex items-start gap-1">
                        <MapPin size={12} className="text-[#1B4F8A] mt-0.5 flex-shrink-0" />
                        <span className="text-xs text-gray-600 leading-relaxed line-clamp-2">
                          {record.checkInLocation.address}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {record.checkOutTime ? (
                      <div className="text-sm">
                        <div className="text-gray-900 font-medium">{new Date(record.checkOutTime).toLocaleTimeString()}</div>
                        <div className="text-gray-500 text-xs">{new Date(record.checkOutTime).toLocaleDateString()}</div>
                      </div>
                    ) : (
                      <span className="text-yellow-600 text-sm font-medium">● Active</span>
                    )}
                  </td>
                  {/* Company badge */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    {record.company && (
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        record.company === 'jain-impex'       ? 'bg-blue-100 text-blue-800' :
                        record.company === 'ridhi'            ? 'bg-purple-100 text-purple-800' :
                        record.company === 'shree-jain-impex' ? 'bg-green-100 text-green-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {record.company === 'jain-impex'       ? 'Jain Impex' :
                         record.company === 'ridhi'            ? 'Ridhi' :
                         record.company === 'shree-jain-impex' ? 'Shree Jain' :
                         record.company}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      record.status === 'late' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
                    }`}>
                      {record.status || 'present'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <button
                      onClick={() => handleViewDetails(record)}
                      className="text-[#EF7F1B] hover:text-[#d66f15] font-medium flex items-center"
                    >
                      <ImageIcon size={16} className="mr-1" />
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          {filteredData.length > 0 && (
            <div className="bg-white px-6 py-4 border-t flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-700">
                  Showing <span className="font-medium">{startIndex + 1}</span> to{' '}
                  <span className="font-medium">{Math.min(endIndex, filteredData.length)}</span> of{' '}
                  <span className="font-medium">{filteredData.length}</span> results
                </div>
                <select
                  value={pagination.limit}
                  onChange={(e) => setPagination({ ...pagination, limit: Number(e.target.value), page: 1 })}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#EF7F1B]"
                >
                  <option value="5">5 per page</option>
                  <option value="10">10 per page</option>
                  <option value="20">20 per page</option>
                  <option value="50">50 per page</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPagination({ ...pagination, page: 1 })}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  First
                </button>
                <button
                  onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (pagination.page <= 3) {
                      pageNum = i + 1;
                    } else if (pagination.page >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = pagination.page - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPagination({ ...pagination, page: pageNum })}
                        className={`px-3 py-1 border rounded-lg text-sm ${
                          pagination.page === pageNum
                            ? 'bg-[#EF7F1B] text-white border-[#EF7F1B]'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
                  disabled={pagination.page === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
                <button
                  onClick={() => setPagination({ ...pagination, page: totalPages })}
                  disabled={pagination.page === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Last
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedRecord(null)}>
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#EF7F1B] to-[#d66f15] p-6 text-white sticky top-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="bg-white/20 p-2 rounded-full">
                    <User size={24} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-xl">{selectedRecord.user?.name || 'Unknown'}</h3>
                    <p className="text-sm opacity-90">{selectedRecord.user?.phone || 'N/A'}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="bg-white/20 hover:bg-white/30 rounded-full p-2 transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              {/* Attendance History */}
              <div className="mb-6">
                <h4 className="font-semibold text-lg text-gray-800 mb-4">Attendance History (Last 30 Days)</h4>
                {historyLoading ? (
                  <div className="flex justify-center py-8">
                    <RefreshCw size={24} className="animate-spin text-[#EF7F1B]" />
                  </div>
                ) : employeeHistory.length > 0 ? (
                  <>
                    <div className="space-y-3 mb-4">
                      {employeeHistory
                        .slice(
                          (historyPagination.page - 1) * historyPagination.limit,
                          historyPagination.page * historyPagination.limit
                        )
                        .map((historyRecord) => (
                          <div key={historyRecord._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center space-x-4">
                              <Calendar size={16} className="text-gray-500" />
                              <div>
                                <div className="text-sm font-medium text-gray-900">
                                  {new Date(historyRecord.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                                </div>
                                <div className="text-xs text-gray-500">
                                  {historyRecord.checkInTime && `In: ${new Date(historyRecord.checkInTime).toLocaleTimeString()}`}
                                  {historyRecord.checkOutTime && ` | Out: ${new Date(historyRecord.checkOutTime).toLocaleTimeString()}`}
                                </div>
                              </div>
                            </div>
                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                              historyRecord.status === 'late' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
                            }`}>
                              {historyRecord.status || 'present'}
                            </span>
                          </div>
                        ))}
                    </div>

                    {/* History Pagination */}
                    {employeeHistory.length > historyPagination.limit && (
                      <div className="flex items-center justify-between border-t pt-4 mb-6">
                        <div className="text-sm text-gray-600">
                          Showing {((historyPagination.page - 1) * historyPagination.limit) + 1} to{' '}
                          {Math.min(historyPagination.page * historyPagination.limit, employeeHistory.length)} of{' '}
                          {employeeHistory.length} records
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setHistoryPagination({ ...historyPagination, page: historyPagination.page - 1 })}
                            disabled={historyPagination.page === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Previous
                          </button>
                          <span className="text-sm text-gray-600">
                            Page {historyPagination.page} of {Math.ceil(employeeHistory.length / historyPagination.limit)}
                          </span>
                          <button
                            onClick={() => setHistoryPagination({ ...historyPagination, page: historyPagination.page + 1 })}
                            disabled={historyPagination.page >= Math.ceil(employeeHistory.length / historyPagination.limit)}
                            className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-gray-500 text-center py-4">No attendance history found</p>
                )}
              </div>

              <div className="border-t border-gray-200 pt-6">
                <h4 className="font-semibold text-lg text-gray-800 mb-4">Today's Details</h4>
              </div>
              {/* Check-In Section */}
              {selectedRecord.checkInTime && (
                <div className="mb-6 border-b border-gray-200 pb-6">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="font-semibold text-lg text-gray-800 flex items-center">
                      <Clock size={20} className="mr-2 text-green-600" />
                      Check-In
                    </h4>
                    <span className="text-sm font-medium text-green-600">
                      {new Date(selectedRecord.checkInTime).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Check-In Selfie */}
                    {(selectedRecord.checkInSelfie || selectedRecord.selfieImage) && (
                      <div>
                        <p className="text-sm text-gray-600 mb-2 font-medium">Selfie</p>
                        <img
                          src={`${apiService.axios.defaults.baseURL.replace('/api', '')}${selectedRecord.checkInSelfie || selectedRecord.selfieImage}`}
                          alt="Check-in selfie"
                          className="w-full h-48 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setSelectedImage(`${apiService.axios.defaults.baseURL.replace('/api', '')}${selectedRecord.checkInSelfie || selectedRecord.selfieImage}`)}
                        />
                      </div>
                    )}

                    {/* Check-In Location */}
                    {selectedRecord.checkInLocation && (
                      <div>
                        <p className="text-sm text-gray-600 mb-2 font-medium">Location</p>
                        <div className="space-y-2">
                          {selectedRecord.checkInLocation.address && (
                            <div className="p-3 bg-gray-50 rounded-lg">
                              <p className="text-sm text-gray-700 leading-relaxed">
                                {selectedRecord.checkInLocation.address}
                              </p>
                            </div>
                          )}
                          <button
                            onClick={() => {
                              const lat = selectedRecord.checkInLocation.coordinates 
                                ? selectedRecord.checkInLocation.coordinates[1] 
                                : selectedRecord.checkInLocation.latitude;
                              const lng = selectedRecord.checkInLocation.coordinates 
                                ? selectedRecord.checkInLocation.coordinates[0] 
                                : selectedRecord.checkInLocation.longitude;
                              openGoogleMaps(lat, lng);
                            }}
                            className="w-full h-32 bg-blue-50 rounded-lg flex flex-col items-center justify-center hover:bg-blue-100 transition-colors"
                          >
                            <MapPin size={32} className="text-blue-600 mb-2" />
                            <span className="text-sm text-blue-600 font-medium">View on Map</span>
                            <span className="text-xs text-gray-500 mt-2">
                              {selectedRecord.checkInLocation.coordinates 
                                ? `${selectedRecord.checkInLocation.coordinates[1]?.toFixed(4)}, ${selectedRecord.checkInLocation.coordinates[0]?.toFixed(4)}`
                                : `${selectedRecord.checkInLocation.latitude?.toFixed(4)}, ${selectedRecord.checkInLocation.longitude?.toFixed(4)}`
                              }
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Check-Out Section */}
              {selectedRecord.checkOutTime && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="font-semibold text-lg text-gray-800 flex items-center">
                      <Clock size={20} className="mr-2 text-orange-600" />
                      Check-Out
                    </h4>
                    <span className="text-sm font-medium text-orange-600">
                      {new Date(selectedRecord.checkOutTime).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Check-Out Selfie */}
                    {selectedRecord.checkOutSelfie && (
                      <div>
                        <p className="text-sm text-gray-600 mb-2 font-medium">Selfie</p>
                        <img
                          src={`${apiService.axios.defaults.baseURL.replace('/api', '')}${selectedRecord.checkOutSelfie}`}
                          alt="Check-out selfie"
                          className="w-full h-48 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setSelectedImage(`${apiService.axios.defaults.baseURL.replace('/api', '')}${selectedRecord.checkOutSelfie}`)}
                        />
                      </div>
                    )}

                    {/* Check-Out Location */}
                    {selectedRecord.checkOutLocation && (
                      <div>
                        <p className="text-sm text-gray-600 mb-2 font-medium">Location</p>
                        <div className="space-y-2">
                          {selectedRecord.checkOutLocation.address && (
                            <div className="p-3 bg-gray-50 rounded-lg">
                              <p className="text-sm text-gray-700 leading-relaxed">
                                {selectedRecord.checkOutLocation.address}
                              </p>
                            </div>
                          )}
                          <button
                            onClick={() => {
                              const lat = selectedRecord.checkOutLocation.coordinates 
                                ? selectedRecord.checkOutLocation.coordinates[1] 
                              : selectedRecord.checkOutLocation.latitude;
                            const lng = selectedRecord.checkOutLocation.coordinates 
                              ? selectedRecord.checkOutLocation.coordinates[0] 
                              : selectedRecord.checkOutLocation.longitude;
                            
                            if (lat && lng && lat !== 0 && lng !== 0) {
                              openGoogleMaps(lat, lng);
                            }
                          }}
                          className="w-full h-32 bg-orange-50 rounded-lg flex flex-col items-center justify-center hover:bg-orange-100 transition-colors"
                        >
                          <MapPin size={32} className="text-orange-600 mb-2" />
                          <span className="text-sm text-orange-600 font-medium">View on Map</span>
                          <span className="text-xs text-gray-500 mt-2">
                            {selectedRecord.checkOutLocation.coordinates 
                              ? `${selectedRecord.checkOutLocation.coordinates[1]?.toFixed(4) || '0.0000'}, ${selectedRecord.checkOutLocation.coordinates[0]?.toFixed(4) || '0.0000'}`
                              : `${selectedRecord.checkOutLocation.latitude?.toFixed(4) || '0.0000'}, ${selectedRecord.checkOutLocation.longitude?.toFixed(4) || '0.0000'}`
                            }
                          </span>
                        </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Old card view - REMOVED */}
      {false && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredData.map((record) => (
            <div key={record._id} className="bg-white rounded-lg shadow-sm overflow-hidden">
              {/* Employee Info Header */}
              <div className="bg-gradient-to-r from-[#EF7F1B] to-[#d66f15] p-4 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="bg-white/20 p-2 rounded-full">
                      <User size={20} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{record.user?.name || 'Unknown'}</h3>
                      <p className="text-sm opacity-90">{record.user?.phone || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm opacity-90">Date</p>
                    <p className="font-semibold">{new Date(record.date).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              {/* Check-In Section */}
              {record.checkInTime && (
                <div className="p-4 border-b border-gray-200">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-gray-800 flex items-center">
                      <Clock size={16} className="mr-2 text-green-600" />
                      Check-In
                    </h4>
                    <span className="text-sm font-medium text-green-600">
                      {new Date(record.checkInTime).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Check-In Selfie */}
                    {(record.checkInSelfie || record.selfieImage) && (
                      <div>
                        <p className="text-xs text-gray-600 mb-2">Selfie</p>
                        <img
                          src={`${apiService.axios.defaults.baseURL.replace('/api', '')}${record.checkInSelfie || record.selfieImage}`}
                          alt="Check-in selfie"
                          className="w-full h-32 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setSelectedImage(`${apiService.axios.defaults.baseURL.replace('/api', '')}${record.checkInSelfie || record.selfieImage}`)}
                        />
                      </div>
                    )}

                    {/* Check-In Location */}
                    {record.checkInLocation && (
                      <div>
                        <p className="text-xs text-gray-600 mb-2">Location</p>
                        <button
                          onClick={() => {
                            // Handle both old format (latitude/longitude) and new format (coordinates array)
                            const lat = record.checkInLocation.coordinates 
                              ? record.checkInLocation.coordinates[1] 
                              : record.checkInLocation.latitude;
                            const lng = record.checkInLocation.coordinates 
                              ? record.checkInLocation.coordinates[0] 
                              : record.checkInLocation.longitude;
                            openGoogleMaps(lat, lng);
                          }}
                          className="w-full h-32 bg-blue-50 rounded-lg flex flex-col items-center justify-center hover:bg-blue-100 transition-colors"
                        >
                          <MapPin size={24} className="text-blue-600 mb-2" />
                          <span className="text-xs text-blue-600 font-medium">View on Map</span>
                          <span className="text-xs text-gray-500 mt-1">
                            {record.checkInLocation.coordinates 
                              ? `${record.checkInLocation.coordinates[1].toFixed(4)}, ${record.checkInLocation.coordinates[0].toFixed(4)}`
                              : `${record.checkInLocation.latitude?.toFixed(4)}, ${record.checkInLocation.longitude?.toFixed(4)}`
                            }
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Check-Out Section */}
              {record.checkOutTime && (
                <div className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-gray-800 flex items-center">
                      <Clock size={16} className="mr-2 text-orange-600" />
                      Check-Out
                    </h4>
                    <span className="text-sm font-medium text-orange-600">
                      {new Date(record.checkOutTime).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Check-Out Selfie */}
                    {record.checkOutSelfie && (
                      <div>
                        <p className="text-xs text-gray-600 mb-2">Selfie</p>
                        <img
                          src={`${apiService.axios.defaults.baseURL.replace('/api', '')}${record.checkOutSelfie}`}
                          alt="Check-out selfie"
                          className="w-full h-32 object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setSelectedImage(`${apiService.axios.defaults.baseURL.replace('/api', '')}${record.checkOutSelfie}`)}
                        />
                      </div>
                    )}

                    {/* Check-Out Location */}
                    {record.checkOutLocation && (
                      <div>
                        <p className="text-xs text-gray-600 mb-2">Location</p>
                        <button
                          onClick={() => {
                            // Handle both old format (latitude/longitude) and new format (coordinates array)
                            const lat = record.checkOutLocation.coordinates 
                              ? record.checkOutLocation.coordinates[1] 
                              : record.checkOutLocation.latitude;
                            const lng = record.checkOutLocation.coordinates 
                              ? record.checkOutLocation.coordinates[0] 
                              : record.checkOutLocation.longitude;
                            
                            // Only open map if we have valid coordinates
                            if (lat && lng && lat !== 0 && lng !== 0) {
                              openGoogleMaps(lat, lng);
                            }
                          }}
                          className="w-full h-32 bg-orange-50 rounded-lg flex flex-col items-center justify-center hover:bg-orange-100 transition-colors"
                        >
                          <MapPin size={24} className="text-orange-600 mb-2" />
                          <span className="text-xs text-orange-600 font-medium">View on Map</span>
                          <span className="text-xs text-gray-500 mt-1">
                            {record.checkOutLocation.coordinates 
                              ? `${record.checkOutLocation.coordinates[1]?.toFixed(4) || '0.0000'}, ${record.checkOutLocation.coordinates[0]?.toFixed(4) || '0.0000'}`
                              : `${record.checkOutLocation.latitude?.toFixed(4) || '0.0000'}, ${record.checkOutLocation.longitude?.toFixed(4) || '0.0000'}`
                            }
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Image Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-4xl max-h-full">
            <img
              src={selectedImage}
              alt="Full size"
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
            />
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 bg-white text-gray-800 rounded-full p-2 hover:bg-gray-100"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceViewer;
