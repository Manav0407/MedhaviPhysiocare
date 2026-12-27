const Inventory = require('../models/Inventory');

const SAMPLE_ITEMS = [
  { productName: 'Resistance Bands Set', type: 'Exercise Equipment', quantity: 20, cost: 15, description: 'Set of 5 resistance bands for strength training and rehab exercises.' },
  { productName: 'TENS Machine', type: 'Electrotherapy', quantity: 5, cost: 120, description: 'Transcutaneous Electrical Nerve Stimulation unit for pain relief.' },
  { productName: 'Ultrasound Therapy Device', type: 'Therapeutic Devices', quantity: 3, cost: 850, description: 'Therapeutic ultrasound device for deep tissue treatment.' },
  { productName: 'Exercise Ball (65cm)', type: 'Exercise Equipment', quantity: 8, cost: 25, description: 'Anti-burst stability ball for core exercises and balance training.' },
  { productName: 'Balance Board', type: 'Assessment Tools', quantity: 4, cost: 60, description: 'Wobble balance board for proprioception and balance rehabilitation.' },
  { productName: 'Parallel Bars', type: 'Mobility Aids', quantity: 2, cost: 400, description: 'Adjustable parallel bars for gait training and walking rehabilitation.' },
  { productName: 'Hydrocollator (Hot Pack Unit)', type: 'Therapeutic Devices', quantity: 2, cost: 320, description: 'Electric heating unit to keep moist heat packs at therapeutic temperature.' },
  { productName: 'Infrared Lamp', type: 'Therapeutic Devices', quantity: 3, cost: 110, description: 'Infrared heat lamp for muscle relaxation and circulation improvement.' },
  { productName: 'Treadmill', type: 'Exercise Equipment', quantity: 1, cost: 1800, description: 'Medical-grade treadmill for gait analysis and cardio rehabilitation.' },
  { productName: 'Goniometer Set', type: 'Assessment Tools', quantity: 10, cost: 12, description: 'Plastic and metal goniometers for measuring joint range of motion.' },
  { productName: 'Foam Roller', type: 'Exercise Equipment', quantity: 15, cost: 18, description: 'High-density foam roller for myofascial release and stretching.' },
  { productName: 'Interferential Current Machine', type: 'Electrotherapy', quantity: 2, cost: 950, description: 'IFC unit for deep tissue pain management and muscle stimulation.' },
];

// @desc  Get all inventory items
// @route GET /api/inventory
const getAllInventory = async (req, res, next) => {
  try {
    const items = await Inventory.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    next(error);
  }
};

// @desc  Get single inventory item
// @route GET /api/inventory/:id
const getInventoryById = async (req, res, next) => {
  try {
    const item = await Inventory.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json(item);
  } catch (error) {
    next(error);
  }
};

// @desc  Create inventory item
// @route POST /api/inventory
const createInventoryItem = async (req, res, next) => {
  try {
    const { productName, type, quantity, cost, description } = req.body;
    const item = new Inventory({ productName, type, quantity, cost, description });
    const saved = await item.save();
    res.status(201).json(saved);
  } catch (error) {
    next(error);
  }
};

// @desc  Update inventory item
// @route PUT /api/inventory/:id
const updateInventoryItem = async (req, res, next) => {
  try {
    const { productName, type, quantity, cost, description } = req.body;
    const item = await Inventory.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });

    if (productName !== undefined) item.productName = productName;
    if (type !== undefined) item.type = type;
    if (quantity !== undefined) item.quantity = quantity;
    if (cost !== undefined) item.cost = cost;
    if (description !== undefined) item.description = description;

    const updated = await item.save();
    res.json(updated);
  } catch (error) {
    next(error);
  }
};

// @desc  Delete inventory item
// @route DELETE /api/inventory/:id
const deleteInventoryItem = async (req, res, next) => {
  try {
    const item = await Inventory.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json({ message: 'Item deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc  Seed sample equipment data that is not already present
// @route POST /api/inventory/seed
const seedInventory = async (req, res, next) => {
  try {
    const sampleNames = SAMPLE_ITEMS.map(item => item.productName);
    const existingNames = await Inventory.distinct('productName', {
      productName: { $in: sampleNames },
    });
    const existingNameSet = new Set(existingNames);
    const missingItems = SAMPLE_ITEMS.filter(item => !existingNameSet.has(item.productName));

    if (missingItems.length === 0) {
      return res.json({ message: 'All sample equipment is already loaded.' });
    }

    await Inventory.insertMany(missingItems);
    res.status(201).json({ message: `Added ${missingItems.length} missing sample item(s).` });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllInventory,
  getInventoryById,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  seedInventory,
};
