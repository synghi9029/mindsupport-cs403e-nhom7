/**
 * Router quản lý Thanh toán (Payments)
 * Áp dụng authenticate + authorize('customer')
 */
const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

// Toàn bộ route payments yêu cầu vai trò customer
router.use(authenticate, authorize('customer'));

router.get('/preview/:appointmentId', paymentController.previewPayment);
router.get('/qr/:appointmentId', paymentController.getPaymentQr);
router.post('/', paymentController.processPayment);

module.exports = router;
