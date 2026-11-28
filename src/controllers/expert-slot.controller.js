/**
 * Controller Quản lý Khung giờ làm việc của Chuyên gia
 */
const slotService = require('../services/expert-slot.service');
const asyncHandler = require('../utils/asyncHandler');

const getSlots = asyncHandler(async (req, res) => {
  const slots = await slotService.getExpertSlots(req.user.id);
  res.json({ slots });
});

const createSlots = asyncHandler(async (req, res) => {
  const result = await slotService.createBatchSlots(req.user.id, req.body.slots);
  res.status(201).json(result);
});

const updateSlotStatus = asyncHandler(async (req, res) => {
  const slotId = parseInt(req.params.id, 10);
  if (isNaN(slotId) || slotId <= 0) {
    return res.status(400).json({ message: 'Mã khung giờ không hợp lệ' });
  }

  const result = await slotService.updateSlotStatus(req.user.id, slotId, req.body.status);
  res.json(result);
});

const deleteSlot = asyncHandler(async (req, res) => {
  const slotId = parseInt(req.params.id, 10);
  if (isNaN(slotId) || slotId <= 0) {
    return res.status(400).json({ message: 'Mã khung giờ không hợp lệ' });
  }

  const result = await slotService.deleteSlot(req.user.id, slotId);
  res.json(result);
});

module.exports = {
  getSlots,
  createSlots,
  updateSlotStatus,
  deleteSlot
};
