const mongoose = require('mongoose');
const ServiceItem = require('../models/ServiceItem');
const User = require('../models/User');
const { getDbStatus, memoryStore } = require('../config/db');

// GET /api/services
const getServiceItems = async (req, res) => {
  try {
    const { workshopId, category, subCategory, search, maxPrice } = req.query;
    const { isMongoConnected } = getDbStatus();

    const rawItems = isMongoConnected
      ? await ServiceItem.find({}).lean()
      : [...memoryStore.serviceItems];

    const rawOwners = isMongoConnected
      ? await User.find({ role: 'business_owner' }).lean()
      : memoryStore.users.filter((u) => u.role === 'business_owner');

    const workshopMap = {};
    rawOwners.forEach((owner) => {
      const profile = owner.workshopProfile || {};
      const coords =
        profile.location && Array.isArray(profile.location.coordinates)
          ? profile.location.coordinates
          : [-73.9851, 40.7589];
      workshopMap[String(owner._id)] = {
        _id: String(owner._id),
        workshopName: profile.workshopName || `${owner.name}'s Workshop`,
        specialty: profile.specialty || 'General Repair & Diagnostics',
        address: profile.address || '',
        city: profile.city || '',
        rating: profile.rating || 4.8,
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
      };
    });

    let items = rawItems.map((item) => {
      const wId = String(item.workshop);
      return {
        ...item,
        _id: String(item._id),
        workshop: wId,
        workshopInfo: workshopMap[wId] || {
          _id: wId,
          workshopName: 'AutoMechanix Partner Garage',
          address: 'Midtown, NY',
          city: 'New York, NY',
          rating: 4.8,
        },
      };
    });

    if (workshopId && workshopId !== 'all') {
      items = items.filter((i) => String(i.workshop) === String(workshopId));
    }

    if (category && category !== 'all') {
      items = items.filter((i) => i.category === category);
    }

    if (subCategory && subCategory !== 'all') {
      items = items.filter(
        (i) =>
          (i.subCategory || '').toLowerCase() === subCategory.toLowerCase()
      );
    }

    if (maxPrice !== undefined && maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
      items = items.filter((i) => Number(i.price) <= Number(maxPrice));
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.description || '').toLowerCase().includes(q) ||
          (i.sku || '').toLowerCase().includes(q) ||
          (i.subCategory || '').toLowerCase().includes(q) ||
          (i.workshopInfo?.workshopName || '').toLowerCase().includes(q)
      );
    }

    return res.json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch services and parts catalog.',
      error: error.message,
    });
  }
};

// POST /api/services
const createServiceItem = async (req, res) => {
  try {
    const {
      workshop,
      name,
      category = 'service',
      subCategory = 'Maintenance',
      sku,
      description = '',
      price,
      estimatedDuration = 45,
      stockQuantity = 25,
      inStock = true,
      warrantyMonths = 12,
    } = req.body;

    if (!workshop || !name || price === undefined || price === '') {
      return res.status(400).json({
        success: false,
        message: 'Workshop ID, item name, and displayable price are required.',
      });
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price must be a valid non-negative number.',
      });
    }

    const prefix = category === 'part' ? 'PRT' : 'SRV';
    const generatedSku =
      sku && sku.trim()
        ? sku.trim().toUpperCase()
        : `${prefix}-${Math.floor(100 + Math.random() * 900)}`;

    const payload = {
      workshop,
      name: name.trim(),
      category: category === 'part' ? 'part' : 'service',
      subCategory: subCategory || 'Maintenance',
      sku: generatedSku,
      description: description.trim(),
      price: Number(numericPrice.toFixed(2)),
      estimatedDuration:
        category === 'part' ? 0 : Number(estimatedDuration) || 45,
      stockQuantity: Number(stockQuantity) >= 0 ? Number(stockQuantity) : 25,
      inStock: Boolean(inStock) && Number(stockQuantity) > 0,
      warrantyMonths: Number(warrantyMonths) || 12,
    };

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const created = await ServiceItem.create(payload);
      return res.status(201).json({
        success: true,
        message: `${
          payload.category === 'part' ? 'Replacement part' : 'Service'
        } added to catalog.`,
        item: created,
      });
    }

    const memItem = {
      _id: new mongoose.Types.ObjectId().toString(),
      ...payload,
      createdAt: new Date().toISOString(),
    };
    memoryStore.serviceItems.unshift(memItem);

    return res.status(201).json({
      success: true,
      message: `${
        payload.category === 'part' ? 'Replacement part' : 'Service'
      } added to catalog.`,
      item: memItem,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create catalog item.',
      error: error.message,
    });
  }
};

// PUT /api/services/:id
const updateServiceItem = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };

    if (updates.price !== undefined) {
      const numericPrice = Number(updates.price);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return res.status(400).json({
          success: false,
          message: 'Price must be a valid non-negative number.',
        });
      }
      updates.price = Number(numericPrice.toFixed(2));
    }

    if (updates.stockQuantity !== undefined) {
      updates.stockQuantity = Math.max(0, Number(updates.stockQuantity) || 0);
      updates.inStock = updates.stockQuantity > 0;
    }

    if (updates.estimatedDuration !== undefined) {
      updates.estimatedDuration = Math.max(
        0,
        Number(updates.estimatedDuration) || 0
      );
    }

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const updated = await ServiceItem.findByIdAndUpdate(id, updates, {
        new: true,
        runValidators: true,
      });
      if (!updated) {
        return res.status(404).json({
          success: false,
          message: 'Catalog item not found.',
        });
      }
      return res.json({
        success: true,
        message: 'Catalog item updated.',
        item: updated,
      });
    }

    const idx = memoryStore.serviceItems.findIndex(
      (i) => String(i._id) === String(id)
    );
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Catalog item not found.',
      });
    }

    memoryStore.serviceItems[idx] = {
      ...memoryStore.serviceItems[idx],
      ...updates,
      _id: String(id),
    };

    return res.json({
      success: true,
      message: 'Catalog item updated.',
      item: memoryStore.serviceItems[idx],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update catalog item.',
      error: error.message,
    });
  }
};

// DELETE /api/services/:id
const deleteServiceItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const deleted = await ServiceItem.findByIdAndDelete(id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Catalog item not found.',
        });
      }
      return res.json({
        success: true,
        message: 'Catalog item deleted.',
        deletedId: id,
      });
    }

    const idx = memoryStore.serviceItems.findIndex(
      (i) => String(i._id) === String(id)
    );
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Catalog item not found.',
      });
    }

    memoryStore.serviceItems.splice(idx, 1);
    return res.json({
      success: true,
      message: 'Catalog item deleted.',
      deletedId: id,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete catalog item.',
      error: error.message,
    });
  }
};

module.exports = {
  getServiceItems,
  createServiceItem,
  updateServiceItem,
  deleteServiceItem,
};
