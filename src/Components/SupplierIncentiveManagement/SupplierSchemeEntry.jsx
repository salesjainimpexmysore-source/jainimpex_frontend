import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Snackbar,
  Alert,
  Grid
} from '@mui/material';
import { Add, Edit, Delete, Close } from '@mui/icons-material';

const SupplierSchemeEntry = () => {
  const [schemes, setSchemes] = useState([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [currentScheme, setCurrentScheme] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);

  // Fetch initial data
  useEffect(() => {
    // Mock data - replace with API calls
    const fetchData = async () => {
      try {
        // Fetch suppliers
        const mockSuppliers = [
          { id: 1, name: 'ABC Sanitary', code: 'SUP001' },
          { id: 2, name: 'XYZ Plumbing', code: 'SUP002' }
        ];
        setSuppliers(mockSuppliers);

        // Fetch products
        const mockProducts = [
          { id: 1, name: 'Faucet', code: 'PROD001' },
          { id: 2, name: 'Shower', code: 'PROD002' }
        ];
        setProducts(mockProducts);

        // Fetch existing schemes
        const mockSchemes = [
          {
            id: 1,
            supplier: 1,
            schemeType: 'Quantity',
            product: 1,
            minValue: 100,
            discountType: 'Percentage',
            discountValue: 5,
            startDate: '2023-01-01',
            endDate: '2023-12-31',
            status: 'Active'
          }
        ];
        setSchemes(mockSchemes);
      } catch (error) {
        showSnackbar('Failed to load data', 'error');
      }
    };

    fetchData();
  }, []);

  const handleAddNew = () => {
    setCurrentScheme({
      supplier: '',
      schemeType: 'Quantity',
      product: '',
      minValue: '',
      discountType: 'Percentage',
      discountValue: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      status: 'Active'
    });
    setIsEditMode(false);
    setOpenDialog(true);
  };

  const handleEdit = (scheme) => {
    setCurrentScheme(scheme);
    setIsEditMode(true);
    setOpenDialog(true);
  };

  const handleDelete = async (id) => {
    try {
      // await delete API call
      setSchemes(schemes.filter(scheme => scheme.id !== id));
      showSnackbar('Scheme deleted successfully', 'success');
    } catch (error) {
      showSnackbar('Failed to delete scheme', 'error');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentScheme(prev => ({ ...prev, [name]: value }));
  };

  const handleDateChange = (name, date) => {
    setCurrentScheme(prev => ({ ...prev, [name]: date.toISOString().split('T')[0] }));
  };

  const handleSubmit = async () => {
    try {
      // Validation
      if (!currentScheme.supplier || !currentScheme.product || !currentScheme.discountValue) {
        showSnackbar('Please fill all required fields', 'error');
        return;
      }

      if (isEditMode) {
        // await update API call
        setSchemes(schemes.map(scheme => scheme.id === currentScheme.id ? currentScheme : scheme));
        showSnackbar('Scheme updated successfully', 'success');
      } else {
        // await create API call
        const newScheme = { ...currentScheme, id: schemes.length + 1 };
        setSchemes([...schemes, newScheme]);
        showSnackbar('Scheme added successfully', 'success');
      }

      setOpenDialog(false);
    } catch (error) {
      showSnackbar('Operation failed', 'error');
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5">Supplier Scheme Management</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={handleAddNew}>
          Add New Scheme
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Supplier</TableCell>
              <TableCell>Scheme Type</TableCell>
              <TableCell>Product</TableCell>
              <TableCell>Min Value</TableCell>
              <TableCell>Discount</TableCell>
              <TableCell>Validity</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {schemes.map((scheme) => {
              const supplier = suppliers.find(s => s.id === scheme.supplier);
              const product = products.find(p => p.id === scheme.product);
              return (
                <TableRow key={scheme.id}>
                  <TableCell>{supplier?.name || 'N/A'}</TableCell>
                  <TableCell>{scheme.schemeType}</TableCell>
                  <TableCell>{product?.name || 'N/A'}</TableCell>
                  <TableCell>{scheme.minValue}</TableCell>
                  <TableCell>{scheme.discountValue} {scheme.discountType}</TableCell>
                  <TableCell>{scheme.startDate} to {scheme.endDate}</TableCell>
                  <TableCell>{scheme.status}</TableCell>
                  <TableCell>
                    <IconButton onClick={() => handleEdit(scheme)} color="primary">
                      <Edit />
                    </IconButton>
                    <IconButton onClick={() => handleDelete(scheme.id)} color="error">
                      <Delete />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Scheme Form Dialog */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {isEditMode ? 'Edit Scheme' : 'Add New Scheme'}
          <IconButton onClick={() => setOpenDialog(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>Supplier *</InputLabel>
                <Select
                  name="supplier"
                  value={currentScheme?.supplier || ''}
                  onChange={handleInputChange}
                  label="Supplier *"
                >
                  {suppliers.map(supplier => (
                    <MenuItem key={supplier.id} value={supplier.id}>
                      {supplier.name} ({supplier.code})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>Scheme Type *</InputLabel>
                <Select
                  name="schemeType"
                  value={currentScheme?.schemeType || ''}
                  onChange={handleInputChange}
                  label="Scheme Type *"
                >
                  <MenuItem value="Quantity">Quantity Based</MenuItem>
                  <MenuItem value="Value">Value Based</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>Product *</InputLabel>
                <Select
                  name="product"
                  value={currentScheme?.product || ''}
                  onChange={handleInputChange}
                  label="Product *"
                >
                  {products.map(product => (
                    <MenuItem key={product.id} value={product.id}>
                      {product.name} ({product.code})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label={`Min ${currentScheme?.schemeType === 'Quantity' ? 'Quantity' : 'Value'} *`}
                name="minValue"
                type="number"
                value={currentScheme?.minValue || ''}
                onChange={handleInputChange}
                fullWidth
                margin="normal"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth margin="normal">
                <InputLabel>Discount Type *</InputLabel>
                <Select
                  name="discountType"
                  value={currentScheme?.discountType || ''}
                  onChange={handleInputChange}
                  label="Discount Type *"
                >
                  <MenuItem value="Percentage">Percentage</MenuItem>
                  <MenuItem value="Fixed">Fixed Amount</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Discount Value *"
                name="discountValue"
                type="number"
                value={currentScheme?.discountValue || ''}
                onChange={handleInputChange}
                fullWidth
                margin="normal"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="Start Date"
                name="startDate"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={currentScheme?.startDate || ''}
                onChange={(e) => handleInputChange(e)}
                fullWidth
                margin="normal"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                label="End Date"
                name="endDate"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={currentScheme?.endDate || ''}
                onChange={(e) => handleInputChange(e)}
                fullWidth
                margin="normal"
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth margin="normal">
                <InputLabel>Status</InputLabel>
                <Select
                  name="status"
                  value={currentScheme?.status || 'Active'}
                  onChange={handleInputChange}
                  label="Status"
                >
                  <MenuItem value="Active">Active</MenuItem>
                  <MenuItem value="Inactive">Inactive</MenuItem>
                  <MenuItem value="Expired">Expired</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            {isEditMode ? 'Update' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default SupplierSchemeEntry;