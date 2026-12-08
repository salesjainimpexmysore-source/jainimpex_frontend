import { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  IconButton,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  Snackbar,
  Alert,
  Fade,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SaveIcon from "@mui/icons-material/Save";
import DeleteIcon from "@mui/icons-material/Delete";


const PurchaseEntryWithAutoCalc = () => {
  const [purchaseData, setPurchaseData] = useState({
    supplier: '',
    invoiceNo: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    items: [],
    totalAmount: 0,
    discountAmount: 0,
    netAmount: 0,
    schemeApplied: []
  });
  const [currentItem, setCurrentItem] = useState({
    product: '',
    quantity: 1,
    rate: 0,
    amount: 0,
    schemeDiscount: 0
  });
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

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
          { id: 1, name: 'Faucet', code: 'PROD001', rate: 1200 },
          { id: 2, name: 'Shower', code: 'PROD002', rate: 3500 }
        ];
        setProducts(mockProducts);

        // Fetch schemes
        const mockSchemes = [
          {
            id: 1,
            supplier: 1,
            product: 1,
            schemeType: 'Quantity',
            minValue: 10,
            discountType: 'Percentage',
            discountValue: 5,
            status: 'Active'
          },
          {
            id: 2,
            supplier: 1,
            product: 2,
            schemeType: 'Value',
            minValue: 10000,
            discountType: 'Percentage',
            discountValue: 7,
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

  const handleSupplierChange = (e) => {
    const supplierId = e.target.value;
    setPurchaseData(prev => ({
      ...prev,
      supplier: supplierId,
      items: [],
      schemeApplied: []
    }));
  };

  const handleProductChange = (e) => {
    const productId = e.target.value;
    const product = products.find(p => p.id === productId);
    setCurrentItem(prev => ({
      ...prev,
      product: productId,
      rate: product?.rate || 0,
      amount: (product?.rate || 0) * prev.quantity
    }));
  };

  const handleQuantityChange = (e) => {
    const quantity = parseFloat(e.target.value) || 0;
    setCurrentItem(prev => ({
      ...prev,
      quantity,
      amount: prev.rate * quantity
    }));
  };

  const addItem = () => {
    if (!currentItem.product || currentItem.quantity <= 0) {
      showSnackbar('Please select product and enter valid quantity', 'error');
      return;
    }

    // Check for applicable schemes
    const applicableSchemes = schemes.filter(scheme =>
      scheme.supplier === purchaseData.supplier &&
      scheme.product === currentItem.product &&
      scheme.status === 'Active' &&
      (scheme.schemeType === 'Quantity' ?
        currentItem.quantity >= scheme.minValue :
        currentItem.amount >= scheme.minValue)
    );

    // Calculate discount
    let discount = 0;
    if (applicableSchemes.length > 0) {
      const scheme = applicableSchemes[0]; // Taking first applicable scheme
      discount = scheme.discountType === 'Percentage' ?
        (currentItem.amount * scheme.discountValue / 100) :
        scheme.discountValue;
    }

    const newItem = {
      ...currentItem,
      schemeDiscount: discount,
      netAmount: currentItem.amount - discount
    };

    setPurchaseData(prev => ({
      ...prev,
      items: [...prev.items, newItem],
      totalAmount: prev.totalAmount + newItem.amount,
      discountAmount: prev.discountAmount + newItem.schemeDiscount,
      netAmount: prev.netAmount + newItem.netAmount,
      schemeApplied: [...prev.schemeApplied, ...applicableSchemes.map(s => s.id)]
    }));

    // Reset current item
    setCurrentItem({
      product: '',
      quantity: 1,
      rate: 0,
      amount: 0,
      schemeDiscount: 0
    });
  };

  const removeItem = (index) => {
    const itemToRemove = purchaseData.items[index];
    setPurchaseData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
      totalAmount: prev.totalAmount - itemToRemove.amount,
      discountAmount: prev.discountAmount - itemToRemove.schemeDiscount,
      netAmount: prev.netAmount - itemToRemove.netAmount
    }));
  };

  const handleSubmit = async () => {
    try {
      if (!purchaseData.supplier || purchaseData.items.length === 0) {
        showSnackbar('Please select supplier and add at least one item', 'error');
        return;
      }

      // Here you would make the API call to save the purchase
      console.log('Purchase data to save:', purchaseData);
      showSnackbar('Purchase saved successfully', 'success');

      // Reset form
      setPurchaseData({
        supplier: '',
        invoiceNo: '',
        invoiceDate: new Date().toISOString().split('T')[0],
        items: [],
        totalAmount: 0,
        discountAmount: 0,
        netAmount: 0,
        schemeApplied: []
      });
    } catch (error) {
      showSnackbar('Failed to save purchase', 'error');
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  return (
    <Box
      sx={{
        p: 4,
        minHeight: "100vh",
        background: "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
      }}
    >
      <Typography
        variant="h4"
        fontWeight="700"
        sx={{ color: "primary.main", mb: 3, letterSpacing: 0.2 }}
      >
        Purchase Entry
      </Typography>

      {/* Supplier & Invoice */}
      <Fade in timeout={300}>
        <Paper
          elevation={6}
          sx={{
            p: 3,
            mb: 4,
            borderRadius: 3,
            transition: "box-shadow .25s, transform .15s",
            "&:hover": { boxShadow: 10, transform: "translateY(-1px)" },
          }}
        >
          <Box sx={{ display: "inline-flex", alignItems: "center", mb: 2.5, gap: 1.5 }}>
            <Box sx={{ width: 6, height: 24, bgcolor: "primary.main", borderRadius: 2 }} />
            <Typography variant="h6" sx={{ color: "primary.main" }}>
              Supplier & Invoice
            </Typography>
          </Box>

          <Grid container spacing={3}>
            {/* Supplier */}
            <Grid item xs={12} md={6}>
              <TextField
                select
                label="Supplier *"
                fullWidth
                value={purchaseData.supplier}
                onChange={handleSupplierChange}
                SelectProps={{ displayEmpty: true }}
              >
                {suppliers.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>


            {/* Invoice No */}
            <Grid item xs={12} md={3}>
              <TextField
                label="Invoice No"
                fullWidth
                value={purchaseData.invoiceNo}
                onChange={(e) =>
                  setPurchaseData((p) => ({ ...p, invoiceNo: e.target.value }))
                }
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            {/* Invoice Date */}
            <Grid item xs={12} md={3}>
              <TextField
                label="Invoice Date"
                type="date"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={purchaseData.invoiceDate}
                onChange={(e) =>
                  setPurchaseData((p) => ({ ...p, invoiceDate: e.target.value }))
                }
              />
            </Grid>
          </Grid>
        </Paper>
      </Fade>

      {/* Add Items */}
      <Fade in timeout={400}>
        <Paper
          elevation={6}
          sx={{
            p: 3,
            mb: 4,
            borderRadius: 3,
            transition: "box-shadow .25s, transform .15s",
            "&:hover": { boxShadow: 10, transform: "translateY(-1px)" },
          }}
        >
          <Box sx={{ display: "inline-flex", alignItems: "center", mb: 2.5, gap: 1.5 }}>
            <Box sx={{ width: 6, height: 24, bgcolor: "primary.main", borderRadius: 2 }} />
            <Typography variant="h6" sx={{ color: "primary.main" }}>
              Add Items
            </Typography>
          </Box>

          <Grid container spacing={2} alignItems="flex-end">
            {/* Product */}
            <Grid item xs={12} md={4}>
              <TextField
                select
                label="Product"
                fullWidth
                value={currentItem.product}
                onChange={handleProductChange}
                SelectProps={{ displayEmpty: true }}
              >
                {products.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </MenuItem>
                ))}
              </TextField>
            </Grid>


            {/* Quantity */}
            <Grid item xs={6} md={2}>
              <TextField
                label="Quantity"
                type="number"
                fullWidth
                value={currentItem.quantity}
                onChange={handleQuantityChange}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            {/* Rate (disabled) */}
            <Grid item xs={6} md={2}>
              <TextField
                label="Rate"
                type="number"
                fullWidth
                value={currentItem.rate}
                disabled
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            {/* Amount */}
            <Grid item xs={6} md={2}>
              <TextField
                label="Amount"
                type="number"
                fullWidth
                value={currentItem.amount}
                disabled
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            {/* Add Button */}
            <Grid item xs={6} md={2}>
              <Button
                variant="contained"
                onClick={addItem}
                fullWidth
                startIcon={<AddIcon />}
                sx={{
                  py: 1.4,
                  borderRadius: 2,
                  textTransform: "none",
                  background:
                    "linear-gradient(135deg, rgba(25,118,210,1) 0%, rgba(25,118,210,0.85) 100%)",
                  boxShadow: 4,
                  "&:hover": { boxShadow: 8, filter: "brightness(0.98)" },
                }}
                disableElevation
              >
                Add Item
              </Button>
            </Grid>
          </Grid>
        </Paper>
      </Fade>

      {/* Items Table */}
      {purchaseData.items.length > 0 && (
        <Fade in timeout={500}>
          <Paper
            elevation={6}
            sx={{
              p: 3,
              borderRadius: 3,
              transition: "box-shadow .25s, transform .15s",
              "&:hover": { boxShadow: 10, transform: "translateY(-1px)" },
            }}
          >
            <TableContainer>
              <Table>
                <TableHead sx={{ bgcolor: "grey.100" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Product</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      Qty
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      Rate
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      Amount
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      Discount
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      Net
                    </TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {purchaseData.items.map((item, i) => {
                    const product = products.find((p) => p.id === item.product);
                    return (
                      <TableRow
                        key={i}
                        hover
                        sx={{
                          "&:nth-of-type(odd)": { bgcolor: "grey.50" },
                          transition: "background-color .2s",
                          "&:hover": { bgcolor: "grey.100" },
                        }}
                      >
                        <TableCell>{product?.name || "N/A"}</TableCell>
                        <TableCell align="right">{item.quantity}</TableCell>
                        <TableCell align="right">
                          {Number(item.rate ?? 0).toFixed(2)}
                        </TableCell>
                        <TableCell align="right">
                          {Number(item.amount ?? 0).toFixed(2)}
                        </TableCell>
                        <TableCell align="right" sx={{ color: "success.main" }}>
                          {Number(item.schemeDiscount ?? 0).toFixed(2)}
                        </TableCell>
                        <TableCell align="right">
                          {Number(item.netAmount ?? 0).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <IconButton onClick={() => removeItem(i)} color="error">
                            <DeleteIcon />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  <TableRow>
                    <TableCell colSpan={3} align="right">
                      <strong>Total</strong>
                    </TableCell>
                    <TableCell align="right">
                      <strong>{Number(purchaseData.totalAmount ?? 0).toFixed(2)}</strong>
                    </TableCell>
                    <TableCell align="right" sx={{ color: "success.main" }}>
                      <strong>
                        {Number(purchaseData.discountAmount ?? 0).toFixed(2)}
                      </strong>
                    </TableCell>
                    <TableCell align="right">
                      <strong>{Number(purchaseData.netAmount ?? 0).toFixed(2)}</strong>
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ mt: 3, textAlign: "right" }}>
              <Button
                variant="contained"
                color="success"
                size="large"
                startIcon={<SaveIcon />}
                onClick={handleSubmit}
                sx={{
                  px: 4,
                  py: 1.5,
                  borderRadius: 2,
                  textTransform: "none",
                  boxShadow: 4,
                  "&:hover": { boxShadow: 8 },
                }}
                disableElevation
              >
                Save Purchase
              </Button>
            </Box>
          </Paper>
        </Fade>
      )}

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );



};

export default PurchaseEntryWithAutoCalc;