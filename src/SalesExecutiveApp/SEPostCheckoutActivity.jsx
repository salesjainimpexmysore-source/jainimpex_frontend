import React, { useState, useEffect } from 'react';
import { RefreshCw, Users, MapPin, Clock, Calendar, Search, Smartphone, ExternalLink, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import apiService from '../services/api';

const SEPostCheckoutActivity = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedUsers, setExpandedUsers] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 1 });

  useEffect(() => {
    fetchActivities();
  }, [startDate, endDate, pagination.page]);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const token = sessionStorage.getItem('token');
      if (!token) { setLoading(false); return; }

      const params = new URLSearchParams({
        startDate,
        endDate,
        page: pagination.page,
        limit: pagination.limit,
      });

      const response = await fetch(
        `${apiService.axios.defaults.baseURL}/se/post-checkout-activity?${params}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();
      if (response.ok && data.success) {
        const enriched = await Promise.all(
          (data.activities || []).map(async (a) => {
            if (hasLocation(a.location) && !a.location.address) {
              const addr = await reverseGeocode(a.location.coordinates[1], a.location.coordinates[0]);
              if (addr) a.location.address = addr;
            }
            return a;
          })
        );
        setActivities(enriched);
        setPagination(prev => ({
          ...prev,
          total: data.total || 0,
          totalPages: data.totalPages || 1,
        }));
      }
    } catch (error) {
      console.error('Failed to fetch post-checkout activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const reverseGeocode = async (lat, lng) => {
    try {
      if (!window.google || !window.google.maps) return null;
      const geocoder = new window.google.maps.Geocoder();
      const result = await new Promise((resolve) => {
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          if (status === 'OK' && results[0]) resolve(results[0].formatted_address);
          else resolve(null);
        });
      });
      return result;
    } catch {
      return null;
    }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '--:--';
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const getLocationDisplay = (location) => {
    if (!location) return 'Location unavailable';
    if (location.address) return location.address;
    const [lng, lat] = location.coordinates || [0, 0];
    if (lat === 0 && lng === 0) return 'Location unavailable';
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  };

  const hasLocation = (location) => {
    if (!location || !location.coordinates) return false;
    const [lng, lat] = location.coordinates;
    return lat !== 0 || lng !== 0;
  };

  const openInMaps = (location) => {
    if (!hasLocation(location)) return;
    const [lng, lat] = location.coordinates;
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
  };

  const getTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const toggleUser = (userId) => {
    setExpandedUsers(prev => ({ ...prev, [userId]: !prev[userId] }));
  };

  // Group activities by user
  const groupedByUser = activities.reduce((acc, activity) => {
    const userId = activity.user?._id || 'unknown';
    if (!acc[userId]) {
      acc[userId] = { user: activity.user, entries: [] };
    }
    acc[userId].entries.push(activity);
    return acc;
  }, {});

  const filteredGroups = Object.values(groupedByUser).filter(group => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      group.user?.name?.toLowerCase().includes(q) ||
      group.user?.phone?.includes(q)
    );
  });

  const totalOpens = pagination.total;
  const uniqueSEs = Object.keys(groupedByUser).length;
  const withLocation = activities.filter(a => hasLocation(a.location)).length;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      {/* Full width — no max-w constraint */}
      <div className="w-full">
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Smartphone size={20} className="text-orange-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Post-Checkout App Activity</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Tracks when Sales Executives open the app after checking out
              </p>
            </div>
          </div>
          <button
            onClick={fetchActivities}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 shadow-sm"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Total Opens</p>
              <p className="text-2xl font-bold text-orange-600">{totalOpens}</p>
            </div>
            <Smartphone size={20} className="text-orange-300" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Unique SEs</p>
              <p className="text-2xl font-bold text-indigo-600">{uniqueSEs}</p>
            </div>
            <Users size={20} className="text-indigo-300" />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">With Location</p>
              <p className="text-2xl font-bold text-emerald-600">{withLocation}</p>
            </div>
            <MapPin size={20} className="text-emerald-300" />
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-4 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center gap-2 text-xs">
            <Calendar size={14} className="text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setPagination(p => ({...p, page: 1})); }}
              className="px-2 py-1 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-orange-300 focus:outline-none"
            />
            <span className="text-slate-400">→</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setPagination(p => ({...p, page: 1})); }}
              className="px-2 py-1 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-orange-300 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 text-xs flex-1 max-w-[220px]">
            <Search size={14} className="text-slate-400" />
            <input
              type="text"
              placeholder="Name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-2 py-1 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-orange-300 focus:outline-none"
            />
          </div>
        </div>

        {/* Activity List */}
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <RefreshCw className="h-6 w-6 animate-spin text-orange-500 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading activities...</p>
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <Smartphone size={40} className="text-slate-200 mx-auto mb-3" />
            <p className="text-sm text-slate-500">No post-checkout activity found</p>
            <p className="text-[10px] text-slate-400 mt-1">Activities appear when SEs open the app after checking out</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredGroups.map((group) => {
              const userId = group.user?._id || 'unknown';
              const isExpanded = expandedUsers[userId] !== false; // default expanded

              return (
                <div key={userId} className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                  {/* User Header — clickable to collapse/expand */}
                  <div
                    className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors"
                    onClick={() => toggleUser(userId)}
                  >
                    <div className="flex items-center gap-3">
                      {/* Collapse/Expand arrow */}
                      {isExpanded
                        ? <ChevronDown size={16} className="text-slate-400" />
                        : <ChevronRight size={16} className="text-slate-400" />
                      }
                      <div className="w-9 h-9 bg-gradient-to-br from-orange-400 to-rose-500 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-sm">
                        {(group.user?.name || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900">{group.user?.name || 'Unknown'}</p>
                        <p className="text-[11px] text-slate-400">{group.user?.phone || ''}</p>
                      </div>
                    </div>
                    <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-orange-700">
                      {group.entries.length} open{group.entries.length > 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Activity Entries — collapsible */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 divide-y divide-slate-100">
                      {group.entries.map((activity, idx) => (
                        <div key={activity._id || idx} className="px-4 py-3 hover:bg-slate-50/50 transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 space-y-1.5">
                              {/* Time row */}
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                  <Clock size={13} className="text-blue-500" />
                                  {formatTime(activity.openedAt)}
                                </span>
                                <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                  {getTimeAgo(activity.openedAt)}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {formatDate(activity.openedAt)}
                                </span>
                              </div>

                              {/* Location row */}
                              <div className="flex items-start gap-1.5">
                                {hasLocation(activity.location) ? (
                                  <>
                                    <MapPin size={13} className="text-rose-500 mt-0.5 flex-shrink-0" />
                                    <span
                                      className="text-[11px] text-slate-600 leading-tight cursor-pointer hover:text-blue-600 hover:underline"
                                      onClick={() => openInMaps(activity.location)}
                                      title="Click to open in Google Maps"
                                    >
                                      {getLocationDisplay(activity.location)}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle size={13} className="text-amber-500 mt-0.5 flex-shrink-0" />
                                    <span className="text-[11px] text-slate-400">
                                      Location unavailable
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Map button */}
                            {hasLocation(activity.location) && (
                              <button
                                onClick={() => openInMaps(activity.location)}
                                className="flex items-center gap-1 text-[10px] font-medium text-blue-600 bg-blue-50 border border-blue-100 rounded-lg px-2 py-1 hover:bg-blue-100 transition-colors flex-shrink-0"
                                title="Open in Google Maps"
                              >
                                <ExternalLink size={11} />
                                Maps
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
            <span className="text-[11px] text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPagination(p => ({ ...p, page: Math.max(1, p.page - 1) }))}
                disabled={pagination.page <= 1}
                className="px-2.5 py-1 text-[11px] border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50"
              >
                ← Prev
              </button>
              <button
                onClick={() => setPagination(p => ({ ...p, page: Math.min(p.totalPages, p.page + 1) }))}
                disabled={pagination.page >= pagination.totalPages}
                className="px-2.5 py-1 text-[11px] border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SEPostCheckoutActivity;
