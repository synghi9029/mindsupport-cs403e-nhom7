/**
 * Router định tuyến API Liên hệ (Contact) - Công khai
 */
const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contact.controller');

router.post('/', contactController.createContact);

module.exports = router;
