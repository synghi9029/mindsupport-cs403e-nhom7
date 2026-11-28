/**
 * Controller xử lý các yêu cầu HTTP liên quan đến bài viết công khai và bài viết cá nhân
 */
const postService = require('../services/post.service');

function isValidId(idParam) {
  if (typeof idParam !== 'string' && typeof idParam !== 'number') return false;
  const numStr = String(idParam).trim();
  if (!/^\d+$/.test(numStr)) return false;
  const num = parseInt(numStr, 10);
  return num > 0 && Number.isSafeInteger(num);
}

/**
 * Lấy danh sách bài viết công khai (GET /api/posts)
 */
async function getPosts(req, res) {
  const { category, q, limit, offset } = req.query;
  const result = await postService.getPublicPosts({ category, q, limit, offset });
  return res.status(200).json(result);
}

/**
 * Lấy chi tiết một bài viết công khai (GET /api/posts/:id)
 */
async function getPostById(req, res) {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({ message: 'ID bài viết không hợp lệ' });
  }

  const post = await postService.getPublicPostById(parseInt(id, 10));
  if (!post) {
    return res.status(404).json({ message: 'Không tìm thấy bài viết' });
  }

  return res.status(200).json({ post });
}

/**
 * Lấy danh sách bài viết của chính người dùng (GET /api/posts/my)
 */
async function getMyPosts(req, res) {
  const posts = await postService.getMyPosts(req.user.id);
  return res.status(200).json({ posts });
}

/**
 * Tạo bài viết mới cá nhân (POST /api/posts)
 */
async function createPost(req, res) {
  const { title, summary, content } = req.body || {};
  const result = await postService.createPost({
    authorId: req.user.id,
    title,
    summary,
    content,
    ipAddress: req.ip
  });
  return res.status(201).json({
    message: 'Tạo bài viết thành công, bài viết đang chờ phê duyệt',
    post: result
  });
}

/**
 * Cập nhật bài viết cá nhân (PUT /api/posts/:id)
 */
async function updatePost(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) {
    return res.status(400).json({ message: 'ID bài viết không hợp lệ' });
  }

  const { title, summary, content } = req.body || {};
  const result = await postService.updatePost({
    authorId: req.user.id,
    postId: parseInt(id, 10),
    title,
    summary,
    content,
    ipAddress: req.ip
  });

  return res.status(200).json({
    message: 'Cập nhật bài viết thành công',
    post: result
  });
}

/**
 * Xóa bài viết cá nhân (DELETE /api/posts/:id)
 */
async function deletePost(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) {
    return res.status(400).json({ message: 'ID bài viết không hợp lệ' });
  }

  const result = await postService.deletePost({
    authorId: req.user.id,
    postId: parseInt(id, 10),
    ipAddress: req.ip
  });

  return res.status(200).json(result);
}

module.exports = {
  getPosts,
  getPostById,
  getMyPosts,
  createPost,
  updatePost,
  deletePost
};
