import React, { useState, useEffect } from "react";
import { Plus, X, Edit, Trash2, Save } from "lucide-react";

const CategoryManager = ({
  showCategoryManager,
  setShowCategoryManager,
  categories,
  setCategories,
}) => {
  const [newCategory, setNewCategory] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);
  const [editValue, setEditValue] = useState("");

  const handleAddCategory = () => {
    if (newCategory.trim()) {
      const categoryExists = categories.some(
        (cat) => cat.toLowerCase() === newCategory.trim().toLowerCase()
      );

      if (!categoryExists) {
        setCategories([...categories, newCategory.trim()]);
        setNewCategory("");
      } else {
        alert("Category already exists!");
      }
    }
  };

  const handleEditCategory = (index) => {
    setEditingCategory(index);
    setEditValue(categories[index]);
  };

  const handleSaveEdit = (index) => {
    if (editValue.trim()) {
      const categoryExists = categories.some(
        (cat, i) =>
          i !== index && cat.toLowerCase() === editValue.trim().toLowerCase()
      );

      if (!categoryExists) {
        const updatedCategories = [...categories];
        updatedCategories[index] = editValue.trim();
        setCategories(updatedCategories);
        setEditingCategory(null);
        setEditValue("");
      } else {
        alert("Category already exists!");
      }
    }
  };

  const handleDeleteCategory = (index) => {
    if (window.confirm("Are you sure you want to delete this category?")) {
      const updatedCategories = categories.filter((_, i) => i !== index);
      setCategories(updatedCategories);
    }
  };

  if (!showCategoryManager) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-8 w-full max-w-2xl max-h-96 overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            Manage Categories
          </h2>
          <button
            onClick={() => setShowCategoryManager(false)}
            className="text-gray-500 hover:text-gray-700"
          >
            <X size={24} />
          </button>
        </div>

        <div className="mb-6">
          <div className="flex items-center space-x-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Add new category"
              onKeyPress={(e) => e.key === "Enter" && handleAddCategory()}
            />
            <button
              onClick={handleAddCategory}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
            >
              <Plus size={20} />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold text-gray-700">Existing Categories:</h3>
          {categories.length === 0 ? (
            <p className="text-gray-500">No categories added yet.</p>
          ) : (
            categories.map((category, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                {editingCategory === index ? (
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="flex-1 px-3 py-1 border border-gray-300 rounded-lg"
                    onKeyPress={(e) =>
                      e.key === "Enter" && handleSaveEdit(index)
                    }
                  />
                ) : (
                  <span className="flex-1 font-medium">{category}</span>
                )}
                <div className="flex space-x-2">
                  {editingCategory === index ? (
                    <button
                      onClick={() => handleSaveEdit(index)}
                      className="p-1 text-green-600 hover:bg-green-100 rounded-lg"
                    >
                      <Save size={16} />
                    </button>
                  ) : (
                    <button
                      onClick={() => handleEditCategory(index)}
                      className="p-1 text-blue-600 hover:bg-[#EF7F1B]/10 rounded-lg"
                    >
                      <Edit size={16} />
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteCategory(index)}
                    className="p-1 text-red-600 hover:bg-red-100 rounded-lg"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end mt-6">
          <button
            onClick={() => setShowCategoryManager(false)}
            className="px-6 py-2 bg-gray-600 text-white rounded-xl hover:bg-gray-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default CategoryManager;
