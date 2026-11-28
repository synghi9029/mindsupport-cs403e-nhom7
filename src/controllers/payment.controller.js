/**
 * Controller điều hướng giao dịch Thanh toán (Payments)
 */
const paymentService = require('../services/payment.service');
const asyncHandler = require('../utils/asyncHandler');

const previewPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.previewPayment(req.user.id, req.params.appointmentId);
  res.status(200).json(result);
});

const getPaymentQr = asyncHandler(async (req, res) => {
  const result = await paymentService.generatePaymentQr(req.user.id, req.params.appointmentId);
  res.status(200).json(result);
});

const processPayment = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const appointmentId = req.body.appointment_id;
  const result = await paymentService.processPayment(req.user.id, appointmentId, ipAddress);
  res.status(201).json({
    message: 'Thanh toán thành công (Mô phỏng Sandbox)',
    payment: result
  });
});

module.exports = {
  previewPayment,
  getPaymentQr,
  processPayment
};
