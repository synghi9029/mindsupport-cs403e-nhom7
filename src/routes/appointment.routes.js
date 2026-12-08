/**
 * Router quản lý Lịch hẹn (Appointments)
 * Tách biệt phân quyền: customer đặt/xem/hủy lịch, expert cập nhật trạng thái
 */
const express = require('express');
const router = express.Router();
const customerApptController = require('../controllers/appointment.controller');
const expertApptController = require('../controllers/expert-appointment.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');

// 1. Phân hệ Khách hàng (Customer)
router.post('/', authenticate, authorize('customer'), customerApptController.createAppointment);
router.get('/my', authenticate, authorize('customer'), customerApptController.getMyAppointments);
router.patch('/:id/cancel', authenticate, authorize('customer'), customerApptController.cancelAppointment);

// 2. Phân hệ Chuyên gia (Expert): Chuyển trạng thái & cập nhật link phòng họp online
router.patch('/:id/status', authenticate, authorize('expert'), expertApptController.updateAppointmentStatus);
router.patch('/:id/meeting-link', authenticate, authorize('expert'), expertApptController.updateMeetingLink);

module.exports = router;
