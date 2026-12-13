const mongoose = require('mongoose');
const ServiceItem = require('../models/ServiceItem');
const User = require('../models/User');
const { getDbStatus, memoryStore, persistMemoryStore } = require('../config/db');
const { emitRealtimeEvent } = require('../config/socket');

// GET /api/services
const getServiceItems = async (req, res, next) => {
  try {
    const {
      workshopId,
      category,
      subCategory,
      search,
      maxPrice,
      lowStockOnly,
      sort,
    } = req.query;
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
        image: profile.image || '/images/workshop-apex.jpg',
        latitude: Number(coords[1]),
        longitude: Number(coords[0]),
      };
    });

    let items = rawItems.map((item) => {
      const wId = String(item.workshop);
      const threshold = Number(item.lowStockThreshold ?? 10);
      const stockQty = Number(item.stockQuantity ?? 0);
      const isLowStock = item.category === 'part' && stockQty <= threshold;
      return {
        ...item,
        _id: String(item._id),
        workshop: wId,
        lowStockThreshold: threshold,
        isLowStock,
        image:
          item.image ||
          (item.subCategory === 'Brakes'
            ? '/images/service-brakes.jpg'
            : item.subCategory === 'Diagnostics' || item.subCategory === 'Electrical'
            ? '/images/service-diagnostics.jpg'
            : '/images/service-oil.jpg'),
        workshopInfo: workshopMap[wId] || {
          _id: wId,
          workshopName: 'AutoMechanix Partner Hub',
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
        (i) => (i.subCategory || '').toLowerCase() === subCategory.toLowerCase()
      );
    }

    if (lowStockOnly === 'true') {
      items = items.filter((i) => i.isLowStock);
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
          (i.supplier || '').toLowerCase().includes(q) ||
          (i.workshopInfo?.workshopName || '').toLowerCase().includes(q)
      );
    }

    if (sort === 'price_asc') {
      items.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === 'price_desc') {
      items.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sort === 'name') {
      items.sort((a, b) => a.name.localeCompare(b.name));
    }

    return res.json({
      success: true,
      count: items.length,
      lowStockCount: items.filter((i) => i.isLowStock).length,
      items,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/services
const createServiceItem = async (req, res, next) => {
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
      lowStockThreshold = 10,
      inStock = true,
      warrantyMonths = 12,
      supplier = 'OEM Direct Supply',
      image,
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

    const defaultImg =
      subCategory === 'Brakes'
        ? '/images/service-brakes.jpg'
        : subCategory === 'Tires & Suspension'
        ? '/images/service-tires.jpg'
        : subCategory === 'Filters & Fluids'
        ? '/images/service-filters.jpg'
        : subCategory === 'Electrical'
        ? '/images/service-battery.jpg'
        : subCategory === 'Diagnostics'
        ? '/images/service-diagnostics.jpg'
        : '/images/service-oil.jpg';

    const payload = {
      workshop,
      name: name.trim(),
      category: category === 'part' ? 'part' : 'service',
      subCategory: subCategory || 'Maintenance',
      sku: generatedSku,
      description: description.trim(),
      price: Number(numericPrice.toFixed(2)),
      estimatedDuration: category === 'part' ? 0 : Number(estimatedDuration) || 45,
      stockQuantity: Number(stockQuantity) >= 0 ? Number(stockQuantity) : 25,
      lowStockThreshold: Number(lowStockThreshold) >= 0 ? Number(lowStockThreshold) : 10,
      inStock: Boolean(inStock) && (category === 'service' || Number(stockQuantity) > 0),
      warrantyMonths: Number(warrantyMonths) || 12,
      supplier: supplier.trim() || 'OEM Direct Supply',
      image: image || defaultImg,
    };

    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const created = await ServiceItem.create(payload);
      emitRealtimeEvent(
        'service:updated',
        { action: 'created', workshopId: String(payload.workshop), item: created },
        { workshopId: String(payload.workshop) }
      );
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
    persistMemoryStore();
    emitRealtimeEvent(
      'service:updated',
      { action: 'created', workshopId: String(payload.workshop), item: memItem },
      { workshopId: String(payload.workshop) }
    );

    return res.status(201).json({
      success: true,
      message: `${
        payload.category === 'part' ? 'Replacement part' : 'Service'
      } added to catalog.`,
      item: memItem,
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/services/:id
const updateServiceItem = async (req, res, next) => {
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
      updates.estimatedDuration = Math.max(0, Number(updates.estimatedDuration) || 0);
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
      emitRealtimeEvent(
        'service:updated',
        { action: 'updated', workshopId: String(updated.workshop), item: updated },
        { workshopId: String(updated.workshop) }
      );
      return res.json({
        success: true,
        message: 'Catalog item updated.',
        item: updated,
      });
    }

    const idx = memoryStore.serviceItems.findIndex((i) => String(i._id) === String(id));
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
    persistMemoryStore();
    emitRealtimeEvent(
      'service:updated',
      {
        action: 'updated',
        workshopId: String(memoryStore.serviceItems[idx].workshop),
        item: memoryStore.serviceItems[idx],
      },
      { workshopId: String(memoryStore.serviceItems[idx].workshop) }
    );

    return res.json({
      success: true,
      message: 'Catalog item updated.',
      item: memoryStore.serviceItems[idx],
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/services/:id/stock
const adjustStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { delta = 0, setQuantity } = req.body;
    const { isMongoConnected } = getDbStatus();

    if (isMongoConnected) {
      const item = await ServiceItem.findById(id);
      if (!item) {
        return res.status(404).json({ success: false, message: 'Catalog item not found.' });
      }
      const nextQty =
        setQuantity !== undefined
          ? Math.max(0, Number(setQuantity) || 0)
          : Math.max(0, Number(item.stockQuantity || 0) + Number(delta || 0));
      item.stockQuantity = nextQty;
      item.inStock = nextQty > 0;
      await item.save();
      emitRealtimeEvent(
        'service:updated',
        { action: 'stock', workshopId: String(item.workshop), item },
        { workshopId: String(item.workshop) }
      );
      return res.json({
        success: true,
        message: `Stock updated to ${nextQty} units.`,
        item,
      });
    }

    const idx = memoryStore.serviceItems.findIndex((i) => String(i._id) === String(id));
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Catalog item not found.' });
    }
    const item = memoryStore.serviceItems[idx];
    const nextQty =
      setQuantity !== undefined
        ? Math.max(0, Number(setQuantity) || 0)
        : Math.max(0, Number(item.stockQuantity || 0) + Number(delta || 0));
    item.stockQuantity = nextQty;
    item.inStock = nextQty > 0;
    persistMemoryStore();
    emitRealtimeEvent(
      'service:updated',
      { action: 'stock', workshopId: String(item.workshop), item },
      { workshopId: String(item.workshop) }
    );

    return res.json({
      success: true,
      message: `Stock updated to ${nextQty} units.`,
      item,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/services/:id
const deleteServiceItem = async (req, res, next) => {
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
      emitRealtimeEvent(
        'service:updated',
        { action: 'deleted', workshopId: String(deleted.workshop), deletedId: id },
        { workshopId: String(deleted.workshop) }
      );
      return res.json({
        success: true,
        message: 'Catalog item deleted.',
        deletedId: id,
      });
    }

    const idx = memoryStore.serviceItems.findIndex((i) => String(i._id) === String(id));
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        message: 'Catalog item not found.',
      });
    }

    const deletedItem = memoryStore.serviceItems[idx];
    memoryStore.serviceItems.splice(idx, 1);
    persistMemoryStore();
    emitRealtimeEvent(
      'service:updated',
      { action: 'deleted', workshopId: String(deletedItem.workshop), deletedId: id },
      { workshopId: String(deletedItem.workshop) }
    );
    return res.json({
      success: true,
      message: 'Catalog item deleted.',
      deletedId: id,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getServiceItems,
  createServiceItem,
  updateServiceItem,
  adjustStock,
  deleteServiceItem,
};
