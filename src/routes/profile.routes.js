/**
 * Router định tuyến API Hồ sơ cá nhân (Profile)
 * Bảo vệ bởi authenticate cho mọi vai trò (customer, expert, admin)
 */
const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profile.controller');
const authenticate = require('../middlewares/authenticate');

router.use(authenticate);

const rawAvatarParser = express.raw({
  type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
  limit: '2mb'
});

router.get('/', profileController.getProfile);
router.put('/', profileController.updateProfile);
router.post('/avatar', rawAvatarParser, profileController.uploadAvatar);
router.patch('/password', profileController.changePassword);

module.exports = router;
