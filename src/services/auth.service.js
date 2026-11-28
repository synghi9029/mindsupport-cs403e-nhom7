/**
 * Tầng nghiệp vụ và truy vấn CSDL cho chức năng xác thực người dùng (Auth Service)
 */
const bcrypt = require('bcryptjs');
const db = require('../config/db');

/**
 * Tìm kiếm tài khoản theo email (kèm password_hash để phục vụ kiểm tra đăng nhập)
 * @param {string} email
 * @returns {Promise<object|null>}
 */
async function findUserByEmail(email) {
  const sql = `
    SELECT u.id, u.email, u.password_hash, u.role, u.status, u.full_name, u.avatar_url,
           e.approval_status
    FROM users u
    LEFT JOIN expert_profiles e ON e.user_id = u.id
    WHERE u.email = ?
    LIMIT 1
  `;
  const [rows] = await db.query(sql, [email]);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Lấy thông tin chi tiết của người dùng theo ID (không trả password_hash)
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function getUserProfileById(id) {
  const sql = `
    SELECT u.id, u.email, u.role, u.status, u.full_name, u.phone, u.avatar_url, u.created_at,
           e.specialty, e.approval_status, e.experience_years, e.price_per_session,
           c.gender, c.date_of_birth, c.address
    FROM users u
    LEFT JOIN expert_profiles e ON e.user_id = u.id
    LEFT JOIN customer_profiles c ON c.user_id = u.id
    WHERE u.id = ?
    LIMIT 1
  `;
  const [rows] = await db.query(sql, [id]);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Đăng ký tài khoản người dùng mới sử dụng Transaction
 * @param {object} param0 - { email, password, full_name, phone, role }
 * @returns {Promise<object>} thông tin user vừa tạo
 */
async function registerUser({ email, password, full_name, phone, role, specialty, experience_years, qualifications }) {
  // 1. Kiểm tra trùng lặp email
  const existingUser = await findUserByEmail(email);
  if (existingUser) {
    const error = new Error('Email này đã được sử dụng trên hệ thống');
    error.statusCode = 409;
    throw error;
  }

  // 2. Băm mật khẩu bằng bcryptjs với saltRounds = 10
  const passwordHash = await bcrypt.hash(password, 10);

  // 3. Thực hiện tạo tài khoản và hồ sơ tương ứng trong Transaction
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // Thêm bản ghi vào bảng users
    const insertUserSql = `
      INSERT INTO users (email, password_hash, role, status, full_name, phone, created_at)
      VALUES (?, ?, ?, 'active', ?, ?, NOW())
    `;
    const [userResult] = await connection.query(insertUserSql, [
      email,
      passwordHash,
      role,
      full_name,
      phone || null
    ]);
    const userId = userResult.insertId;

    // Tạo hồ sơ khởi tạo tương ứng với vai trò
    if (role === 'customer') {
      const insertCustomerSql = `
        INSERT INTO customer_profiles (user_id, created_at)
        VALUES (?, NOW())
      `;
      await connection.query(insertCustomerSql, [userId]);
    } else if (role === 'expert') {
      const insertExpertSql = `
        INSERT INTO expert_profiles (user_id, specialty, experience_years, qualifications, price_per_session, approval_status, created_at)
        VALUES (?, ?, ?, ?, 500000.00, 'pending', NOW())
      `;
      await connection.query(insertExpertSql, [
        userId,
        specialty || 'Chuyên gia tham vấn tâm lý',
        experience_years !== undefined && experience_years !== null ? experience_years : 0,
        qualifications || null
      ]);
    }

    await connection.commit();

    return {
      id: userId,
      email,
      full_name,
      role,
      status: 'active'
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Xác thực thông tin đăng nhập (email + password)
 * @param {string} email
 * @param {string} password
 * @returns {Promise<object>}
 */
async function authenticateUser(email, password) {
  // 1. Tìm người dùng theo email
  const user = await findUserByEmail(email);
  if (!user) {
    const error = new Error('Email hoặc mật khẩu không chính xác');
    error.statusCode = 401;
    throw error;
  }

  // 2. So sánh mật khẩu bằng bcryptjs
  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    const error = new Error('Email hoặc mật khẩu không chính xác');
    error.statusCode = 401;
    throw error;
  }

  // 3. Kiểm tra trạng thái tài khoản
  if (user.status === 'locked') {
    const error = new Error('Tài khoản đã bị khóa');
    error.statusCode = 403;
    throw error;
  }

  // 4. Chuẩn bị dữ liệu trả về cho client
  const userData = {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    avatar_url: user.avatar_url
  };

  if (user.role === 'expert') {
    userData.approval_status = user.approval_status;
  }

  return userData;
}

module.exports = {
  findUserByEmail,
  getUserProfileById,
  registerUser,
  authenticateUser
};
