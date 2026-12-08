import React, { useState, useCallback, useMemo } from 'react';
import { DownOutlined, UpOutlined, ReloadOutlined } from '@ant-design/icons';

/**
 * Optimized Hierarchy Section with Lazy Loading and Collapsible UI
 * 
 * Features:
 * - Collapsible sections (load data only when expanded)
 * - Loading skeletons for better UX
 * - Grouped display for better organization
 * - Performance optimized for large datasets
 */
const OptimizedHierarchySection = ({ 
  title, 
  emoji, 
  selectedCount, 
  totalCount, 
  items, 
  selectedItems, 
  onItemToggle, 
  onSelectAll, 
  onDeselectAll,
  onRefresh,
  loading,
  groupBy,
  isCollapsed,
  onToggleCollapse,
  hasData
}) => {
  // Group items by parent if groupBy is specified
  const groupedItems = useMemo(() => {
    if (!groupBy || !items || items.length === 0) {
      return { 'All Items': items || [] };
    }
    
    return items.reduce((groups, item) => {
      const parentName = item[groupBy] || 'Unknown';
      if (!groups[parentName]) {
        groups[parentName] = [];
      }
      groups[parentName].push(item);
      return groups;
    }, {});
  }, [items, groupBy]);

  // Loading skeleton component
  const LoadingSkeleton = ({ count = 6 }) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse flex items-center space-x-2 p-2">
          <div className="h-4 w-4 bg-gray-300 rounded"></div>
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-300 rounded w-3/4"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="mb-4 border border-gray-200 rounded-lg bg-white shadow-sm">
      {/* Header - Always Visible */}
      <div 
        className="flex justify-between items-center p-4 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={onToggleCollapse}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="text-gray-600 hover:text-gray-900 transition-colors"
          >
            {isCollapsed ? <DownOutlined /> : <UpOutlined />}
          </button>
          <h3 className="text-lg font-semibold text-gray-900">
            {emoji} {title}
          </h3>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 text-sm font-medium bg-blue-100 text-blue-800 rounded-full">
              {selectedCount} / {totalCount}
            </span>
            {hasData && !isCollapsed && (
              <span className="text-xs text-green-600">✓ Loaded</span>
            )}
          </div>
        </div>
        
        {!isCollapsed && (
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center gap-1"
                title="Refresh data"
              >
                <ReloadOutlined spin={loading} />
                Refresh
              </button>
            )}
            <button
              type="button"
              onClick={onSelectAll}
              disabled={loading || totalCount === 0}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={onDeselectAll}
              disabled={loading || selectedCount === 0}
              className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50 transition-colors"
            >
              Deselect All
            </button>
          </div>
        )}
      </div>
      
      {/* Content - Collapsible */}
      {!isCollapsed && (
        <div className="p-4 pt-0 border-t border-gray-100">
          {loading ? (
            <LoadingSkeleton count={6} />
          ) : totalCount === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-2">📭</div>
              <div>No items available</div>
              {!hasData && (
                <div className="text-sm mt-2 text-gray-400">
                  Select parent items first
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {groupBy ? (
                // Grouped display
                Object.entries(groupedItems).map(([parentName, groupItems]) => (
                  <div key={parentName} className="border border-gray-100 rounded p-3 bg-gray-50">
                    <div className="font-medium text-gray-700 mb-3 text-sm flex items-center gap-2">
                      <span className="text-gray-500">From:</span>
                      <span className="text-gray-900">{parentName}</span>
                      <span className="text-xs text-gray-500">({groupItems.length} items)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                      {groupItems.map(item => (
                        <label 
                          key={item._id} 
                          className="flex items-center space-x-2 p-2 hover:bg-white rounded cursor-pointer transition-colors border border-transparent hover:border-blue-200"
                        >
                          <input
                            type="checkbox"
                            checked={selectedItems.includes(item._id)}
                            onChange={(e) => onItemToggle(item._id, e.target.checked)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {item.level && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300">
                                  L{item.level}
                                </span>
                              )}
                              <span className="text-sm font-medium text-gray-900 truncate">
                                {item.name}
                              </span>
                            </div>
                            {item.description && (
                              <div className="text-xs text-gray-500 truncate mt-0.5">
                                {item.description}
                              </div>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                // Flat display
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {items.map(item => (
                    <label 
                      key={item._id} 
                      className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded cursor-pointer transition-colors border border-transparent hover:border-blue-200"
                    >
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(item._id)}
                        onChange={(e) => onItemToggle(item._id, e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          {item.level && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300">
                              L{item.level}
                            </span>
                          )}
                          <span className="text-sm font-medium text-gray-900 truncate">
                            {item.name}
                          </span>
                        </div>
                        {item.description && (
                          <div className="text-xs text-gray-500 truncate mt-0.5">
                            {item.description}
                          </div>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default OptimizedHierarchySection;
