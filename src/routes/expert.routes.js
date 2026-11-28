/**
 * Router định tuyến các API chuyên gia công khai /api/experts
 */
const express = require('express');
const router = express.Router();

const expertController = require('../controllers/expert.controller');
const asyncHandler = require('../utils/asyncHandler');

// Danh sách chuyên gia (lọc q, phân trang limit, offset)
router.get('/', asyncHandler(expertController.getExperts));

// Chi tiết một chuyên gia theo ID
router.get('/:id', asyncHandler(expertController.getExpertById));

// Khung giờ rảnh của chuyên gia
router.get('/:id/slots', asyncHandler(expertController.getExpertSlots));

// Đánh giá của chuyên gia
router.get('/:id/reviews', asyncHandler(expertController.getExpertReviews));

module.exports = router;
