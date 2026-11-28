/**
 * Router định tuyến các API bài viết /api/posts
 * Lưu ý: Các route tĩnh cụ thể (/my) bắt buộc khai báo TRƯỚC /:id
 */
const express = require('express');
const router = express.Router();

const postController = require('../controllers/post.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const asyncHandler = require('../utils/asyncHandler');

// 1. Danh sách bài viết công khai (lọc theo category, q, phân trang)
router.get('/', asyncHandler(postController.getPosts));

// 2. Quản lý bài viết cá nhân (cho customer và expert) - Bắt buộc khai báo trước /:id
router.get('/my', authenticate, authorize('customer', 'expert'), asyncHandler(postController.getMyPosts));
router.post('/', authenticate, authorize('customer', 'expert'), asyncHandler(postController.createPost));
router.put('/:id', authenticate, authorize('customer', 'expert'), asyncHandler(postController.updatePost));
router.delete('/:id', authenticate, authorize('customer', 'expert'), asyncHandler(postController.deletePost));

// 3. Chi tiết một bài viết công khai theo ID
router.get('/:id', asyncHandler(postController.getPostById));

module.exports = router;
