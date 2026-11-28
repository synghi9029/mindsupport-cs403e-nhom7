/**
 * Controller Quản lý Lịch hẹn của Chuyên gia
 */
const appointmentService = require('../services/expert-appointment.service');
const asyncHandler = require('../utils/asyncHandler');

const getExpertAppointments = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const appointments = await appointmentService.getExpertAppointments({
    expertUserId: req.user.id,
    status: status ? String(status).trim() : null
  });
  res.json({ appointments });
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const appointmentId = parseInt(req.params.id, 10);
  if (isNaN(appointmentId) || appointmentId <= 0) {
    return res.status(400).json({ message: 'Mã lịch hẹn không hợp lệ' });
  }

  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ message: 'Trạng thái mới không được để trống' });
  }

  const ipAddress = req.ip || req.connection.remoteAddress || '';
  const result = await appointmentService.updateAppointmentStatus({
    appointmentId,
    expertUserId: req.user.id,
    newStatus: String(status).trim(),
    ipAddress
  });

  res.json(result);
});

module.exports = {
  getExpertAppointments,
  updateAppointmentStatus
};
