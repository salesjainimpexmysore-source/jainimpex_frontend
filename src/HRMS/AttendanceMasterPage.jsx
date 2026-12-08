// import React, { useState, useEffect, useRef } from 'react';

// const AttendanceMasterPage = () => {
//   // Sample employee data with face images
//   const employees = [
//     {
//       id: 1,
//       name: 'John Doe',
//       position: 'Developer',
//       faceImage: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&q=80'
//     },
//     {
//       id: 2,
//       name: 'Jane Smith',
//       position: 'Designer',
//       faceImage: 'https://images.unsplash.com/photo-1554151228-14d9def656e4?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&q=80'
//     },
//     {
//       id: 3,
//       name: 'Robert Johnson',
//       position: 'Manager',
//       faceImage: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&q=80'
//     },
//     {
//       id: 4,
//       name: 'Emily Davis',
//       position: 'HR Specialist',
//       faceImage: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&q=80'
//     },
//     {
//       id: 5,
//       name: 'Michael Wilson',
//       position: 'Accountant',
//       faceImage: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&q=80'
//     }
//   ];

//   // State management
//   const [selectedEmployee, setSelectedEmployee] = useState('');
//   const [attendanceRecords, setAttendanceRecords] = useState([]);
//   const [isLoading, setIsLoading] = useState(false);
//   const [faceRecognitionStatus, setFaceRecognitionStatus] = useState('');
//   const [currentDateTime, setCurrentDateTime] = useState(new Date());
//   const [cameraActive, setCameraActive] = useState(false);
//   const [faceMatched, setFaceMatched] = useState(false);
//   const [recognitionProgress, setRecognitionProgress] = useState(0);
//   const [showEmployeeFace, setShowEmployeeFace] = useState(false);
//   const videoRef = useRef(null);
//   const streamRef = useRef(null);
//   const progressInterval = useRef(null);

//   // Load data from localStorage on component mount
//   useEffect(() => {
//     const savedRecords = localStorage.getItem('attendanceRecords');
//     if (savedRecords) {
//       setAttendanceRecords(JSON.parse(savedRecords));
//     }
//   }, []);

//   // Update current time every second
//   useEffect(() => {
//     const timer = setInterval(() => {
//       setCurrentDateTime(new Date());
//     }, 1000);

//     return () => clearInterval(timer);
//   }, []);

//   // Save to localStorage when data changes
//   useEffect(() => {
//     localStorage.setItem('attendanceRecords', JSON.stringify(attendanceRecords));
//   }, [attendanceRecords]);

//   // Start camera
//   const startCamera = async () => {
//     try {
//       setFaceRecognitionStatus('Starting camera...');
//       setRecognitionProgress(0);
//       setFaceMatched(false);
//       setShowEmployeeFace(false);

//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: { facingMode: 'user' }
//       });

//       if (videoRef.current) {
//         videoRef.current.srcObject = stream;
//         streamRef.current = stream;
//       }

//       setCameraActive(true);
//       setFaceRecognitionStatus('Camera active. Please look into the camera.');

//       // Start face recognition simulation
//       simulateFaceRecognition();
//     } catch (error) {
//       setFaceRecognitionStatus('Camera access denied. Using manual mode.');
//       console.error('Error accessing camera:', error);
//     }
//   };

//   // Stop camera
//   const stopCamera = () => {
//     if (streamRef.current) {
//       streamRef.current.getTracks().forEach(track => track.stop());
//       setCameraActive(false);
//     }
//     if (progressInterval.current) {
//       clearInterval(progressInterval.current);
//     }
//   };

//   // Handle employee selection
//   const handleEmployeeChange = (e) => {
//     setSelectedEmployee(e.target.value);
//     setFaceMatched(false);
//     setFaceRecognitionStatus('Please start face recognition');
//     setShowEmployeeFace(false);

//     // Stop camera when changing employee
//     stopCamera();
//   };

//   // Simulate face recognition with progress
//   const simulateFaceRecognition = () => {
//     setIsLoading(true);
//     setFaceRecognitionStatus('Scanning face...');
//     setRecognitionProgress(0);

//     // Simulate progress
//     progressInterval.current = setInterval(() => {
//       setRecognitionProgress(prev => {
//         if (prev >= 100) {
//           clearInterval(progressInterval.current);
//           completeFaceRecognition();
//           return 100;
//         }
//         return prev + 10;
//       });
//     }, 300);
//   };

