/**
 * Trình kiểm tra hợp lệ dữ liệu hồ sơ theo vai trò (Profile Validator)
 */

function validateCommonFields(data) {
  if (data.full_name !== undefined) {
    const fullName = String(data.full_name).trim();
    if (!fullName || fullName.length > 150) {
      const error = new Error('Họ và tên bắt buộc từ 1 đến 150 ký tự');
      error.statusCode = 400;
      throw error;
    }
  }

  if (data.phone !== undefined && data.phone !== null) {
    const phone = String(data.phone).trim();
    if (phone.length > 0 && !/^\+?[0-9]{9,15}$/.test(phone)) {
      const error = new Error('Số điện thoại không hợp lệ (yêu cầu 9-15 chữ số, cho phép dấu +)');
      error.statusCode = 400;
      throw error;
    }
  }
}

function validateCustomerFields(data) {
  if (data.date_of_birth) {
    const dobStr = String(data.date_of_birth).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) {
      const error = new Error('Ngày sinh không đúng định dạng YYYY-MM-DD');
      error.statusCode = 400;
      throw error;
    }
    const dob = new Date(dobStr);
    const now = new Date();
    if (isNaN(dob.getTime()) || dob >= now) {
      const error = new Error('Ngày sinh phải là một thời điểm trong quá khứ');
      error.statusCode = 400;
      throw error;
    }
    const age = (now.getTime() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (age > 120) {
      const error = new Error('Ngày sinh không hợp lệ (vượt quá 120 năm)');
      error.statusCode = 400;
      throw error;
    }
  }

  if (data.gender !== undefined && data.gender !== null && data.gender !== '') {
    if (!['male', 'female', 'other'].includes(data.gender)) {
      const error = new Error("Giới tính không hợp lệ (chỉ chấp nhận 'male', 'female', 'other')");
      error.statusCode = 400;
      throw error;
    }
  }

  if (data.address && String(data.address).trim().length > 255) {
    const error = new Error('Địa chỉ không được vượt quá 255 ký tự');
    error.statusCode = 400;
    throw error;
  }

  if (data.bio && String(data.bio).trim().length > 2000) {
    const error = new Error('Tiểu sử không được vượt quá 2000 ký tự');
    error.statusCode = 400;
    throw error;
  }
}

function validateExpertFields(data) {
  if (data.specialty && String(data.specialty).trim().length > 255) {
    const error = new Error('Chuyên môn không được vượt quá 255 ký tự');
    error.statusCode = 400;
    throw error;
  }

  if (data.experience_years !== undefined && data.experience_years !== null) {
    const expYears = Number(data.experience_years);
    if (!Number.isInteger(expYears) || expYears < 0 || expYears > 80) {
      const error = new Error('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80');
      error.statusCode = 400;
      throw error;
    }
  }

  if (data.bio && String(data.bio).trim().length > 2000) {
    const error = new Error('Tiểu sử không được vượt quá 2000 ký tự');
    error.statusCode = 400;
    throw error;
  }

  if (data.qualifications && String(data.qualifications).trim().length > 2000) {
    const error = new Error('Bằng cấp chứng chỉ không được vượt quá 2000 ký tự');
    error.statusCode = 400;
    throw error;
  }

  if (data.price_per_session !== undefined && data.price_per_session !== null) {
    const price = Number(data.price_per_session);
    if (!Number.isInteger(price) || price < 50000 || price > 10000000) {
      const error = new Error('Giá buổi tham vấn phải là số nguyên từ 50.000 đến 10.000.000 đ');
      error.statusCode = 400;
      throw error;
    }
  }
}

module.exports = {
  validateCommonFields,
  validateCustomerFields,
  validateExpertFields
};
