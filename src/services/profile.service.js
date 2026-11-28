/**
 * Dịch vụ Hồ sơ cá nhân và Đổi mật khẩu (Profile Service)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { logActivity } = require('../utils/activityLog');

const AVATAR_UPLOAD_DIR = path.join(__dirname, '../../public/images/uploads');
const AVATAR_URL_PREFIX = 'images/uploads/';
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function detectImageExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return '.png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}
const {
  validateCommonFields,
  validateCustomerFields,
  validateExpertFields
} = require('../utils/profileValidator');

async function getProfile(userId) {
  const [users] = await db.query(
    'SELECT id, email, role, status, full_name, phone, avatar_url, created_at, updated_at FROM users WHERE id = ?',
    [userId]
  );
  if (users.length === 0) {
    const error = new Error('Người dùng không tồn tại');
    error.statusCode = 404;
    throw error;
  }
  const user = users[0];

  let profile = null;
  if (user.role === 'customer') {
    const [custRows] = await db.query(
      'SELECT id, date_of_birth, gender, address, bio, created_at, updated_at FROM customer_profiles WHERE user_id = ?',
      [userId]
    );
    profile = custRows[0] || null;
  } else if (user.role === 'expert') {
    const [expRows] = await db.query(
      `SELECT id, specialty, experience_years, bio, qualifications, price_per_session, approval_status, rejection_reason, created_at, updated_at 
       FROM expert_profiles WHERE user_id = ?`,
      [userId]
    );
    if (expRows.length > 0) {
      profile = {
        ...expRows[0],
        price_per_session: Number(expRows[0].price_per_session)
      };
      user.approval_status = expRows[0].approval_status;
    }
  }

  return { user, profile };
}

async function updateProfile(userId, data, ipAddress = '') {
  validateCommonFields(data);

  const [users] = await db.query('SELECT id, role, full_name, phone FROM users WHERE id = ?', [userId]);
  if (users.length === 0) {
    const error = new Error('Người dùng không tồn tại');
    error.statusCode = 404;
    throw error;
  }
  const user = users[0];

  if (user.role === 'customer') {
    validateCustomerFields(data);
  } else if (user.role === 'expert') {
    validateExpertFields(data);
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const fullName = data.full_name !== undefined ? String(data.full_name).trim() : user.full_name;
    const phone = data.phone !== undefined ? (data.phone ? String(data.phone).trim() : null) : user.phone;

    await connection.query(
      'UPDATE users SET full_name = ?, phone = ?, updated_at = NOW() WHERE id = ?',
      [fullName, phone, userId]
    );

    let resubmitted = false;

    if (user.role === 'customer') {
      const [existingCust] = await connection.query('SELECT id FROM customer_profiles WHERE user_id = ?', [userId]);
      const dob = data.date_of_birth ? String(data.date_of_birth).trim() : null;
      const gender = data.gender ? String(data.gender).trim() : null;
      const address = data.address !== undefined ? (data.address ? String(data.address).trim() : null) : null;
      const bio = data.bio !== undefined ? (data.bio ? String(data.bio).trim() : null) : null;

      if (existingCust.length > 0) {
        await connection.query(
          `UPDATE customer_profiles 
           SET date_of_birth = COALESCE(?, date_of_birth),
               gender = COALESCE(?, gender),
               address = COALESCE(?, address),
               bio = COALESCE(?, bio),
               updated_at = NOW()
           WHERE user_id = ?`,
          [dob, gender, address, bio, userId]
        );
      } else {
        await connection.query(
          'INSERT INTO customer_profiles (user_id, date_of_birth, gender, address, bio) VALUES (?, ?, ?, ?, ?)',
          [userId, dob, gender, address, bio]
        );
      }
    } else if (user.role === 'expert') {
      const [expRows] = await connection.query(
        'SELECT approval_status FROM expert_profiles WHERE user_id = ?',
        [userId]
      );
      const wasRejected = expRows.length > 0 && expRows[0].approval_status === 'rejected';

      const specialty = data.specialty !== undefined ? (data.specialty ? String(data.specialty).trim() : null) : null;
      const expYears = data.experience_years !== undefined ? Number(data.experience_years) : null;
      const bio = data.bio !== undefined ? (data.bio ? String(data.bio).trim() : null) : null;
      const qual = data.qualifications !== undefined ? (data.qualifications ? String(data.qualifications).trim() : null) : null;
      const price = data.price_per_session !== undefined ? Number(data.price_per_session) : null;

      if (wasRejected) {
        resubmitted = true;
        await connection.query(
          `UPDATE expert_profiles 
           SET specialty = COALESCE(?, specialty),
               experience_years = COALESCE(?, experience_years),
               bio = COALESCE(?, bio),
               qualifications = COALESCE(?, qualifications),
               price_per_session = COALESCE(?, price_per_session),
               approval_status = 'pending',
               rejection_reason = NULL,
               updated_at = NOW()
           WHERE user_id = ?`,
          [specialty, expYears, bio, qual, price, userId]
        );
      } else {
        await connection.query(
          `UPDATE expert_profiles 
           SET specialty = COALESCE(?, specialty),
               experience_years = COALESCE(?, experience_years),
               bio = COALESCE(?, bio),
               qualifications = COALESCE(?, qualifications),
               price_per_session = COALESCE(?, price_per_session),
               updated_at = NOW()
           WHERE user_id = ?`,
          [specialty, expYears, bio, qual, price, userId]
        );
      }
    }

    await connection.commit();
    await logActivity(
      userId,
      'update_profile',
      resubmitted
        ? 'Cập nhật hồ sơ chuyên gia và gửi lại yêu cầu xét duyệt'
        : 'Cập nhật thông tin hồ sơ cá nhân',
      ipAddress
    );
    return {
      message: resubmitted
        ? 'Đã cập nhật hồ sơ và gửi lại yêu cầu xét duyệt tới quản trị viên'
        : 'Cập nhật thông tin cá nhân thành công',
      resubmitted
    };
  } catch (err) {
    if (connection) await connection.rollback().catch(() => {});
    throw err;
  } finally {
    if (connection) connection.release();
  }
}

async function changePassword(userId, { current_password, new_password }, ipAddress = '') {
  if (!current_password || !new_password) {
    const error = new Error('Vui lòng cung cấp mật khẩu hiện tại và mật khẩu mới');
    error.statusCode = 400;
    throw error;
  }

  const newPass = String(new_password);
  if (newPass.length < 6 || newPass.length > 72) {
    const error = new Error('Mật khẩu mới phải từ 6 đến 72 ký tự');
    error.statusCode = 400;
    throw error;
  }

  const [users] = await db.query('SELECT password_hash FROM users WHERE id = ?', [userId]);
  if (users.length === 0) {
    const error = new Error('Người dùng không tồn tại');
    error.statusCode = 404;
    throw error;
  }

  const match = await bcrypt.compare(String(current_password), users[0].password_hash);
  if (!match) {
    const error = new Error('Mật khẩu hiện tại không chính xác');
    error.statusCode = 400;
    throw error;
  }

  if (current_password === new_password) {
    const error = new Error('Mật khẩu mới phải khác mật khẩu hiện tại');
    error.statusCode = 400;
    throw error;
  }

  const newHash = await bcrypt.hash(newPass, 10);
  await db.query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [newHash, userId]);
  await logActivity(userId, 'change_password', 'Đổi mật khẩu tài khoản thành công', ipAddress);

  return { message: 'Đổi mật khẩu thành công' };
}

async function uploadAvatar(userId, fileBuffer, ipAddress = '') {
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
    const error = new Error('Vui lòng chọn tệp ảnh hợp lệ (JPG, PNG hoặc WebP)');
    error.statusCode = 400;
    throw error;
  }

  if (fileBuffer.length > MAX_AVATAR_BYTES) {
    const error = new Error('Dung lượng ảnh tối đa là 2MB');
    error.statusCode = 400;
    throw error;
  }

  const ext = detectImageExtension(fileBuffer);
  if (!ext) {
    const error = new Error('Định dạng ảnh không hợp lệ. Chỉ chấp nhận tệp JPG, PNG hoặc WebP');
    error.statusCode = 400;
    throw error;
  }

  const [users] = await db.query('SELECT id, avatar_url FROM users WHERE id = ?', [userId]);
  if (users.length === 0) {
    const error = new Error('Người dùng không tồn tại');
    error.statusCode = 404;
    throw error;
  }
  const previousAvatarUrl = users[0].avatar_url;

  await fs.promises.mkdir(AVATAR_UPLOAD_DIR, { recursive: true });
  const filename = `avatar-${userId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const filePath = path.join(AVATAR_UPLOAD_DIR, filename);
  const relativeUrl = `${AVATAR_URL_PREFIX}${filename}`;

  await fs.promises.writeFile(filePath, fileBuffer);
  try {
    await db.query('UPDATE users SET avatar_url = ?, updated_at = NOW() WHERE id = ?', [relativeUrl, userId]);
  } catch (err) {
    await fs.promises.unlink(filePath).catch(() => {});
    throw err;
  }

  // Chỉ xóa ảnh cũ nếu thuộc thư mục uploads/ (không bao giờ xóa ảnh seed)
  if (typeof previousAvatarUrl === 'string' && previousAvatarUrl.startsWith(AVATAR_URL_PREFIX)) {
    const oldFilename = path.basename(previousAvatarUrl);
    if (oldFilename && oldFilename !== filename) {
      await fs.promises.unlink(path.join(AVATAR_UPLOAD_DIR, oldFilename)).catch(() => {});
    }
  }

  await logActivity(userId, 'update_avatar', 'Cập nhật ảnh đại diện cá nhân', ipAddress);
  return {
    message: 'Cập nhật ảnh đại diện thành công',
    avatar_url: relativeUrl
  };
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar
};