//   // Complete face recognition
//   const completeFaceRecognition = () => {
//     const employee = employees.find(emp => emp.id.toString() === selectedEmployee);

//     if (employee && Math.random() > 0.2) { // 80% success rate for simulation
//       setFaceRecognitionStatus('Face recognized: ' + employee.name);
//       setFaceMatched(true);
//       setShowEmployeeFace(true);
//     } else {
//       setFaceRecognitionStatus('Face not recognized. Please try again.');
//       setFaceMatched(false);
//       setShowEmployeeFace(false);
//     }

//     setIsLoading(false);
//   };

//   // Punch in function
//   const handlePunchIn = async () => {
//     if (!selectedEmployee) {
//       alert('Please select an employee first');
//       return;
//     }

//     if (!faceMatched) {
//       alert('Please complete face recognition first');
//       return;
//     }

//     const employeeId = selectedEmployee;
//     const now = new Date();
//     const punchInTime = now.toLocaleTimeString();
//     const punchInDate = now.toLocaleDateString();

//     // Check if already punched in today
//     const todayRecord = attendanceRecords.find(record =>
//       record.employeeId === employeeId && record.date === punchInDate
//     );

//     if (todayRecord) {
//       alert('You have already punched in today');
//       return;
//     }

//     // Determine if late (after 9 AM)
//     const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 0);
//     const status = isLate ? 'Late' : 'On Time';

//     const newRecord = {
//       id: Date.now(),
//       employeeId,
//       employeeName: employees.find(emp => emp.id.toString() === employeeId)?.name,
//       date: punchInDate,
//       punchIn: punchInTime,
//       punchOut: '',
//       status
//     };

//     setAttendanceRecords([newRecord, ...attendanceRecords]);
//     setSelectedEmployee('');
//     setFaceMatched(false);
//     setShowEmployeeFace(false);
//     stopCamera();
//   };

//   // Punch out function
//   const handlePunchOut = async () => {
//     if (!selectedEmployee) {
//       alert('Please select an employee first');
//       return;
//     }

//     if (!faceMatched) {
//       alert('Please complete face recognition first');
//       return;
//     }

//     const employeeId = selectedEmployee;
//     const now = new Date();
//     const punchOutTime = now.toLocaleTimeString();
//     const punchOutDate = now.toLocaleDateString();

//     // Find today's record
//     const todayRecordIndex = attendanceRecords.findIndex(record =>
//       record.employeeId === employeeId && record.date === punchOutDate
//     );

//     if (todayRecordIndex === -1) {
//       alert('No punch-in record found for today');
//       return;
//     }

//     if (attendanceRecords[todayRecordIndex].punchOut) {
//       alert('You have already punched out today');
//       return;
//     }

//     const updatedRecords = [...attendanceRecords];
//     updatedRecords[todayRecordIndex] = {
//       ...updatedRecords[todayRecordIndex],
//       punchOut: punchOutTime
//     };

//     setAttendanceRecords(updatedRecords);
//     setSelectedEmployee('');
//     setFaceMatched(false);
//     setShowEmployeeFace(false);
//     stopCamera();
//   };

//   // Check if employee has punched in today
//   const hasPunchedInToday = (employeeId) => {
//     const today = new Date().toLocaleDateString();
//     const record = attendanceRecords.find(record =>
//       record.employeeId === employeeId && record.date === today
//     );
//     return record && !record.punchOut;
//   };

//   // Check if employee has completed attendance today
//   const hasCompletedAttendanceToday = (employeeId) => {
//     const today = new Date().toLocaleDateString();
//     const record = attendanceRecords.find(record =>
//       record.employeeId === employeeId && record.date === today
//     );
//     return record && record.punchOut;
//   };

//   // Format time for display
//   const formatTime = (date) => {
//     return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
//   };

//   // Format date for display
//   const formatDate = (date) => {
//     return date.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
//   };

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 md:p-6">
//       <div className="max-w-6xl mx-auto">
//         <header className="mb-8 text-center">
//           <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-2">Smart Attendance System</h1>
//           <p className="text-gray-600">Facial recognition-based attendance tracking</p>
//           <div className="mt-4 text-lg font-medium text-gray-700">
//             {formatDate(currentDateTime)} | {formatTime(currentDateTime)}
//           </div>
//         </header>

//         <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
//           {/* Attendance Form */}
//           <div className="lg:col-span-1 bg-white rounded-xl shadow-lg p-6">
//             <h2 className="text-xl font-semibold mb-4 text-gray-800">Record Attendance</h2>

