import { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { Button, Input, Select, InputNumber, Space, Table } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';

const units = [
  { value: 'PCS', label: 'Pieces' },
  { value: 'BOX', label: 'Box' },
  { value: 'SET', label: 'Set' },
  { value: 'KG', label: 'Kilogram' },
  { value: 'M', label: 'Meter' },
];

const ProductMasterForm = ({ productData, onSubmit, onClose }) => {
  const [rateSlabs, setRateSlabs] = useState(
    productData?.rateSlabs || [
      { minQuantity: 1, maxQuantity: 10, rate: 0 }
    ]
  );

  const validationSchema = Yup.object().shape({
    productCode: Yup.string().required('Required'),
    hsnCode: Yup.string().required('Required'),
    description: Yup.string().required('Required'),
    unit: Yup.string().required('Required'),
    gstRate: Yup.number()
      .required('Required')
      .min(0, 'Must be 0 or more')
      .max(28, 'Must be 28 or less'),
  });

  const formik = useFormik({
    initialValues: {
      productCode: productData?.productCode || '',
      hsnCode: productData?.hsnCode || '',
      description: productData?.description || '',
      unit: productData?.unit || 'PCS',
      gstRate: productData?.gstRate || 18,
      isActive: productData?.isActive ?? true,
    },
    validationSchema,
    onSubmit: (values) => {
      onSubmit(values, rateSlabs);
    },
  });

  const handleRateSlabChange = (index, field, value) => {
    const updatedSlabs = [...rateSlabs];
    updatedSlabs[index][field] = value;
    setRateSlabs(updatedSlabs);
  };

  const addRateSlab = () => {
    setRateSlabs([
      ...rateSlabs,
      {
        minQuantity: rateSlabs[rateSlabs.length - 1].maxQuantity + 1,
        maxQuantity: rateSlabs[rateSlabs.length - 1].maxQuantity + 10,
        rate: 0,
      },
    ]);
  };

  const removeRateSlab = (index) => {
    setRateSlabs(rateSlabs.filter((_, i) => i !== index));
  };

  return (
    <form onSubmit={formik.handleSubmit}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {/* Product Code */}
        <div>
          <label className="block mb-1">Product Code *</label>
          <Input
            name="productCode"
            value={formik.values.productCode}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            disabled={!!productData}
          />
          {formik.touched.productCode && formik.errors.productCode && (
            <div className="text-red-500 text-sm">{formik.errors.productCode}</div>
          )}
        </div>

        {/* HSN Code */}
        <div>
          <label className="block mb-1">HSN Code *</label>
          <Input
            name="hsnCode"
            value={formik.values.hsnCode}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          />
          {formik.touched.hsnCode && formik.errors.hsnCode && (
            <div className="text-red-500 text-sm">{formik.errors.hsnCode}</div>
          )}
        </div>

        {/* Description */}
        <div className="md:col-span-2">
          <label className="block mb-1">Description *</label>
          <Input.TextArea
            name="description"
            rows={3}
            value={formik.values.description}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          />
          {formik.touched.description && formik.errors.description && (
            <div className="text-red-500 text-sm">{formik.errors.description}</div>
          )}
        </div>

        {/* Unit */}
        <div>
          <label className="block mb-1">Unit *</label>
          <Select
            style={{ width: '100%' }}
            name="unit"
            value={formik.values.unit}
            onChange={(value) => formik.setFieldValue('unit', value)}
            options={units}
          />
          {formik.touched.unit && formik.errors.unit && (
            <div className="text-red-500 text-sm">{formik.errors.unit}</div>
          )}
        </div>

        {/* GST Rate */}
        <div>
          <label className="block mb-1">GST Rate (%) *</label>
          <InputNumber
            style={{ width: '100%' }}
            name="gstRate"
            min={0}
            max={28}
            value={formik.values.gstRate}
            onChange={(value) => formik.setFieldValue('gstRate', value)}
            onBlur={formik.handleBlur}
          />
          {formik.touched.gstRate && formik.errors.gstRate && (
            <div className="text-red-500 text-sm">{formik.errors.gstRate}</div>
          )}
        </div>

        {/* Status */}
        <div>
          <label className="block mb-1">Status</label>
          <Select
            style={{ width: '100%' }}
            value={formik.values.isActive ? 'active' : 'inactive'}
            onChange={(value) => formik.setFieldValue('isActive', value === 'active')}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
      </div>

      {/* Rate Slabs Section */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2">Rate Slabs</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border">
            <thead>
              <tr>
                <th className="py-2 px-4 border">Min Qty</th>
                <th className="py-2 px-4 border">Max Qty (0 for unlimited)</th>
                <th className="py-2 px-4 border">Rate (₹)</th>
                <th className="py-2 px-4 border">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rateSlabs.map((slab, index) => (
                <tr key={index}>
                  <td className="py-2 px-4 border">
                    <InputNumber
                      min={1}
                      value={slab.minQuantity}
                      onChange={(value) => handleRateSlabChange(index, 'minQuantity', value)}
                    />
                  </td>
                  <td className="py-2 px-4 border">
                    <InputNumber
                      min={slab.minQuantity + 1}
                      value={slab.maxQuantity}
                      onChange={(value) => handleRateSlabChange(index, 'maxQuantity', value)}
                    />
                  </td>
                  <td className="py-2 px-4 border">
                    <InputNumber
                      min={0}
                      value={slab.rate}
                      onChange={(value) => handleRateSlabChange(index, 'rate', value)}
                    />
                  </td>
                  <td className="py-2 px-4 border">
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => removeRateSlab(index)}
                      disabled={rateSlabs.length === 1}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Button type="dashed" onClick={addRateSlab} className="mt-2">
          Add Rate Slab
        </Button>
      </div>

      {/* Form Actions */}
      <div className="flex justify-end space-x-2 mt-4">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="primary" htmlType="submit">
          {productData ? 'Update' : 'Save'}
        </Button>
      </div>
    </form>
  );
};

export default ProductMasterForm;