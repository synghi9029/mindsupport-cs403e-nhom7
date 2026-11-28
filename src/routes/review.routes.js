/**
 * Router định tuyến API Đánh giá chuyên gia (Reviews)
 * Yêu cầu: Khai báo /my trước /:id; bảo vệ bởi authenticate + authorize('customer')
 */
const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/review.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

router.use(authenticate, authorize('customer'));

router.post('/', reviewController.createReview);
router.get('/my', reviewController.getMyReviews);
router.patch('/:id', reviewController.updateReview);
router.delete('/:id', reviewController.deleteReview);

module.exports = router;