//             <div className="mb-6">
//               <label className="block text-gray-700 mb-2 font-medium">Select Employee</label>
//               <select
//                 className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
//                 value={selectedEmployee}
//                 onChange={handleEmployeeChange}
//               >
//                 <option value="">Choose an employee</option>
//                 {employees.map(employee => (
//                   <option
//                     key={employee.id}
//                     value={employee.id}
//                     disabled={hasCompletedAttendanceToday(employee.id.toString())}
//                   >
//                     {employee.name} - {employee.position}
//                     {hasCompletedAttendanceToday(employee.id.toString()) ? ' (Completed today)' : ''}
//                   </option>
//                 ))}
//               </select>
//             </div>

//             {selectedEmployee && (
//               <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
//                 <p className="font-medium text-blue-800">
//                   {hasPunchedInToday(selectedEmployee)
//                     ? 'You have already punched in today. Ready to punch out?'
//                     : hasCompletedAttendanceToday(selectedEmployee)
//                     ? 'You have completed your attendance for today.'
//                     : 'Ready to punch in?'}
//                 </p>
//               </div>
//             )}

//             {/* Camera and Face Recognition */}
//             <div className="mb-6">
//               <div className="flex justify-between items-center mb-2">
//                 <label className="block text-gray-700 font-medium">Face Recognition</label>
//                 {cameraActive && (
//                   <button
//                     onClick={stopCamera}
//                     className="text-sm text-red-600 hover:text-red-800"
//                   >
//                     Stop Camera
//                   </button>
//                 )}
//               </div>

//               <div className="relative bg-gray-200 rounded-lg overflow-hidden h-48 flex items-center justify-center">
//                 {cameraActive ? (
//                   <div className="relative w-full h-full">
//                     <video
//                       ref={videoRef}
//                       autoPlay
//                       playsInline
//                       muted
//                       className="w-full h-full object-cover"
//                     />
//                     {showEmployeeFace && (
//                       <div className="absolute bottom-2 right-2 w-16 h-16 rounded-full border-2 border-white overflow-hidden shadow-lg">
//                         <img
//                           src={employees.find(e => e.id.toString() === selectedEmployee)?.faceImage}
//                           alt="Employee"
//                           className="w-full h-full object-cover"
//                         />
//                       </div>
//                     )}
//                   </div>
//                 ) : (
//                   <div className="text-center text-gray-500">
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
//                     </svg>
//                     <p>Camera not active</p>
//                   </div>
//                 )}

//                 {isLoading && (
//                   <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
//                     <div className="text-white text-center">
//                       <div className="w-16 h-16 mx-auto mb-2 relative">
//                         <div className="absolute inset-0 flex items-center justify-center">
//                           <div className="text-white text-sm font-medium">{recognitionProgress}%</div>
//                         </div>
//                         <svg className="w-full h-full" viewBox="0 0 36 36">
//                           <path
//                             d="M18 2.0845
//                               a 15.9155 15.9155 0 0 1 0 31.831
//                               a 15.9155 15.9155 0 0 1 0 -31.831"
//                             fill="none"
//                             stroke="#eee"
//                             strokeWidth="3"
//                             strokeDasharray="100, 100"
//                           />
//                           <path
//                             d="M18 2.0845
//                               a 15.9155 15.9155 0 0 1 0 31.831
//                               a 15.9155 15.9155 0 0 1 0 -31.831"
//                             fill="none"
//                             stroke="#3b82f6"
//                             strokeWidth="3"
//                             strokeDasharray={`${recognitionProgress}, 100`}
//                           />
//                         </svg>
//                       </div>
//                       <p>Scanning face...</p>
//                     </div>
//                   </div>
//                 )}
//               </div>

//               <div className="mt-2">
//                 <p className={`text-center text-sm font-medium ${
//                   faceRecognitionStatus.includes('recognized') ? 'text-green-600' :
//                   faceRecognitionStatus.includes('not') ? 'text-red-600' : 'text-gray-600'
//                 }`}>
//                   {faceRecognitionStatus || 'Face recognition required for punching'}
//                 </p>
//               </div>

