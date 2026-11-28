/**
 * Tiện ích gửi yêu cầu API đến Backend (Fetch Wrapper)
 * Mặc định: credentials: 'same-origin', tự động parse JSON và ném Error có message
 */

/**
 * Gửi HTTP request chung đến API
 * @param {string} endpoint - Đường dẫn API (ví dụ '/api/experts')
 * @param {object} options - Tùy chọn fetch
 * @returns {Promise<any>}
 */
async function request(endpoint, options = {}) {
  const config = {
    credentials: 'same-origin',
    headers: {
      'Accept': 'application/json',
      ...(options.headers || {})
    },
    ...options
  };

  if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(endpoint, config);

    let data;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const errorMsg = (data && data.message) 
        ? data.message 
        : `Yêu cầu thất bại với mã lỗi HTTP ${response.status}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (error) {
    // Nếu là lỗi mạng kết nối
    if (!error.status && error.name === 'TypeError') {
      const netErr = new Error('Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.');
      netErr.status = 0;
      throw netErr;
    }
    throw error;
  }
}

/**
 * Gửi GET request
 */
export async function apiGet(endpoint, params = null) {
  let url = endpoint;
  if (params && typeof params === 'object') {
    const searchParams = new URLSearchParams();
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.append(key, val);
      }
    }
    const qs = searchParams.toString();
    if (qs) {
      url += (url.includes('?') ? '&' : '?') + qs;
    }
  }
  return request(url, { method: 'GET' });
}

/**
 * Gửi POST request
 */
export async function apiPost(endpoint, body) {
  return request(endpoint, { method: 'POST', body });
}

/**
 * Gửi PATCH request
 */
export async function apiPatch(endpoint, body) {
  return request(endpoint, { method: 'PATCH', body });
}

/**
 * Gửi PUT request
 */
export async function apiPut(endpoint, body) {
  return request(endpoint, { method: 'PUT', body });
}

/**
 * Gửi DELETE request
 */
export async function apiDelete(endpoint) {
  return request(endpoint, { method: 'DELETE' });
}
