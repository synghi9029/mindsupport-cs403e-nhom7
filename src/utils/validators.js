/**
 * Tiện ích kiểm tra tính hợp lệ của dữ liệu đầu vào (Validation)
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Kiểm tra và chuẩn hoá dữ liệu đăng ký
 * @param {object} data - { email, password, full_name, phone, role }
 * @returns {{ isValid: boolean, error?: string, sanitizedData?: object }}
 */
function validateRegisterInput(data = {}) {
  const { email, password, full_name, phone, role, specialty, experience_years, qualifications } = data;

  // 1. Kiểm tra role: chỉ nhận 'customer' hoặc 'expert', tuyệt đối không nhận 'admin'
  if (!role || (role !== 'customer' && role !== 'expert')) {
    return {
      isValid: false,
      error: 'Vai trò người dùng không hợp lệ. Chỉ chấp nhận customer hoặc expert'
    };
  }

  // 2. Kiểm tra full_name
  if (!full_name || typeof full_name !== 'string' || full_name.trim().length === 0) {
    return {
      isValid: false,
      error: 'Họ và tên không được để trống'
    };
  }
  if (full_name.trim().length > 150) {
    return {
      isValid: false,
      error: 'Họ và tên không được vượt quá 150 ký tự'
    };
  }

  // 3. Kiểm tra email
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return {
      isValid: false,
      error: 'Địa chỉ email không hợp lệ'
    };
  }

  // 4. Kiểm tra độ dài mật khẩu (6 - 72 ký tự - chuẩn bcrypt)
  if (!password || typeof password !== 'string' || password.length < 6 || password.length > 72) {
    return {
      isValid: false,
      error: 'Mật khẩu phải có độ dài từ 6 đến 72 ký tự'
    };
  }

  const sanitizedData = {
    email: email.trim().toLowerCase(),
    password,
    full_name: full_name.trim(),
    phone: phone && typeof phone === 'string' ? phone.trim() : null,
    role
  };

  // 5. Nếu đăng ký chuyên gia: chấp nhận và kiểm tra các trường chuyên môn tùy chọn
  if (role === 'expert') {
    if (specialty !== undefined && specialty !== null && String(specialty).trim() !== '') {
      const cleanSpecialty = String(specialty).trim();
      if (cleanSpecialty.length > 255) {
        return { isValid: false, error: 'Chuyên ngành không được vượt quá 255 ký tự' };
      }
      sanitizedData.specialty = cleanSpecialty;
    }

    if (experience_years !== undefined && experience_years !== null && String(experience_years).trim() !== '') {
      const expNum = Number(experience_years);
      if (!Number.isInteger(expNum) || expNum < 0 || expNum > 80) {
        return { isValid: false, error: 'Số năm kinh nghiệm phải là số nguyên từ 0 đến 80' };
      }
      sanitizedData.experience_years = expNum;
    }

    if (qualifications !== undefined && qualifications !== null && String(qualifications).trim() !== '') {
      const cleanQual = String(qualifications).trim();
      if (cleanQual.length > 2000) {
        return { isValid: false, error: 'Bằng cấp & chứng chỉ không được vượt quá 2000 ký tự' };
      }
      sanitizedData.qualifications = cleanQual;
    }
  }

  return {
    isValid: true,
    sanitizedData
  };
}

/**
 * Kiểm tra dữ liệu đăng nhập
 */
function validateLoginInput(data = {}) {
  const { email, password } = data;

  if (!email || typeof email !== 'string' || !email.trim()) {
    return { isValid: false, error: 'Vui lòng cung cấp email' };
  }
  if (!password || typeof password !== 'string' || !password) {
    return { isValid: false, error: 'Vui lòng cung cấp mật khẩu' };
  }

  return {
    isValid: true,
    sanitizedData: {
      email: email.trim().toLowerCase(),
      password
    }
  };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput
};