//               <div className="mt-4 flex space-x-2">
//                 {!cameraActive ? (
//                   <button
//                     onClick={startCamera}
//                     disabled={!selectedEmployee || hasCompletedAttendanceToday(selectedEmployee)}
//                     className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white py-2 px-4 rounded-lg transition"
//                   >
//                     Start Camera
//                   </button>
//                 ) : (
//                   <button
//                     onClick={simulateFaceRecognition}
//                     disabled={isLoading}
//                     className="flex-1 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-300 text-white py-2 px-4 rounded-lg transition"
//                   >
//                     {isLoading ? 'Scanning...' : 'Scan Face Again'}
//                   </button>
//                 )}
//               </div>
//             </div>

//             <div className="flex space-x-3">
//               <button
//                 onClick={handlePunchIn}
//                 disabled={!selectedEmployee ||
//                          hasPunchedInToday(selectedEmployee) ||
//                          hasCompletedAttendanceToday(selectedEmployee) ||
//                          !faceMatched ||
//                          isLoading}
//                 className="flex-1 bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white py-3 px-4 rounded-lg transition flex items-center justify-center"
//               >
//                 {isLoading ? (
//                   <>
//                     <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
//                     Processing...
//                   </>
//                 ) : (
//                   <>
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
//                     </svg>
//                     Punch In
//                   </>
//                 )}
//               </button>

//               <button
//                 onClick={handlePunchOut}
//                 disabled={!selectedEmployee ||
//                          !hasPunchedInToday(selectedEmployee) ||
//                          !faceMatched ||
//                          isLoading}
//                 className="flex-1 bg-red-500 hover:bg-red-600 disabled:bg-red-300 text-white py-3 px-4 rounded-lg transition flex items-center justify-center"
//               >
//                 {isLoading ? (
//                   <>
//                     <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
//                     Processing...
//                   </>
//                 ) : (
//                   <>
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
//                     </svg>
//                     Punch Out
//                   </>
//                 )}
//               </button>
//             </div>
//           </div>

//           {/* Attendance Records */}
//           <div className="lg:col-span-2 bg-white rounded-xl shadow-lg p-6">
//             <h2 className="text-xl font-semibold mb-4 text-gray-800">Attendance Records</h2>

//             {attendanceRecords.length === 0 ? (
//               <div className="text-center py-8 text-gray-500">
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 mx-auto text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
//                 </svg>
//                 <p className="text-lg">No attendance records yet.</p>
//                 <p>Punch in to get started!</p>
//               </div>
//             ) : (
//               <div className="overflow-x-auto">
//                 <table className="min-w-full">
//                   <thead>
//                     <tr className="bg-gray-50">
//                       <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
//                       <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
//                       <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Punch In</th>
//                       <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Punch Out</th>
//                       <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-gray-200">
//                     {attendanceRecords.map(record => (
//                       <tr key={record.id} className="hover:bg-gray-50">
//                         <td className="px-4 py-3 whitespace-nowrap">
//                           <div className="flex items-center">
//                             <div className="flex-shrink-0 h-10 w-10">
//                               <img
//                                 className="h-10 w-10 rounded-full"
//                                 src={employees.find(e => e.id.toString() === record.employeeId)?.faceImage}
//                                 alt={record.employeeName}
//                               />
//                             </div>
//                             <div className="ml-4">
//                               <div className="text-sm font-medium text-gray-900">{record.employeeName}</div>
//                             </div>
//                           </div>
//                         </td>
//                         <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{record.date}</td>
//                         <td className="px-4 py-3 whitespace-nowrap">
//                           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
//                             {record.punchIn}
//                           </span>
//                         </td>
//                         <td className="px-4 py-3 whitespace-nowrap">
//                           {record.punchOut ? (
//                             <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
//                               {record.punchOut}
//                             </span>
//                           ) : (
//                             <span className="text-gray-400">Not punched out</span>
//                           )}
//                         </td>
//                         <td className="px-4 py-3 whitespace-nowrap">
//                           <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
//                             record.status === 'On Time' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800'
//                           }`}>
//                             {record.status}
//                           </span>
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>
//         </div>

