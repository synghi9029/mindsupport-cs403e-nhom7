/**
 * Router công khai cung cấp cấu hình hiển thị chung của hệ thống (/api/settings/public)
 * Chỉ trả các khóa nằm trong whitelist công khai, tuyệt đối không lộ tham số nội bộ
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');

const PUBLIC_SETTING_KEYS = [
  'site_name',
  'contact_email',
  'hotline',
  'address',
  'site_description'
];

router.get('/public', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    'SELECT setting_key, setting_value FROM system_settings WHERE setting_key IN (?)',
    [PUBLIC_SETTING_KEYS]
  );

  const settings = {};
  rows.forEach(r => {
    settings[r.setting_key] = r.setting_value;
  });

  res.status(200).json({ settings });
}));

module.exports = router;
