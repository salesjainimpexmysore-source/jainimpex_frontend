// import React from "react";
// import { useAuth } from "../Context/AuthContext";
// import { Navigate } from "react-router-dom";

// const ProtectedRoute = ({
//   children,
//   requiredRole = null,
//   requiredPermission = null,
// }) => {
//   const { user, loading, hasPermission } = useAuth();

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gray-50 flex items-center justify-center">
//         <div className="text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
//           <p className="mt-4 text-gray-600">Loading...</p>
//         </div>
//       </div>
//     );
//   }

//   if (!user) {
//     return <Navigate to="/login" replace />;
//   }

//   // Check role-based access
//   if (requiredRole && user.role !== requiredRole) {
//     return <Navigate to="/unauthorized" replace />;
//   }

//   // Check permission-based access
//   if (requiredPermission && !hasPermission(requiredPermission)) {
//     return <Navigate to="/unauthorized" replace />;
//   }

//   return children;
// };

// export default ProtectedRoute;



// Components/ProtectedRoute.jsx
// Components/ProtectedRoute.jsx
import { useAuth } from '../Context/AuthContext';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, requiredPermission, requiredPermissions, requiredRole }) => {
  const { user, hasPermission, hasAnyPermission, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (requiredPermissions && !hasAnyPermission(requiredPermissions)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export default ProtectedRoute;