//         {/* Statistics */}
//         <div className="mt-6 bg-white rounded-xl shadow-lg p-6">
//           <h2 className="text-xl font-semibold mb-4 text-gray-800">Today's Summary</h2>
//           <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//             <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
//               <div className="flex items-center">
//                 <div className="flex-shrink-0 h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
//                   </svg>
//                 </div>
//                 <div className="ml-4">
//                   <h3 className="text-sm font-medium text-blue-800">Total Present</h3>
//                   <p className="text-2xl font-bold text-blue-900">
//                     {attendanceRecords.filter(record =>
//                       record.date === new Date().toLocaleDateString()
//                     ).length}
//                   </p>
//                 </div>
//               </div>
//             </div>
//             <div className="bg-green-50 p-4 rounded-lg border border-green-100">
//               <div className="flex items-center">
//                 <div className="flex-shrink-0 h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//                   </svg>
//                 </div>
//                 <div className="ml-4">
//                   <h3 className="text-sm font-medium text-green-800">On Time</h3>
//                   <p className="text-2xl font-bold text-green-900">
//                     {attendanceRecords.filter(record =>
//                       record.date === new Date().toLocaleDateString() && record.status === 'On Time'
//                     ).length}
//                   </p>
//                 </div>
//               </div>
//             </div>
//             <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-100">
//               <div className="flex items-center">
//                 <div className="flex-shrink-0 h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center">
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
//                   </svg>
//                 </div>
//                 <div className="ml-4">
//                   <h3 className="text-sm font-medium text-yellow-800">Late Arrivals</h3>
//                   <p className="text-2xl font-bold text-yellow-900">
//                     {attendanceRecords.filter(record =>
//                       record.date === new Date().toLocaleDateString() && record.status === 'Late'
//                     ).length}
//                   </p>
//                 </div>
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default AttendanceMasterPage;

import React, { useState, useEffect, useCallback } from "react";
import FaceRecognition from "../Components/FaceRecognition";
import apiService from "../services/api";

const attendanceEmployeeId = (record) => String(
  record?.employee?._id || record?.employee || ""
);

const getEmployeeAttendanceState = (records, employeeId) => {
  const record = (Array.isArray(records) ? records : []).find(
    (entry) => attendanceEmployeeId(entry) === String(employeeId || "")
  );
  const sessions = Array.isArray(record?.sessions) ? record.sessions : [];
  const hasOpenSession = sessions.length > 0
    ? sessions.some((session) => session?.in?.time && !session?.out?.time)
    : Boolean(record?.punchIn?.time && !record?.punchOut?.time);

  return {
    record,
    hasOpenSession,
    nextAction: hasOpenSession ? "punch-out" : "punch-in",
    sessionCount: sessions.length,
  };
};

