/**
 * Router quản lý Khung giờ làm việc (/api/availability)
 * Dành cho Chuyên gia tư vấn (chuyên gia pending vẫn dùng được để chuẩn bị lịch)
 */
const express = require('express');
const router = express.Router();
const slotController = require('../controllers/expert-slot.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

router.use(authenticate, authorize('expert'));

router.get('/', slotController.getSlots);
router.post('/', slotController.createSlots);
router.patch('/:id', slotController.updateSlotStatus);
router.delete('/:id', slotController.deleteSlot);

module.exports = router;
