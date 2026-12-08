// Hardware & Plumbing Units for Product Master
export const PLUMBING_UNITS = [
  // Length/Distance Units
  { value: 'Meter', label: 'Meter (m)', category: 'Length', icon: 'ruler' },
  { value: 'Centimeter', label: 'Centimeter (cm)', category: 'Length', icon: 'ruler' },
  { value: 'Millimeter', label: 'Millimeter (mm)', category: 'Length', icon: 'ruler' },
  { value: 'Inch', label: 'Inch (in)', category: 'Length', icon: 'ruler' },
  { value: 'Feet', label: 'Feet (ft)', category: 'Length', icon: 'ruler' },
  
  // Individual Items
  { value: 'Piece', label: 'Piece (Pcs)', category: 'Count', icon: 'cube' },
  { value: 'Number', label: 'Number (Nos)', category: 'Count', icon: 'hash' },
  { value: 'Set', label: 'Set', category: 'Count', icon: 'layers' },
  { value: 'Pair', label: 'Pair', category: 'Count', icon: 'copy' },
  
  // Weight Units
  { value: 'Kilogram', label: 'Kilogram (kg)', category: 'Weight', icon: 'scale' },
  { value: 'Gram', label: 'Gram (g)', category: 'Weight', icon: 'scale' },
  { value: 'Ton', label: 'Ton (MT)', category: 'Weight', icon: 'scale' },
  
  // Volume/Capacity Units
  { value: 'Liter', label: 'Liter (L)', category: 'Volume', icon: 'beaker' },
  { value: 'Milliliter', label: 'Milliliter (ml)', category: 'Volume', icon: 'beaker' },
  { value: 'Gallon', label: 'Gallon (Gal)', category: 'Volume', icon: 'beaker' },
  
  // Area Units
  { value: 'Square Meter', label: 'Square Meter (sq.m)', category: 'Area', icon: 'square' },
  { value: 'Square Feet', label: 'Square Feet (sq.ft)', category: 'Area', icon: 'square' },
  
  // Packaging Units
  { value: 'Box', label: 'Box', category: 'Package', icon: 'package' },
  { value: 'Carton', label: 'Carton', category: 'Package', icon: 'package' },
  { value: 'Bundle', label: 'Bundle', category: 'Package', icon: 'layers' },
  { value: 'Roll', label: 'Roll', category: 'Package', icon: 'disc' },
  { value: 'Coil', label: 'Coil', category: 'Package', icon: 'disc' },
  { value: 'Packet', label: 'Packet', category: 'Package', icon: 'package' },
  { value: 'Bag', label: 'Bag', category: 'Package', icon: 'shopping-bag' },
  
  // Plumbing Specific Units
  { value: 'Joint', label: 'Joint', category: 'Plumbing', icon: 'link' },
  { value: 'Length', label: 'Length (6m/12m)', category: 'Plumbing', icon: 'minus' },
  { value: 'Section', label: 'Section', category: 'Plumbing', icon: 'grid' },
  
  // Hardware Specific Units
  { value: 'Sheet', label: 'Sheet', category: 'Hardware', icon: 'file' },
  { value: 'Rod', label: 'Rod', category: 'Hardware', icon: 'minus' },
  { value: 'Bar', label: 'Bar', category: 'Hardware', icon: 'minus' },
  { value: 'Strip', label: 'Strip', category: 'Hardware', icon: 'minus' }
];

// Category icons for grouping
export const UNIT_CATEGORIES = {
  'Length': { icon: 'ruler', color: 'text-blue-600' },
  'Count': { icon: 'hash', color: 'text-green-600' },
  'Weight': { icon: 'scale', color: 'text-purple-600' },
  'Volume': { icon: 'beaker', color: 'text-cyan-600' },
  'Area': { icon: 'square', color: 'text-orange-600' },
  'Package': { icon: 'package', color: 'text-indigo-600' },
  'Plumbing': { icon: 'wrench', color: 'text-red-600' },
  'Hardware': { icon: 'cog', color: 'text-gray-600' }
};

// Alternate units commonly used with primary units
export const ALTERNATE_UNITS = [
  // For Pieces
  { primary: 'Piece', alternates: ['Box', 'Carton', 'Set', 'Dozen'] },
  
  // For Meters
  { primary: 'Meter', alternates: ['Roll', 'Coil', 'Bundle', 'Length'] },
  
  // For Kilograms
  { primary: 'Kilogram', alternates: ['Bag', 'Packet', 'Ton'] },
  
  // For Liters
  { primary: 'Liter', alternates: ['Gallon', 'Bottle', 'Can'] },
  
  // For Sheets
  { primary: 'Sheet', alternates: ['Bundle', 'Pack', 'Carton'] }
];

// Common unit combinations for different product types
export const PRODUCT_UNIT_SUGGESTIONS = {
  // Pipes & Tubes
  pipes: {
    primary: ['Meter', 'Feet', 'Length'],
    alternate: ['Roll', 'Coil', 'Bundle', 'Joint']
  },
  
  // Fittings & Joints
  fittings: {
    primary: ['Piece', 'Number'],
    alternate: ['Box', 'Set', 'Packet']
  },
  
  // Valves & Taps
  valves: {
    primary: ['Piece', 'Number'],
    alternate: ['Set', 'Box']
  },
  
  // Adhesives & Sealants
  adhesives: {
    primary: ['Liter', 'Kilogram', 'Gram'],
    alternate: ['Bottle', 'Tube', 'Can', 'Packet']
  },
  
  // Hardware Items
  hardware: {
    primary: ['Piece', 'Kilogram', 'Meter'],
    alternate: ['Box', 'Bag', 'Bundle', 'Rod']
  },
  
  // Sanitaryware
  sanitaryware: {
    primary: ['Piece', 'Set'],
    alternate: ['Carton', 'Box']
  },
  
  // Electrical Items
  electrical: {
    primary: ['Piece', 'Meter'],
    alternate: ['Roll', 'Box', 'Coil']
  }
};