/**
 * Service xử lý bài viết công khai và bài viết cá nhân của người dùng
 */
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

async function getPublicPosts({ category, q, limit = 20, offset = 0 } = {}) {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 50);
  const safeOffset = Math.max(parseInt(offset, 10) || 0, 0);

  let whereClause = `WHERE p.status = 'approved'`;
  const queryParams = [];

  if (category && (category === 'activity' || category === 'topic')) {
    whereClause += ` AND p.category = ?`;
    queryParams.push(category);
  }

  if (q && q.trim()) {
    whereClause += ` AND (p.title LIKE ? OR p.summary LIKE ?)`;
    const pattern = `%${q.trim()}%`;
    queryParams.push(pattern, pattern);
  }

  const sql = `
    SELECT 
      p.id, p.title, p.category, p.summary, p.cover_image, p.created_at,
      u.full_name AS author_name
    FROM posts p
    JOIN users u ON p.author_id = u.id
    ${whereClause}
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(safeLimit, safeOffset);
  const [rows] = await db.query(sql, queryParams);

  const countSql = `SELECT COUNT(*) AS total FROM posts p ${whereClause}`;
  const [countRows] = await db.query(countSql, queryParams.slice(0, queryParams.length - 2));

  return {
    posts: rows,
    total: countRows[0]?.total || 0,
    limit: safeLimit,
    offset: safeOffset
  };
}

async function getPublicPostById(postId) {
  const sql = `
    SELECT 
      p.id, p.title, p.category, p.summary, p.content, p.cover_image, p.created_at,
      u.full_name AS author_name
    FROM posts p
    JOIN users u ON p.author_id = u.id
    WHERE p.id = ? AND p.status = 'approved'
    LIMIT 1
  `;
  const [rows] = await db.query(sql, [postId]);
  return rows.length > 0 ? rows[0] : null;
}

async function getMyPosts(authorId) {
  const sql = `
    SELECT id, title, category, summary, content, cover_image, status, rejection_reason, created_at, updated_at
    FROM posts
    WHERE author_id = ?
    ORDER BY created_at DESC
  `;
  const [rows] = await db.query(sql, [authorId]);
  return rows;
}

async function createPost({ authorId, title, summary, content, ipAddress }) {
  const cleanTitle = String(title || '').trim();
  const cleanContent = String(content || '').trim();

  if (cleanTitle.length < 5 || cleanTitle.length > 255) {
    const err = new Error('Tiêu đề bài viết phải từ 5 đến 255 ký tự');
    err.status = 400;
    throw err;
  }
  if (cleanContent.length < 50 || cleanContent.length > 10000) {
    const err = new Error('Nội dung bài viết phải từ 50 đến 10.000 ký tự');
    err.status = 400;
    throw err;
  }

  const [pendingRows] = await db.query(
    "SELECT COUNT(*) AS total FROM posts WHERE author_id = ? AND status = 'pending'",
    [authorId]
  );
  if (pendingRows[0].total >= 5) {
    const err = new Error('Bạn chỉ được phép có tối đa 5 bài viết chờ duyệt cùng lúc');
    err.status = 409;
    throw err;
  }

  const cleanSummary = String(summary || '').trim() || cleanContent.substring(0, 200);
  if (cleanSummary.length > 500) {
    const err = new Error('Tóm tắt bài viết không được quá 500 ký tự');
    err.status = 400;
    throw err;
  }

  const [res] = await db.query(
    `INSERT INTO posts (author_id, title, category, summary, content, cover_image, status, created_at)
     VALUES (?, ?, 'topic', ?, ?, NULL, 'pending', NOW())`,
    [authorId, cleanTitle, cleanSummary, cleanContent]
  );

  const postId = res.insertId;
  await logActivity(authorId, 'create_post', { post_id: postId, title: cleanTitle }, ipAddress);

  return { id: postId, title: cleanTitle, category: 'topic', status: 'pending' };
}

async function updatePost({ authorId, postId, title, summary, content, ipAddress }) {
  const [existing] = await db.query('SELECT * FROM posts WHERE id = ?', [postId]);
  if (!existing || existing.length === 0 || existing[0].author_id !== authorId) {
    const err = new Error('Không tìm thấy bài viết hoặc bạn không có quyền chỉnh sửa');
    err.status = 404;
    throw err;
  }

  const cleanTitle = String(title || '').trim();
  const cleanContent = String(content || '').trim();

  if (cleanTitle.length < 5 || cleanTitle.length > 255) {
    const err = new Error('Tiêu đề bài viết phải từ 5 đến 255 ký tự');
    err.status = 400;
    throw err;
  }
  if (cleanContent.length < 50 || cleanContent.length > 10000) {
    const err = new Error('Nội dung bài viết phải từ 50 đến 10.000 ký tự');
    err.status = 400;
    throw err;
  }

  const cleanSummary = String(summary || '').trim() || cleanContent.substring(0, 200);
  if (cleanSummary.length > 500) {
    const err = new Error('Tóm tắt bài viết không được quá 500 ký tự');
    err.status = 400;
    throw err;
  }

  await db.query(
    `UPDATE posts 
     SET title = ?, summary = ?, content = ?, status = 'pending', reviewed_by = NULL, reviewed_at = NULL, rejection_reason = NULL, updated_at = NOW()
     WHERE id = ?`,
    [cleanTitle, cleanSummary, cleanContent, postId]
  );

  await logActivity(authorId, 'update_post', { post_id: postId, title: cleanTitle }, ipAddress);
  return { id: postId, title: cleanTitle, status: 'pending' };
}

async function deletePost({ authorId, postId, ipAddress }) {
  const [existing] = await db.query('SELECT id, author_id, title FROM posts WHERE id = ?', [postId]);
  if (!existing || existing.length === 0 || existing[0].author_id !== authorId) {
    const err = new Error('Không tìm thấy bài viết hoặc bạn không có quyền xóa');
    err.status = 404;
    throw err;
  }

  await db.query('DELETE FROM posts WHERE id = ?', [postId]);
  await logActivity(authorId, 'delete_post', { post_id: postId, title: existing[0].title }, ipAddress);
  return { id: postId, message: 'Đã xóa bài viết thành công' };
}

module.exports = {
  getPublicPosts,
  getPublicPostById,
  getMyPosts,
  createPost,
  updatePost,
  deletePost
};
