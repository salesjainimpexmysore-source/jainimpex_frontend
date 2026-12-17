import React, { useState, useEffect, useRef } from "react";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";
import RefreshButton from "../RefreshButton";
import { 
  Table, 
  Button, 
  Modal, 
  Form, 
  Input, 
  Select, 
  Card, 
  Tag,
  Space,
  message,
  Popconfirm,
  Row,
  Col,
  Divider,
  Switch
} from "antd";
import { 
  PlusOutlined, 
  EditOutlined, 
  DeleteOutlined, 
  EyeOutlined,
  SearchOutlined,
  ReloadOutlined
} from "@ant-design/icons";
import apiService from "../../services/api";

const { Option } = Select;
const { TextArea } = Input;

const WarehouseMaster = () => {
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [regions, setRegions] = useState([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isViewModalVisible, setIsViewModalVisible] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState(null);
  const [searchText, setSearchText] = useState("");
  const searchInputRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [form] = Form.useForm();

  useTallyShortcuts({
    onNew: () => {
      if (!isModalVisible && !isViewModalVisible) {
        handleAddNew();
      }
    },
    onSave: () => {
      if (!isModalVisible) return false;
      form.submit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select?.();
    },
    onRefresh: () => {
      fetchWarehouses();
    },
    onEscape: () => {
      if (isViewModalVisible) setIsViewModalVisible(false);
      else if (isModalVisible) setIsModalVisible(false);
    },
  });

  // Fetch warehouses
  const fetchWarehouses = async () => {
    setLoading(true);
    try {
      const response = await apiService.getWarehouses({
        search: searchText || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined
      });
      setWarehouses(response.data || []);
    } catch (error) {
      message.error("Failed to fetch warehouses");
      console.error("Error fetching warehouses:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch regions - UPDATED: Use response.regions instead of response.data
  const fetchRegions = async () => {
    try {
      const response = await apiService.getRegions();
      console.log("Regions API Response:", response);
      
      // Use response.regions as per your backend structure
      let regionsData = response.regions || [];
      
      setRegions(regionsData);
      
      if (regionsData.length === 0) {
        console.warn("No regions found in response");
      }
    } catch (error) {
      console.error("Error fetching regions:", error);
      message.error("Failed to fetch regions");
    }
  };

  useEffect(() => {
    fetchWarehouses();
    fetchRegions();
  }, []);

  const columns = [
    {
      title: 'Warehouse Code',
      dataIndex: 'code',
      key: 'code',
      width: 120,
      render: (code) => <strong className="text-blue-600">{code}</strong>
    },
    {
      title: 'Warehouse Name',
      dataIndex: 'name',
      key: 'name',
      width: 150,
    },
    {
      title: 'Manager Name',
      dataIndex: 'contact',
      key: 'managerName',
      width: 120,
      render: (contact) => contact?.managerName || 'N/A'
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
      render: (address) => (
        <div className="text-xs">
          <div>{address?.street}</div>
          <div>{address?.city}, {address?.state} - {address?.pincode}</div>
        </div>
      )
    },
    {
      title: 'Region',
      dataIndex: 'region',
      key: 'region',
      width: 100,
      render: (region) => region?.name || 'N/A'
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (status, record) => (
        <Space size={4} wrap>
          <Tag
            color={
              !status ? 'gray' :
              status === 'active' ? 'green' :
              status === 'inactive' ? 'red' : 'orange'
            }
          >
            {status ? status.toUpperCase() : 'N/A'}
          </Tag>
          {record.isDefault && <Tag color="blue">DEFAULT</Tag>}
        </Space>
      )
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space size="small">
          <Button 
            type="link" 
            icon={<EyeOutlined />} 
            onClick={() => handleView(record)}
            className="text-blue-500"
          />
          <Button 
            type="link" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
            className="text-orange-500"
          />
          <Popconfirm
            title="Delete Warehouse"
            description="Are you sure to delete this warehouse?"
            onConfirm={() => handleDelete(record._id)}
            okText="Yes"
            cancelText="No"
          >
            <Button 
              type="link" 
              icon={<DeleteOutlined />} 
              className="text-red-500"
            />
          </Popconfirm>
        </Space>
      )
    }
  ];

  // Handle form submission
  const handleSubmit = async (values) => {
    try {
      console.log("Form values:", values);
      
      // Prepare data for API
      const warehouseData = {
        code: values.code,
        name: values.name,
        region: values.region,
        status: values.status,
        managerName: values.managerName,
        phone: values.phone || "",
        email: values.email || "",
        street: values.street,
        city: values.city,
        state: values.state,
        pincode: values.pincode,
        country: values.country || "India",
        isDefault: Boolean(values.isDefault)
      };

      if (selectedWarehouse) {
        // Update warehouse
        await apiService.updateWarehouse(selectedWarehouse._id, warehouseData);
        message.success("Warehouse updated successfully");
      } else {
        // Create new warehouse
        await apiService.createWarehouse(warehouseData);
        message.success("Warehouse created successfully");
      }
      setIsModalVisible(false);
      setSelectedWarehouse(null);
      // Reset form after modal is closed
      setTimeout(() => {
        form.resetFields();
      }, 0);
      fetchWarehouses();
    } catch (error) {
      console.error("Error saving warehouse:", error);
      message.error(`Failed to save warehouse: ${error.message}`);
    }
  };

  // Handle edit
  const handleEdit = (warehouse) => {
    setSelectedWarehouse(warehouse);
    form.setFieldsValue({
      code: warehouse.code,
      name: warehouse.name,
      region: warehouse.region?._id,
      status: warehouse.status,
      managerName: warehouse.contact?.managerName,
      phone: warehouse.contact?.phone,
      email: warehouse.contact?.email,
      street: warehouse.address?.street,
      city: warehouse.address?.city,
      state: warehouse.address?.state,
      pincode: warehouse.address?.pincode,
      country: warehouse.address?.country || 'India',
      isDefault: Boolean(warehouse.isDefault)
    });
    setIsModalVisible(true);
  };

  const handleView = (warehouse) => {
    setSelectedWarehouse(warehouse);
    setIsViewModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await apiService.deleteWarehouse(id);
      message.success("Warehouse deleted successfully");
      fetchWarehouses();
    } catch (error) {
      message.error("Failed to delete warehouse");
      console.error("Error deleting warehouse:", error);
    }
  };

  const handleAddNew = () => {
    setSelectedWarehouse(null);
    setIsModalVisible(true);
    // Reset form after modal is visible
    setTimeout(() => {
      form.resetFields();
    }, 0);
  };

  const handleModalClose = () => {
    setIsModalVisible(false);
    setSelectedWarehouse(null);
    // Reset form after modal is closed
    setTimeout(() => {
      form.resetFields();
    }, 0);
  };

  const handleSearch = () => {
    fetchWarehouses();
  };

  const handleResetFilters = () => {
    setSearchText("");
    setStatusFilter("all");
    setTimeout(() => fetchWarehouses(), 100);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <Card 
        title={
          <div className="flex items-center justify-between">
            <span className="text-xl font-bold text-gray-800">Warehouse Management</span>
            <div className="flex items-center gap-2">
              <RefreshButton onClick={fetchWarehouses} refreshing={loading} />
              <Button 
                type="primary" 
                icon={<PlusOutlined />} 
                onClick={handleAddNew}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Add Warehouse
              </Button>
            </div>
          </div>
        }
        className="shadow-lg"
      >
        {/* Filters */}
        <div className="mb-6 p-4 bg-white rounded-lg border">
          <Row gutter={[16, 16]} align="middle">
            <Col xs={24} sm={8} md={6}>
              <Input
                ref={searchInputRef}
                placeholder="Search by code, name... (Ctrl+F)"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onPressEnter={handleSearch}
                prefix={<SearchOutlined />}
              />
            </Col>
            <Col xs={24} sm={8} md={4}>
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                className="w-full"
                placeholder="Status"
              >
                <Option value="all">All Status</Option>
                <Option value="active">Active</Option>
                <Option value="inactive">Inactive</Option>
                <Option value="maintenance">Maintenance</Option>
              </Select>
            </Col>
            <Col xs={24} sm={8} md={4}>
              <Space>
                <Button 
                  type="primary" 
                  onClick={handleSearch}
                  icon={<SearchOutlined />}
                >
                  Search
                </Button>
                <Button 
                  onClick={handleResetFilters}
                  icon={<ReloadOutlined />}
                >
                  Reset
                </Button>
              </Space>
            </Col>
          </Row>
        </div>

        {/* Warehouse Table */}
        <Table
          columns={columns}
          dataSource={warehouses}
          loading={loading}
          rowKey="_id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => 
              `Showing ${range[0]}-${range[1]} of ${total} warehouses`
          }}
          scroll={{ x: 800 }}
        />

        {/* Add/Edit Modal */}
        <Modal
          title={
            <span className="text-lg font-semibold">
              {selectedWarehouse ? "Edit Warehouse" : "Add New Warehouse"}
            </span>
          }
          open={isModalVisible}
          onCancel={handleModalClose}
          footer={null}
          width={700}
          destroyOnClose
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            className="mt-4"
            initialValues={{
              status: "active",
              country: "India"
            }}
          >
            <Row gutter={16}>
              {!selectedWarehouse && (
                <Col span={12}>
                  <Form.Item
                    label="Warehouse Code"
                    name="code"
                    rules={[
                      { required: true, message: 'Please enter warehouse code' }
                    ]}
                  >
                    <Input 
                      placeholder="Enter warehouse code" 
                      className="w-full"
                    />
                  </Form.Item>
                </Col>
              )}
              <Col span={selectedWarehouse ? 24 : 12}>
                <Form.Item
                  label="Warehouse Name"
                  name="name"
                  rules={[
                    { required: true, message: 'Please enter warehouse name' }
                  ]}
                >
                  <Input 
                    placeholder="Enter warehouse name" 
                    className="w-full"
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  label="Manager Name"
                  name="managerName"
                  rules={[
                    { required: true, message: 'Please enter manager name' }
                  ]}
                >
                  <Input 
                    placeholder="Enter manager name" 
                    className="w-full"
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  label="Region"
                  name="region"
                  rules={[
                    { required: true, message: 'Please select region' }
                  ]}
                >
                  <Select 
                    placeholder="Select region" 
                    className="w-full"
                    notFoundContent={
                      regions.length === 0 ? "No regions available. Please create regions first." : "No data"
                    }
                  >
                    {regions.map(region => (
                      <Option key={region._id} value={region._id}>
                        {region.name} {region.code ? `(${region.code})` : ''}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  label="Phone"
                  name="phone"
                >
                  <Input 
                    placeholder="Enter phone number" 
                    className="w-full"
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  label="Email"
                  name="email"
                >
                  <Input 
                    placeholder="Enter email address" 
                    type="email"
                    className="w-full"
                  />
                </Form.Item>
              </Col>
            </Row>

            <Divider orientation="left">Address Information</Divider>

            <Form.Item
              label="Street Address"
              name="street"
              rules={[
                { required: true, message: 'Please enter street address' }
              ]}
            >
              <TextArea 
                placeholder="Enter street address" 
                rows={2}
              />
            </Form.Item>

            <Row gutter={16}>
              <Col span={8}>
                <Form.Item
                  label="City"
                  name="city"
                  rules={[
                    { required: true, message: 'Please enter city' }
                  ]}
                >
                  <Input placeholder="Enter city" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item
                  label="State"
                  name="state"
                  rules={[
                    { required: true, message: 'Please enter state' }
                  ]}
                >
                  <Input placeholder="Enter state" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item
                  label="Pincode"
                  name="pincode"
                  rules={[
                    { required: true, message: 'Please enter pincode' }
                  ]}
                >
                  <Input placeholder="Enter pincode" />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              label="Country"
              name="country"
            >
              <Input disabled />
            </Form.Item>

            <Form.Item
              label="Status"
              name="status"
            >
              <Select className="w-full">
                <Option value="active">Active</Option>
                <Option value="inactive">Inactive</Option>
                <Option value="maintenance">Maintenance</Option>
              </Select>
            </Form.Item>

            <Form.Item
              label="Default Warehouse"
              name="isDefault"
              valuePropName="checked"
              extra="Automatically selected in Credit Notes & return forms (or when only 1 warehouse exists)."
            >
              <Switch checkedChildren="Default" unCheckedChildren="No" />
            </Form.Item>

            <Form.Item className="mb-0 text-right">
              <Space>
                <Button onClick={handleModalClose}>
                  Cancel
                </Button>
                <Button type="primary" htmlType="submit" className="bg-blue-600 hover:bg-blue-700">
                  {selectedWarehouse ? "Update Warehouse" : "Create Warehouse"}
                </Button>
              </Space>
            </Form.Item>
          </Form>
        </Modal>

        {/* View Modal */}
        <Modal
          title={
            <span className="text-lg font-semibold">
              Warehouse Details
            </span>
          }
          open={isViewModalVisible}
          onCancel={() => setIsViewModalVisible(false)}
          footer={[
            <Button 
              key="close" 
              onClick={() => setIsViewModalVisible(false)}
              type="primary"
            >
              Close
            </Button>
          ]}
          width={600}
        >
          {selectedWarehouse && (
            <div className="mt-4 space-y-4">
              <Row gutter={16}>
                <Col span={12}>
                  <div className="mb-3">
                    <label className="block text-sm font-medium text-gray-600">Warehouse Code</label>
                    <p className="text-lg font-semibold text-blue-600">{selectedWarehouse.code}</p>
                  </div>
                </Col>
                <Col span={12}>
                  <div className="mb-3">
                    <label className="block text-sm font-medium text-gray-600">Status</label>
                    <Tag 
                      color={
                        selectedWarehouse.status === 'active' ? 'green' : 
                        selectedWarehouse.status === 'inactive' ? 'red' : 'orange'
                      }
                    >
                      {selectedWarehouse.status?.toUpperCase() || 'N/A'}
                    </Tag>
                  </div>
                </Col>
              </Row>

              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-600">Warehouse Name</label>
                <p className="text-base">{selectedWarehouse.name}</p>
              </div>

              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-600">Manager Name</label>
                <p className="text-base">{selectedWarehouse.contact?.managerName || 'N/A'}</p>
              </div>

              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-600">Region</label>
                <p className="text-base">{selectedWarehouse.region?.name} {selectedWarehouse.region?.code ? `(${selectedWarehouse.region?.code})` : ''}</p>
              </div>

              <Divider orientation="left">Contact Information</Divider>

              <Row gutter={16}>
                <Col span={12}>
                  <div className="mb-3">
                    <label className="block text-sm font-medium text-gray-600">Phone</label>
                    <p className="text-base">{selectedWarehouse.contact?.phone || 'N/A'}</p>
                  </div>
                </Col>
                <Col span={12}>
                  <div className="mb-3">
                    <label className="block text-sm font-medium text-gray-600">Email</label>
                    <p className="text-base">{selectedWarehouse.contact?.email || 'N/A'}</p>
                  </div>
                </Col>
              </Row>

              <Divider orientation="left">Address Information</Divider>

              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-600">Complete Address</label>
                <p className="text-base">
                  {selectedWarehouse.address?.street}<br />
                  {selectedWarehouse.address?.city}, {selectedWarehouse.address?.state} - {selectedWarehouse.address?.pincode}<br />
                  {selectedWarehouse.address?.country}
                </p>
              </div>
            </div>
          )}
        </Modal>
      </Card>
    </div>
  );
};

export default WarehouseMaster;