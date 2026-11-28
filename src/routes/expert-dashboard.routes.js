/**
 * Router Khu vực Chuyên gia (/api/expert)
 * Dành riêng cho Chuyên gia tư vấn đã đăng nhập
 */
const express = require('express');
const router = express.Router();
const expertApptController = require('../controllers/expert-appointment.controller');
const expertFinanceController = require('../controllers/expert-finance.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

router.use(authenticate, authorize('expert'));

router.get('/appointments', expertApptController.getExpertAppointments);
router.get('/income', expertFinanceController.getIncome);
router.get('/stats', expertFinanceController.getStats);

module.exports = router;