const AttendanceMasterPage = () => {
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [faceRecognitionStatus, setFaceRecognitionStatus] = useState("");
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const [showFaceRecognition, setShowFaceRecognition] = useState(false);
  const [faceMatched, setFaceMatched] = useState(false);
  const [matchScore, setMatchScore] = useState(0);
  const [todayAttendance, setTodayAttendance] = useState([]);

  // Search states for dropdowns
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [attendanceSearch, setAttendanceSearch] = useState('');

  // Dropdown visibility states
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);

  // Fetch employees and today's attendance
  useEffect(() => {
    fetchEmployees();
    fetchTodayAttendance();

    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowEmployeeDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // SearchableDropdown Component
  const SearchableDropdown = useCallback(({
    options,
    value,
    onChange,
    placeholder,
    searchValue,
    onSearchChange,
    disabled = false,
    showDropdown,
    setShowDropdown
  }) => {
    const normalizedSearch = String(searchValue || '').toLowerCase();
    const filteredOptions = (Array.isArray(options) ? options : []).filter(option =>
      String(option?.name || '').toLowerCase().includes(normalizedSearch) ||
      String(option?.designation || '').toLowerCase().includes(normalizedSearch) ||
      String(option?.empId || '').toLowerCase().includes(normalizedSearch)
    );

    const handleInputChange = (event) => {
      // Typed edits invalidate the previously selected employee and face match.
      onChange('');
      onSearchChange(event.target.value);
      setShowDropdown(true);
    };

    const handleFocus = () => {
      setShowDropdown(true);
    };

    const handleOptionClick = (option) => {
      onChange(option._id);
      onSearchChange(option.name);
      setShowDropdown(false);
    };

    const handleClear = () => {
      onChange('');
      onSearchChange('');
    };

    return (
      <div className="relative searchable-dropdown">
        <div className="relative">
          <input
            type="text"
            placeholder={placeholder}
            value={searchValue}
            onChange={handleInputChange}
            onFocus={handleFocus}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            disabled={disabled}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Show dropdown when focused or when there are options */}
        {showDropdown && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(option => (
                <button
                  key={option._id}
                  type="button"
                  onClick={() => handleOptionClick(option)}
                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{option.name}</div>
                      {option.designation && (
                        <div className="text-sm text-gray-500">{option.designation}</div>
                      )}
                      {option.empId && (
                        <div className="text-sm text-gray-500">ID: {option.empId}</div>
                      )}
                    </div>
                    {option.empId && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {option.empId}
                      </span>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-gray-500 text-center">No employees found</div>
            )}
          </div>
        )}

        {/* Show selected value below the input */}
        {value && (
          <div className="mt-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
              {options.find(opt => opt._id === value)?.name}
              <button
                type="button"
                onClick={handleClear}
                className="ml-2 text-blue-600 hover:text-blue-800"
              >
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          </div>
        )}
      </div>
    );
  }, []);

  const fetchEmployees = async () => {
    try {
      const response = await apiService.getEmployees({ limit: 1000, status: "Active" });
      if (response.success) {
        setEmployees((response.employees || []).filter(
          (employee) => !employee.status || employee.status === "Active"
        ));
      }
    } catch (error) {
      console.error("Failed to fetch employees:", error);
    }
  };

  const fetchTodayAttendance = async () => {
    try {
      const response = await apiService.getTodayAttendance();
      if (response.success) {
        const records = response.attendance || [];
        setTodayAttendance(records);
        return records;
      }
      return null;
    } catch (error) {
      console.error("Failed to fetch today attendance:", error);
      return null;
    }
  };

  const handleEmployeeChange = (employeeId) => {
    setSelectedEmployee(employeeId);
    setFaceMatched(false);
    setMatchScore(0);
    setShowFaceRecognition(false);
    setFaceRecognitionStatus(
      employeeId ? "Please complete face recognition" : ""
    );
  };

  const handleFaceMatched = (matched, score) => {
    setFaceMatched(matched);
    setMatchScore(score);

    if (matched) {
      setFaceRecognitionStatus(
        `Face verified! Match confidence: ${score.toFixed(1)}%`
      );
    } else {
      setFaceRecognitionStatus(
        `Face not recognized. Confidence: ${score.toFixed(1)}%`
      );
    }

    setShowFaceRecognition(false);
  };

  const handlePunch = async (action) => {
    if (!selectedEmployee) {
      alert("Please select an employee first");
      return;
    }

    if (!faceMatched) {
      alert("Please complete face recognition first");
      return;
    }

    try {
      setIsLoading(true);
      const latestAttendance = await fetchTodayAttendance();
      if (!latestAttendance) {
        alert("Unable to verify the latest punch state. Please try again.");
        return;
      }

      const latestState = getEmployeeAttendanceState(
        latestAttendance,
        selectedEmployee
      );
      if (latestState.nextAction !== action) {
        alert(`Attendance changed. Please ${latestState.nextAction === "punch-in" ? "Punch In" : "Punch Out"} next and verify the face again.`);
        setFaceMatched(false);
        setMatchScore(0);
        setFaceRecognitionStatus("Attendance changed. Please complete face recognition again.");
        return;
      }

      const response = action === "punch-in"
        ? await apiService.punchIn(selectedEmployee, "Office", true)
        : await apiService.punchOut(selectedEmployee, "Office", true);

      if (response.success) {
        alert(action === "punch-in" ? "Punch in successful!" : "Punch out successful!");
        await fetchTodayAttendance();
        setSelectedEmployee("");
        setFaceMatched(false);
        setMatchScore(0);
        setFaceRecognitionStatus("");
        setEmployeeSearch("");
        setShowEmployeeDropdown(false);
      }
    } catch (error) {
      alert(error.message || (action === "punch-in" ? "Punch in failed" : "Punch out failed"));
    } finally {
      setIsLoading(false);
    }
  };

  const handlePunchIn = () => handlePunch("punch-in");
  const handlePunchOut = () => handlePunch("punch-out");

  const handleStartFaceRecognition = async () => {
    if (!selectedEmployee) return;

    setIsLoading(true);
    try {
      const latestAttendance = await fetchTodayAttendance();
      if (!latestAttendance) {
        alert("Unable to check the latest attendance. Please try again.");
        return;
      }
      setFaceMatched(false);
      setMatchScore(0);
      setFaceRecognitionStatus("Starting face recognition...");
      setShowFaceRecognition(true);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const formatDate = (date) => {
    return date.toLocaleDateString([], {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const selectedEmployeeData = employees.find(
    (emp) => emp._id === selectedEmployee
  );
  const selectedAttendanceState = getEmployeeAttendanceState(
    todayAttendance,
    selectedEmployee
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-2 md:p-3">
      <div className="w-full">
        <header className="mb-3 text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-2">
            Smart Attendance System
          </h1>
          <p className="text-gray-600">
            Facial recognition-based attendance tracking
          </p>
          <div className="mt-4 text-lg font-medium text-gray-700">
            {formatDate(currentDateTime)} | {formatTime(currentDateTime)}
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Attendance Form — sticky on left */}
          <div className="lg:col-span-1 lg:sticky lg:top-3 lg:self-start bg-white rounded-xl shadow-lg p-4">
            <h2 className="text-xl font-semibold mb-4 text-gray-800">
              Record Attendance
            </h2>

            <div className="mb-6">
              <label className="block text-gray-700 mb-2 font-medium">
                Select Employee
              </label>
              <SearchableDropdown
                options={employees}
                value={selectedEmployee}
                onChange={handleEmployeeChange}
                placeholder="Search employees..."
                searchValue={employeeSearch}
                onSearchChange={setEmployeeSearch}
                showDropdown={showEmployeeDropdown}
                setShowDropdown={setShowEmployeeDropdown}
                disabled={isLoading}
              />
              <div className="mt-2 text-sm text-gray-500">
                Employees remain available after Punch Out so another session can be started.
              </div>
            </div>

            {selectedEmployee && (
              <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
                <p className="font-medium text-blue-800">
                  {selectedAttendanceState.hasOpenSession
                    ? `Session ${Math.max(1, selectedAttendanceState.sessionCount)} is open. Ready to Punch Out.`
                    : selectedAttendanceState.sessionCount > 0
                    ? `${selectedAttendanceState.sessionCount} session(s) completed. Ready for the next Punch In.`
                    : "Ready to Punch In."}
                </p>
              </div>
            )}

            {/* Face Recognition Status */}
            <div className="mb-6">
              <div className="bg-gray-100 rounded-lg p-4 text-center">
                <p
                  className={`font-medium ${
                    faceRecognitionStatus.includes("verified")
                      ? "text-green-600"
                      : faceRecognitionStatus.includes("not")
                      ? "text-red-600"
                      : "text-gray-600"
                  }`}
                >
                  {faceRecognitionStatus ||
                    "Face recognition required for attendance"}
                </p>
                {matchScore > 0 && (
                  <p className="text-sm text-gray-600 mt-1">
                    Confidence: {matchScore.toFixed(1)}%
                  </p>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <button
                onClick={handleStartFaceRecognition}
                disabled={!selectedEmployee || isLoading}
                className="w-full bg-purple-500 hover:bg-purple-600 disabled:bg-purple-300 text-white py-3 px-4 rounded-lg transition flex items-center justify-center"
              >
                Start Face Recognition for {selectedAttendanceState.nextAction === "punch-out" ? "Punch Out" : "Punch In"}
              </button>

              <div className="flex space-x-3">
                <button
                  onClick={handlePunchIn}
                  disabled={
                    !selectedEmployee ||
                    selectedAttendanceState.nextAction !== "punch-in" ||
                    !faceMatched ||
                    isLoading
                  }
                  className="flex-1 bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white py-3 px-4 rounded-lg transition flex items-center justify-center"
                >
                  {isLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      Processing...
                    </>
                  ) : (
                    "Punch In"
                  )}
                </button>

                <button
                  onClick={handlePunchOut}
                  disabled={
                    !selectedEmployee ||
                    selectedAttendanceState.nextAction !== "punch-out" ||
                    !faceMatched ||
                    isLoading
                  }
                  className="flex-1 bg-red-500 hover:bg-red-600 disabled:bg-red-300 text-white py-3 px-4 rounded-lg transition flex items-center justify-center"
                >
                  {isLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      Processing...
                    </>
                  ) : (
                    "Punch Out"
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Today's Attendance Records */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-lg p-3 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-800">
                Today's Attendance
              </h2>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search employee..."
                  value={attendanceSearch || ''}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  className="pl-8 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 w-48"
                />
                <svg className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>

            {todayAttendance.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p className="text-lg">No attendance records for today yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4 lg:-mx-6 lg:px-6">
                <table className="min-w-[600px] w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[140px]">
                        Employee
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Punch In
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Punch Out
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Hours
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Break
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {todayAttendance.filter(r => r.employee).filter(r => {
                      if (!attendanceSearch) return true;
                      const q = attendanceSearch.toLowerCase();
                      return (r.employee?.name || '').toLowerCase().includes(q) ||
                             (r.employee?.designation || '').toLowerCase().includes(q) ||
                             (r.employee?.empId || '').toLowerCase().includes(q);
                    }).map((record) => (
                      <tr key={record._id} className="hover:bg-gray-50">
                        <td className="px-3 py-2">
                          <div className="flex items-center">
                            <div className="ml-0">
                              <div className="text-sm font-medium text-gray-900 leading-tight">
                                {record.employee?.name || 'Unknown'}
                              </div>
                              <div className="text-xs text-gray-500 leading-tight">
                                {record.employee?.designation || ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {record.sessions?.length > 0 ? (
                            <div className="flex flex-col gap-0.5">
                              {record.sessions.map((s, i) => (
                                <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  {new Date(s.in?.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}
                                </span>
                              ))}
                            </div>
                          ) : record.punchIn ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              {new Date(record.punchIn.time).toLocaleTimeString()}
                            </span>
                          ) : (
                            <span className="text-gray-400">Not punched in</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {record.sessions?.length > 0 ? (
                            <div className="flex flex-col gap-0.5">
                              {record.sessions.map((s, i) => (
                                <span key={i} className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${s.out?.time ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-500'}`}>
                                  {s.out?.time ? new Date(s.out.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) : 'open'}
                                </span>
                              ))}
                            </div>
                          ) : record.punchOut ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              {new Date(record.punchOut.time).toLocaleTimeString()}
                            </span>
                          ) : (
                            <span className="text-gray-400">Not punched out</span>
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                record.status === "Present"
                                  ? "bg-blue-100 text-blue-800"
                                  : record.status === "Late"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : record.status === "Absent"
                                  ? "bg-red-100 text-red-800"
                                  : record.status === "Leave"
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-gray-100 text-gray-800"
                              }`}
                            >
                              {record.status}
                            </span>
                            {record.leaveType && (
                              <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${record.leaveType === "Unpaid Leave" ? "border-rose-200 bg-rose-100 text-rose-700" : "border-emerald-200 bg-emerald-100 text-emerald-700"}`}>
                                {record.leaveType}{record.leaveType === "Unpaid Leave" && record.absentDeductionMultiplier ? ` (${record.absentDeductionMultiplier}×)` : ""}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-700">
                          {(() => {
                            const workedMinutes = Math.max(0, Math.round(
                              Number(record.workedMinutes ?? (Number(record.workingHours || 0) * 60))
                            ));
                            const hours = Math.floor(workedMinutes / 60);
                            const minutes = workedMinutes % 60;
                            return (
                              <div className="flex flex-col items-start gap-1">
                                <span>{hours === 0 ? `${minutes}m` : minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`}</span>
                                {record.workingTimeDataQuality === "stored-hours-only" && (
                                  <span
                                    title="No completed punch pair; credited from historical stored working hours"
                                    className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                                  >
                                    Stored hours
                                  </span>
                                )}
                                {record.hasOpenSession && (
                                  <span
                                    title="Working time and break deduction will be calculated after a punch-out completes the session"
                                    className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700"
                                  >
                                    Punch-out pending
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap text-sm">
                          {(() => {
                            const hasBreakData = record.configuredLunchMinutes != null
                              || record.actualBreakMinutes != null
                              || record.deductedBreakMinutes != null;
                            if (!hasBreakData) {
                              return <span className="text-xs text-gray-400">Not applicable</span>;
                            }
                            const actual = Number(record.actualBreakMinutes ?? record.breakMinutes ?? 0);
                            const configured = Number(record.configuredLunchMinutes);
                            const deducted = Number(record.deductedBreakMinutes ?? Math.max(actual, configured));
                            const isOver = actual > configured;
                            return (
                              <span
                                title={`Actual break ${actual}m; deducted ${deducted}m (configured minimum ${configured}m)`}
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${isOver ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}
                              >
                                {actual}m actual / {configured}m configured / {deducted}m deducted
                              </span>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Face Recognition Modal */}
        {showFaceRecognition && selectedEmployeeData && (
          <FaceRecognition
            employee={selectedEmployeeData}
            action={selectedAttendanceState.nextAction}
            onFaceMatched={handleFaceMatched}
            onClose={() => setShowFaceRecognition(false)}
          />
        )}
      </div>
    </div>
  );
};

export default AttendanceMasterPage;