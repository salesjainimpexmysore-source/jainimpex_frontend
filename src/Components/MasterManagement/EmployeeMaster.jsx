import React, { useState, useEffect } from 'react';
import {
  DataGrid,
  GridToolbarContainer,
  GridToolbarExport,
  GridToolbarFilterButton,
} from '@mui/x-data-grid';
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Box,
  Typography,
  IconButton,
  Snackbar,
  Alert,
  Tooltip,
  Card,
  CardContent,
  Grid,
  InputAdornment,
  Paper,
  Avatar,
} from '@mui/material';
import {
  Add,
  Edit,
  Delete,
  Close,
  Visibility,
  Print,
  Search,
  Group,
  Work,
  AttachMoney,
  Person,
  PersonOff,
} from '@mui/icons-material';

const EmployeeMaster = () => {
  const [employees, setEmployees] = useState([]);
  const [openFormDialog, setOpenFormDialog] = useState(false);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [currentEmployee, setCurrentEmployee] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [roles] = useState(['Super Admin', 'Admin', 'Sales Executive', 'Delivery Executive', 'Purchase Manager', 'Finance Team', 'HR Manager']);
  const [attendanceTypes] = useState(['Daily', 'Shift', 'Flexible']);
  const [salaryTypes] = useState(['Fixed', 'Commission', 'Fixed + Commission']);
  const [searchText, setSearchText] = useState('');
  const [dashboardStats, setDashboardStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    byRole: {}
  });

  useEffect(() => {
    // Mock data for employees
    const mockEmployees = [
      {
        id: 1,
        empCode: 'EMP001',
        name: 'John Doe',
        email: 'john@jainimpex.com',
        mobile: '9876543210',
        role: 'Admin',
        appAccess: ['CRM', 'Dealer App'],
        attendanceType: 'Daily',
        salaryType: 'Fixed',
        status: 'Active',
        joiningDate: '2023-01-15',
        photo: 'https://i.pravatar.cc/40?img=1',
        address: '123 Main St, Cityville',
        department: 'IT',
        salary: '$5000',
      },
      {
        id: 2,
        empCode: 'EMP002',
        name: 'Jane Smith',
        email: 'jane@jainimpex.com',
        mobile: '9876543211',
        role: 'Sales Executive',
        appAccess: ['Sales App'],
        attendanceType: 'Shift',
        salaryType: 'Fixed + Commission',
        status: 'Active',
        joiningDate: '2023-02-20',
        photo: 'https://i.pravatar.cc/40?img=2',
        address: '456 Elm St, Townsville',
        department: 'Sales',
        salary: '$4500 + Commission',
      },
      {
        id: 3,
        empCode: 'EMP003',
        name: 'Robert Johnson',
        email: 'robert@jainimpex.com',
        mobile: '9876543212',
        role: 'Delivery Executive',
        appAccess: ['Delivery App'],
        attendanceType: 'Flexible',
        salaryType: 'Commission',
        status: 'Inactive',
        joiningDate: '2023-03-10',
        photo: 'https://i.pravatar.cc/40?img=3',
        address: '789 Oak St, Villagetown',
        department: 'Logistics',
        salary: 'Commission based',
      },
    ];
    setEmployees(mockEmployees);
  }, []);

  // Calculate dashboard stats whenever employees change
  useEffect(() => {
    const total = employees.length;
    const active = employees.filter(emp => emp.status === 'Active').length;
    const inactive = total - active;
    
    const byRole = {};
    employees.forEach(emp => {
      byRole[emp.role] = (byRole[emp.role] || 0) + 1;
    });
    
    setDashboardStats({ total, active, inactive, byRole });
  }, [employees]);

  // Columns for DataGrid
  const columns = [
    {
      field: 'photo',
      headerName: 'Photo',
      width: 70,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <Avatar
          src={params.value || 'https://via.placeholder.com/40'}
          alt={params.row.name}
          sx={{ width: 40, height: 40 }}
        />
      ),
    },
    { field: 'empCode', headerName: 'Employee Code', width: 140 },
    { field: 'name', headerName: 'Name', width: 180 },
    { field: 'email', headerName: 'Email', width: 230 },
    { field: 'mobile', headerName: 'Mobile', width: 140 },
    { field: 'role', headerName: 'Role', width: 160 },
    { 
      field: 'status', 
      headerName: 'Status', 
      width: 120,
      renderCell: (params) => (
        <Box
          sx={{
            color: params.value === 'Active' ? 'success.main' : 'error.main',
            fontWeight: 'bold',
          }}
        >
          {params.value}
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 180,
      sortable: false,
      filterable: false,
      renderCell: (params) => {
        const emp = params.row;
        return (
          <>
            <Tooltip title="View Details">
              <IconButton
                color="info"
                onClick={() => {
                  setCurrentEmployee(emp);
                  setOpenViewDialog(true);
                }}
              >
                <Visibility />
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit">
              <IconButton
                color="primary"
                onClick={() => {
                  setCurrentEmployee(emp);
                  setIsEditMode(true);
                  setOpenFormDialog(true);
                }}
              >
                <Edit />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton
                color="error"
                onClick={() => {
                  setEmployees((prev) => prev.filter((e) => e.id !== emp.id));
                  setSnackbar({ open: true, message: 'Employee deleted successfully', severity: 'success' });
                }}
              >
                <Delete />
              </IconButton>
            </Tooltip>
          </>
        );
      },
    },
  ];

  // Search filtering employees by name/email/mobile
  const filteredEmployees = employees.filter((emp) =>
    [emp.name, emp.email, emp.mobile, emp.empCode, emp.role].some((field) =>
      field && field.toString().toLowerCase().includes(searchText.toLowerCase())
    )
  );

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentEmployee((prev) => ({ ...prev, [name]: value }));
  };

  const handleAppAccessChange = (e) => {
    const { value } = e.target;
    setCurrentEmployee((prev) => ({
      ...prev,
      appAccess: typeof value === 'string' ? value.split(',') : value,
    }));
  };

  const handleAddNewEmployee = () => {
    setCurrentEmployee({
      empCode: '',
      name: '',
      email: '',
      mobile: '',
      role: '',
      appAccess: [],
      attendanceType: '',
      salaryType: '',
      status: 'Active',
      joiningDate: new Date().toISOString().split('T')[0],
      photo: '',
      address: '',
      department: '',
      salary: '',
    });
    setIsEditMode(false);
    setOpenFormDialog(true);
  };

  // Form submit handler for add/edit
  const handleFormSubmit = () => {
    if (!currentEmployee.empCode || !currentEmployee.name || !currentEmployee.email || !currentEmployee.role) {
      setSnackbar({ open: true, message: 'Please fill required fields', severity: 'error' });
      return;
    }

    if (isEditMode) {
      setEmployees((prev) =>
        prev.map((emp) => (emp.id === currentEmployee.id ? currentEmployee : emp))
      );
      setSnackbar({ open: true, message: 'Employee updated successfully', severity: 'success' });
    } else {
      const newEmp = { ...currentEmployee, id: employees.length + 1 };
      setEmployees((prev) => [...prev, newEmp]);
      setSnackbar({ open: true, message: 'Employee added successfully', severity: 'success' });
    }
    setOpenFormDialog(false);
  };

  const handleCloseSnackbar = () => setSnackbar((prev) => ({ ...prev, open: false }));

  // Print details from view modal
  const handlePrint = () => {
    if (!currentEmployee) return;
    const content = `
      <html>
        <head>
          <title>Employee Details - ${currentEmployee.name}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h2 { color: #1976d2; }
            .detail-row { margin-bottom: 10px; }
            .label { font-weight: bold; display: inline-block; width: 150px; }
          </style>
        </head>
        <body>
          <h2>Employee Details</h2>
          <div class="detail-row"><span class="label">Employee Code:</span> ${currentEmployee.empCode}</div>
          <div class="detail-row"><span class="label">Name:</span> ${currentEmployee.name}</div>
          <div class="detail-row"><span class="label">Email:</span> ${currentEmployee.email}</div>
          <div class="detail-row"><span class="label">Mobile:</span> ${currentEmployee.mobile}</div>
          <div class="detail-row"><span class="label">Role:</span> ${currentEmployee.role}</div>
          <div class="detail-row"><span class="label">App Access:</span> ${currentEmployee.appAccess.join(', ')}</div>
          <div class="detail-row"><span class="label">Attendance Type:</span> ${currentEmployee.attendanceType}</div>
          <div class="detail-row"><span class="label">Salary Type:</span> ${currentEmployee.salaryType}</div>
          <div class="detail-row"><span class="label">Status:</span> ${currentEmployee.status}</div>
          <div class="detail-row"><span class="label">Joining Date:</span> ${currentEmployee.joiningDate}</div>
          <div class="detail-row"><span class="label">Address:</span> ${currentEmployee.address}</div>
          <div class="detail-row"><span class="label">Department:</span> ${currentEmployee.department}</div>
          <div class="detail-row"><span class="label">Salary:</span> ${currentEmployee.salary}</div>
        </body>
      </html>
    `;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(content);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  // Toolbar with search, filter, export
  const CustomToolbar = () => (
    <GridToolbarContainer sx={{ p: 2, gap: 1 }}>
      <TextField
        variant="outlined"
        size="small"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        placeholder="Search by Name, Email, Mobile, Code, Role"
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Search />
            </InputAdornment>
          ),
        }}
        sx={{ width: 350 }}
      />
      <Box sx={{ flexGrow: 1 }} />
      <GridToolbarFilterButton />
      <GridToolbarExport />
    </GridToolbarContainer>
  );

  return (
    <Box sx={{ p: 3 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" fontWeight="bold" color="primary">
          Employee Management
        </Typography>
        <Button variant="contained" startIcon={<Add />} onClick={handleAddNewEmployee} size="large">
          Add Employee
        </Button>
      </Box>

      {/* Dashboard Stats */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent sx={{ display: 'flex', alignItems: 'center' }}>
              <Box sx={{ 
                bgcolor: 'primary.main', 
                color: 'white', 
                p: 2, 
                borderRadius: 2,
                mr: 2
              }}>
                <Group fontSize="large" />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight="bold">
                  {dashboardStats.total}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Total Employees
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent sx={{ display: 'flex', alignItems: 'center' }}>
              <Box sx={{ 
                bgcolor: 'success.main', 
                color: 'white', 
                p: 2, 
                borderRadius: 2,
                mr: 2
              }}>
                <Person fontSize="large" />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight="bold">
                  {dashboardStats.active}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Active Employees
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent sx={{ display: 'flex', alignItems: 'center' }}>
              <Box sx={{ 
                bgcolor: 'error.main', 
                color: 'white', 
                p: 2, 
                borderRadius: 2,
                mr: 2
              }}>
                <PersonOff fontSize="large" />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight="bold">
                  {dashboardStats.inactive}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Inactive Employees
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card elevation={3}>
            <CardContent sx={{ display: 'flex', alignItems: 'center' }}>
              <Box sx={{ 
                bgcolor: 'warning.main', 
                color: 'white', 
                p: 2, 
                borderRadius: 2,
                mr: 2
              }}>
                <Work fontSize="large" />
              </Box>
              <Box>
                <Typography variant="h6" fontWeight="bold">
                  {Object.keys(dashboardStats.byRole).length}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Different Roles
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Employee Table */}
      <Paper elevation={2} sx={{ p: 2, borderRadius: 2 }}>
        <Typography variant="h6" gutterBottom>
          Employee Directory
        </Typography>
        <Box sx={{ height: 600, width: '100%' }}>
          <DataGrid
            rows={filteredEmployees}
            columns={columns}
            pageSize={10}
            rowsPerPageOptions={[10, 25, 50]}
            components={{ Toolbar: CustomToolbar }}
            disableSelectionOnClick
            sx={{
              border: 'none',
              '& .MuiDataGrid-cell:hover': {
                backgroundColor: 'primary.light',
                color: 'white',
              },
            }}
          />
        </Box>
      </Paper>

      {/* Add/Edit Employee Form Dialog */}
      <Dialog open={openFormDialog} onClose={() => setOpenFormDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ m: 0, p: 2, bgcolor: 'primary.main', color: 'white' }}>
          {isEditMode ? 'Edit Employee' : 'Add New Employee'}
          <IconButton
            onClick={() => setOpenFormDialog(false)}
            sx={{ position: 'absolute', right: 8, top: 8, color: 'white' }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ pt: 2 }}>
          <Box display="grid" gridTemplateColumns="repeat(2, 1fr)" gap={2}>
            <TextField
              label="Employee Code*"
              name="empCode"
              value={currentEmployee?.empCode || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
            <TextField
              label="Full Name*"
              name="name"
              value={currentEmployee?.name || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
            <TextField
              label="Email*"
              name="email"
              type="email"
              value={currentEmployee?.email || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
            <TextField
              label="Mobile*"
              name="mobile"
              value={currentEmployee?.mobile || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
            <FormControl fullWidth margin="normal">
              <InputLabel>Role*</InputLabel>
              <Select
                name="role"
                value={currentEmployee?.role || ''}
                onChange={handleInputChange}
                label="Role*"
              >
                {roles.map((role) => (
                  <MenuItem key={role} value={role}>
                    {role}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth margin="normal">
              <InputLabel>App Access</InputLabel>
              <Select
                name="appAccess"
                multiple
                value={currentEmployee?.appAccess || []}
                onChange={handleAppAccessChange}
                label="App Access"
                renderValue={(selected) => selected.join(', ')}
              >
                <MenuItem value="CRM">CRM System</MenuItem>
                <MenuItem value="Dealer App">Dealer App</MenuItem>
                <MenuItem value="Sales App">Sales Executive App</MenuItem>
                <MenuItem value="Delivery App">Delivery Executive App</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth margin="normal">
              <InputLabel>Attendance Type</InputLabel>
              <Select
                name="attendanceType"
                value={currentEmployee?.attendanceType || ''}
                onChange={handleInputChange}
                label="Attendance Type"
              >
                {attendanceTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth margin="normal">
              <InputLabel>Salary Type</InputLabel>
              <Select
                name="salaryType"
                value={currentEmployee?.salaryType || ''}
                onChange={handleInputChange}
                label="Salary Type"
              >
                {salaryTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth margin="normal">
              <InputLabel>Status</InputLabel>
              <Select
                name="status"
                value={currentEmployee?.status || 'Active'}
                onChange={handleInputChange}
                label="Status"
              >
                <MenuItem value="Active">Active</MenuItem>
                <MenuItem value="Inactive">Inactive</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Joining Date"
              name="joiningDate"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={currentEmployee?.joiningDate || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
            <TextField
              label="Photo URL"
              name="photo"
              value={currentEmployee?.photo || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
              helperText="Enter URL for employee photo"
            />
            <TextField
              label="Address"
              name="address"
              value={currentEmployee?.address || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
              multiline
              rows={2}
            />
            <TextField
              label="Department"
              name="department"
              value={currentEmployee?.department || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
            <TextField
              label="Salary"
              name="salary"
              value={currentEmployee?.salary || ''}
              onChange={handleInputChange}
              fullWidth
              margin="normal"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenFormDialog(false)}>Cancel</Button>
          <Button onClick={handleFormSubmit} variant="contained" color="primary">
            {isEditMode ? 'Update' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* View Employee Details Dialog */}
      <Dialog open={openViewDialog} onClose={() => setOpenViewDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ m: 0, p: 2, bgcolor: 'primary.main', color: 'white' }}>
          Employee Details
          <IconButton
            aria-label="close"
            onClick={() => setOpenViewDialog(false)}
            sx={{ position: 'absolute', right: 8, top: 8, color: 'white' }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ pt: 3 }}>
          {currentEmployee && (
            <Box display="flex" flexDirection="column" gap={2}>
              <Box display="flex" alignItems="center" gap={2} mb={2}>
                <Avatar
                  src={currentEmployee.photo || 'https://via.placeholder.com/100'}
                  alt={currentEmployee.name}
                  sx={{ width: 80, height: 80 }}
                />
                <Box>
                  <Typography variant="h6" fontWeight="bold">
                    {currentEmployee.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {currentEmployee.empCode} • {currentEmployee.role}
                  </Typography>
                  <Typography 
                    variant="body2" 
                    color={currentEmployee.status === 'Active' ? 'success.main' : 'error.main'}
                    fontWeight="bold"
                  >
                    {currentEmployee.status}
                  </Typography>
                </Box>
              </Box>
              
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Email:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.email}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Mobile:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.mobile}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>App Access:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.appAccess.join(', ')}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Attendance Type:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.attendanceType}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Salary Type:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.salaryType}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Joining Date:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.joiningDate}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Department:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.department}</Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2"><strong>Salary:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.salary}</Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2"><strong>Address:</strong></Typography>
                  <Typography variant="body2">{currentEmployee.address}</Typography>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handlePrint} startIcon={<Print />} variant="contained" color="primary">
            Print
          </Button>
          <Button onClick={() => setOpenViewDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert severity={snackbar.severity} onClose={handleCloseSnackbar} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default EmployeeMaster;