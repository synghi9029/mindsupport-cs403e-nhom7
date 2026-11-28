/**
 * Controller điều hướng yêu cầu Lịch hẹn (Appointments)
 */
const appointmentService = require('../services/appointment.service');
const asyncHandler = require('../utils/asyncHandler');

const createAppointment = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await appointmentService.createAppointment(req.user.id, req.body, ipAddress);
  res.status(201).json({
    message: 'Đặt lịch hẹn thành công',
    appointment: result
  });
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const appointments = await appointmentService.getMyAppointments(req.user.id);
  res.status(200).json({ appointments });
});

const cancelAppointment = asyncHandler(async (req, res) => {
  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await appointmentService.cancelAppointment(req.user.id, req.params.id, ipAddress);
  res.status(200).json(result);
});

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment
};
