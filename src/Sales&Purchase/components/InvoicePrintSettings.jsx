import { useState, useEffect } from 'react';
import { Settings, Save, X, Download, Upload, Check } from 'lucide-react';
import apiService from '../../services/api';

const InvoicePrintSettings = ({ 
  settings, 
  onSettingsChange, 
  onClose,
  showTemplateSelector = true 
}) => {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('columns');

  // Load templates
  useEffect(() => {
    if (showTemplateSelector) {
      loadTemplates();
    }
  }, [showTemplateSelector]);

  const loadTemplates = async () => {
    try {
      const response = await apiService.getInvoicePrintTemplates();
      if (response.success) {
        setTemplates(response.templates || []);
      }
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  };

  const handleToggle = (field) => {
    onSettingsChange({
      ...settings,
      [field]: !settings[field]
    });
  };

  const handleSelectChange = (field, value) => {
    onSettingsChange({
      ...settings,
      [field]: value
    });
  };

  const handleLoadTemplate = async (templateId) => {
    try {
      const template = templates.find(t => t._id === templateId);
      if (template) {
        onSettingsChange(template.settings);
        setSelectedTemplate(template);
      }
    } catch (error) {
      console.error('Error loading template:', error);
      alert('Failed to load template');
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateName.trim()) {
      alert('Please enter a template name');
      return;
    }

    try {
      setLoading(true);
      const response = await apiService.createInvoicePrintTemplate({
        name: templateName,
        description: templateDescription,
        settings: settings,
        isDefault: false
      });

      if (response.success) {
        alert('Template saved successfully!');
        setShowSaveModal(false);
        setTemplateName('');
        setTemplateDescription('');
        loadTemplates();
      }
    } catch (error) {
      console.error('Error saving template:', error);
      alert('Failed to save template');
    } finally {
      setLoading(false);
    }
  };

  const handleResetToDefault = () => {
    const defaultSettings = {
      showSerialNumber: true,
      showProductCode: true,
      showProductName: true,
      showDescription: false,
      showHSNCode: true,
      showCategory: false,
      showSubcategory: false,
      showBrand: false,
      showUnit: true,
      showAlternateUnit: false,
      showQuantity: true,
      showRate: true,
      showAmount: true,
      showDiscount: true,
      showGST: true,
      showTotal: true,
      showProductType: false,
      showSalesType: false,
      showCompanyLogo: true,
      showCompanyDetails: true,
      showInvoiceNumber: true,
      showInvoiceDate: true,
      showDueDate: true,
      showCustomerInfo: true,
      showCustomerGST: true,
      showBankDetails: true,
      showTermsAndConditions: true,
      showSignature: true,
      showPointsEarned: true,
      showSchemes: true,
      fontSize: 'medium',
      orientation: 'portrait',
      showProductImages: false,
      compactMode: false
    };
    onSettingsChange(defaultSettings);
    setSelectedTemplate(null);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center">
            <Settings className="mr-3 text-blue-600" size={24} />
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Invoice Print Settings</h2>
              <p className="text-sm text-gray-600 mt-1">Customize what appears on your printed invoice</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Template Selector */}
        {showTemplateSelector && (
          <div className="p-4 bg-gray-50 border-b border-gray-200">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Load Template
                </label>
                <select
                  value={selectedTemplate?._id || ''}
                  onChange={(e) => handleLoadTemplate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Select a template...</option>
                  {templates.map(template => (
                    <option key={template._id} value={template._id}>
                      {template.name} {template.isDefault && '(Default)'}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => setShowSaveModal(true)}
                className="mt-6 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center"
              >
                <Save size={16} className="mr-2" />
                Save as Template
              </button>
              <button
                onClick={handleResetToDefault}
                className="mt-6 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                Reset to Default
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-gray-200 px-6">
          <button
            onClick={() => setActiveTab('columns')}
            className={`px-4 py-3 font-medium transition-colors ${
              activeTab === 'columns'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Product Columns
          </button>
          <button
            onClick={() => setActiveTab('sections')}
            className={`px-4 py-3 font-medium transition-colors ${
              activeTab === 'sections'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Invoice Sections
          </button>
          <button
            onClick={() => setActiveTab('layout')}
            className={`px-4 py-3 font-medium transition-colors ${
              activeTab === 'layout'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Layout Options
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Product Columns Tab */}
          {activeTab === 'columns' && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <CheckboxField
                label="Serial Number"
                checked={settings.showSerialNumber}
                onChange={() => handleToggle('showSerialNumber')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Product Code"
                checked={settings.showProductCode}
                onChange={() => handleToggle('showProductCode')}
              />
              <CheckboxField
                label="Product Name"
                checked={settings.showProductName}
                onChange={() => handleToggle('showProductName')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Description"
                checked={settings.showDescription}
                onChange={() => handleToggle('showDescription')}
              />
              <CheckboxField
                label="HSN Code"
                checked={settings.showHSNCode}
                onChange={() => handleToggle('showHSNCode')}
              />
              <CheckboxField
                label="Category"
                checked={settings.showCategory}
                onChange={() => handleToggle('showCategory')}
              />
              <CheckboxField
                label="Subcategory"
                checked={settings.showSubcategory}
                onChange={() => handleToggle('showSubcategory')}
              />
              <CheckboxField
                label="Brand"
                checked={settings.showBrand}
                onChange={() => handleToggle('showBrand')}
              />
              <CheckboxField
                label="Unit"
                checked={settings.showUnit}
                onChange={() => handleToggle('showUnit')}
              />
              <CheckboxField
                label="Alternate Unit"
                checked={settings.showAlternateUnit}
                onChange={() => handleToggle('showAlternateUnit')}
              />
              <CheckboxField
                label="Quantity"
                checked={settings.showQuantity}
                onChange={() => handleToggle('showQuantity')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Rate"
                checked={settings.showRate}
                onChange={() => handleToggle('showRate')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Amount"
                checked={settings.showAmount}
                onChange={() => handleToggle('showAmount')}
              />
              <CheckboxField
                label="Discount"
                checked={settings.showDiscount}
                onChange={() => handleToggle('showDiscount')}
              />
              <CheckboxField
                label="GST %"
                checked={settings.showGST}
                onChange={() => handleToggle('showGST')}
              />
              <CheckboxField
                label="Total"
                checked={settings.showTotal}
                onChange={() => handleToggle('showTotal')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Product Type"
                checked={settings.showProductType}
                onChange={() => handleToggle('showProductType')}
              />
              <CheckboxField
                label="Sales Type"
                checked={settings.showSalesType}
                onChange={() => handleToggle('showSalesType')}
              />
            </div>
          )}

          {/* Invoice Sections Tab */}
          {activeTab === 'sections' && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <CheckboxField
                label="Company Logo"
                checked={settings.showCompanyLogo}
                onChange={() => handleToggle('showCompanyLogo')}
              />
              <CheckboxField
                label="Company Details"
                checked={settings.showCompanyDetails}
                onChange={() => handleToggle('showCompanyDetails')}
              />
              <CheckboxField
                label="Invoice Number"
                checked={settings.showInvoiceNumber}
                onChange={() => handleToggle('showInvoiceNumber')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Invoice Date"
                checked={settings.showInvoiceDate}
                onChange={() => handleToggle('showInvoiceDate')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Due Date"
                checked={settings.showDueDate}
                onChange={() => handleToggle('showDueDate')}
              />
              <CheckboxField
                label="Customer Info"
                checked={settings.showCustomerInfo}
                onChange={() => handleToggle('showCustomerInfo')}
                disabled={true}
                tooltip="Always visible"
              />
              <CheckboxField
                label="Customer GST"
                checked={settings.showCustomerGST}
                onChange={() => handleToggle('showCustomerGST')}
              />
              <CheckboxField
                label="Bank Details"
                checked={settings.showBankDetails}
                onChange={() => handleToggle('showBankDetails')}
              />
              <CheckboxField
                label="Terms & Conditions"
                checked={settings.showTermsAndConditions}
                onChange={() => handleToggle('showTermsAndConditions')}
              />
              <CheckboxField
                label="Signature Section"
                checked={settings.showSignature}
                onChange={() => handleToggle('showSignature')}
              />
              <CheckboxField
                label="Points Earned"
                checked={settings.showPointsEarned}
                onChange={() => handleToggle('showPointsEarned')}
              />
              <CheckboxField
                label="Applied Schemes"
                checked={settings.showSchemes}
                onChange={() => handleToggle('showSchemes')}
              />
            </div>
          )}

          {/* Layout Options Tab */}
          {activeTab === 'layout' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Font Size
                </label>
                <select
                  value={settings.fontSize}
                  onChange={(e) => handleSelectChange('fontSize', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Page Orientation
                </label>
                <select
                  value={settings.orientation}
                  onChange={(e) => handleSelectChange('orientation', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </div>

              <CheckboxField
                label="Show Product Images"
                checked={settings.showProductImages}
                onChange={() => handleToggle('showProductImages')}
              />

              <CheckboxField
                label="Compact Mode (Reduced spacing)"
                checked={settings.compactMode}
                onChange={() => handleToggle('compactMode')}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      {/* Save Template Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Save as Template</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Template Name *
                </label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g., My Custom Invoice"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={templateDescription}
                  onChange={(e) => setTemplateDescription(e.target.value)}
                  placeholder="Brief description of this template..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowSaveModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTemplate}
                disabled={loading || !templateName.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} className="mr-2" />
                    Save Template
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Checkbox Field Component
const CheckboxField = ({ label, checked, onChange, disabled = false, tooltip = '' }) => {
  return (
    <label className={`flex items-center space-x-3 p-3 rounded-lg border-2 transition-all cursor-pointer ${
      checked 
        ? 'border-blue-500 bg-blue-50' 
        : 'border-gray-200 hover:border-gray-300'
    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
      />
      <div className="flex-1">
        <span className="text-sm font-medium text-gray-900">{label}</span>
        {tooltip && (
          <span className="block text-xs text-gray-500 mt-0.5">{tooltip}</span>
        )}
      </div>
      {checked && !disabled && (
        <Check size={16} className="text-blue-600" />
      )}
    </label>
  );
};

export default InvoicePrintSettings;
