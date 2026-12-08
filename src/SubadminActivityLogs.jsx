import React, { useState } from "react";

const ActivityLogs = () => {
  // Static data for activity logs
  const [logs, setLogs] = useState([
    {
      id: 1,
      subadmin: "John Smith",
      module: "User Management",
      action: "Created new user",
      timestamp: "2025-08-19 10:30:15"
    },
    {
      id: 2,
      subadmin: "Sarah Johnson",
      module: "Inventory",
      action: "Updated product stock",
      timestamp: "2025-08-19 09:45:22"
    },
    {
      id: 3,
      subadmin: "Mike Wilson",
      module: "Orders",
      action: "Processed order #12345",
      timestamp: "2025-08-19 11:15:08"
    },
    {
      id: 4,
      subadmin: "Emily Davis",
      module: "Reports",
      action: "Generated sales report",
      timestamp: "2025-08-19 08:20:45"
    },
    {
      id: 5,
      subadmin: "John Smith",
      module: "Settings",
      action: "Updated system configuration",
      timestamp: "2025-08-19 14:30:12"
    },
    {
      id: 6,
      subadmin: "Lisa Brown",
      module: "User Management",
      action: "Deleted inactive user",
      timestamp: "2025-08-19 13:45:33"
    },
    {
      id: 7,
      subadmin: "David Lee",
      module: "Inventory",
      action: "Added new product category",
      timestamp: "2025-08-19 16:20:55"
    },
    {
      id: 8,
      subadmin: "Sarah Johnson",
      module: "Orders",
      action: "Cancelled order #12346",
      timestamp: "2025-08-19 15:10:18"
    }
  ]);

  const [sortAsc, setSortAsc] = useState(true);

  // Sort by timestamp
  const handleSort = () => {
    const sortedLogs = [...logs].sort((a, b) => {
      return sortAsc
        ? new Date(a.timestamp) - new Date(b.timestamp)
        : new Date(b.timestamp) - new Date(a.timestamp);
    });
    setLogs(sortedLogs);
    setSortAsc(!sortAsc);
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Activity Logs</h2>
      <button
        onClick={handleSort}
        className="mb-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Sort by Timestamp {sortAsc ? "↑" : "↓"}
      </button>
      <div className="overflow-x-auto">
        <table className="min-w-full border border-gray-300">
          <thead className="bg-gray-100">
            <tr>
              <th className="border px-4 py-2">Subadmin</th>
              <th className="border px-4 py-2">Module Accessed</th>
              <th className="border px-4 py-2">Action</th>
              <th className="border px-4 py-2">Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="text-center">
                <td className="border px-4 py-2">{log.subadmin}</td>
                <td className="border px-4 py-2">{log.module}</td>
                <td className="border px-4 py-2">{log.action}</td>
                <td className="border px-4 py-2">{log.timestamp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ActivityLogs;