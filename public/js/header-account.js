/**
 * Quản lý giao diện khối tài khoản trên Desktop Header và Mobile Drawer
 */
import { getCurrentUser, fetchCurrentUser, logout } from './auth-state.js';
import { getRoleDisplayName, getShortName } from './auth-redirect.js';
import { assetUrl, attachImageFallback } from './asset-url.js';

export function createAvatarElement(user) {
  const avatarWrap = document.createElement('div');
  avatarWrap.className = 'header-user-avatar';

  if (user && user.avatar_url && typeof user.avatar_url === 'string') {
    const img = document.createElement('img');
    img.src = assetUrl(user.avatar_url);
    img.alt = 'Avatar';
    attachImageFallback(img, user.full_name, 'header-user-avatar');
    avatarWrap.appendChild(img);
  } else {
    const initial = (user?.full_name ? user.full_name.trim().charAt(0) : 'U').toUpperCase();
    avatarWrap.textContent = initial;
  }
  return avatarWrap;
}

function createMenuItem(href, iconClass, text, isMobile = false) {
  const link = document.createElement('a');
  link.href = href;
  link.className = isMobile ? 'mobile-auth-link' : 'header-dropdown-item';
  const icon = document.createElement('i');
  icon.className = iconClass;
  link.appendChild(icon);
  link.appendChild(document.createTextNode(` ${text}`));
  return link;
}

function getRoleMenuItems(role) {
  if (role === 'customer') {
    return [
      { href: '/customer/appointments.html', icon: 'fa-solid fa-calendar-check', text: 'Lịch hẹn của tôi' },
      { href: '/customer/posts.html', icon: 'fa-solid fa-pen-nib', text: 'Bài viết của tôi' },
      { href: '/customer/reviews.html', icon: 'fa-solid fa-star', text: 'Đánh giá của tôi' },
      { href: '/customer/profile.html', icon: 'fa-solid fa-user-gear', text: 'Hồ sơ cá nhân' }
    ];
  }
  if (role === 'expert') {
    return [
      { href: '/expert/appointments.html', icon: 'fa-solid fa-calendar-check', text: 'Lịch hẹn' },
      { href: '/expert/posts.html', icon: 'fa-solid fa-pen-nib', text: 'Bài viết của tôi' },
      { href: '/expert/availability.html', icon: 'fa-solid fa-clock', text: 'Lịch rảnh' },
      { href: '/expert/income.html', icon: 'fa-solid fa-wallet', text: 'Thu nhập' },
      { href: '/expert/stats.html', icon: 'fa-solid fa-chart-pie', text: 'Thống kê' },
      { href: '/expert/profile.html', icon: 'fa-solid fa-user-doctor', text: 'Hồ sơ' }
    ];
  }
  if (role === 'admin') {
    return [
      { href: '/admin/dashboard.html', icon: 'fa-solid fa-chart-line', text: 'Tổng quan' },
      { href: '/admin/users.html', icon: 'fa-solid fa-users', text: 'Người dùng' },
      { href: '/admin/experts.html', icon: 'fa-solid fa-user-check', text: 'Duyệt chuyên gia' },
      { href: '/admin/posts.html', icon: 'fa-solid fa-newspaper', text: 'Duyệt bài đăng' },
      { href: '/admin/messages.html', icon: 'fa-solid fa-envelope', text: 'Tin liên hệ' },
      { href: '/admin/settings.html', icon: 'fa-solid fa-gear', text: 'Cài đặt' },
      { href: '/admin/logs.html', icon: 'fa-solid fa-clock-rotate-left', text: 'Nhật ký' }
    ];
  }
  return [];
}

function syncRolePrimaryAction(currentUser) {
  const headerActions = document.querySelector('.header-actions');
  const bookingBtn = headerActions?.querySelector('[data-open-modal="bookingModal"]');
  const existingRoleCta = headerActions?.querySelector('.header-role-cta');
  const floatingBookBtn = document.querySelector('.btn-float-book');

  if (existingRoleCta) {
    existingRoleCta.remove();
  }

  const isStaff = currentUser && (currentUser.role === 'expert' || currentUser.role === 'admin');

  if (floatingBookBtn) {
    floatingBookBtn.style.display = isStaff ? 'none' : '';
  }

  if (!bookingBtn) return;

  if (isStaff) {
    bookingBtn.style.display = 'none';
    const roleCta = document.createElement('a');
    roleCta.className = 'btn btn-primary header-role-cta';
    const icon = document.createElement('i');
    icon.setAttribute('aria-hidden', 'true');

    if (currentUser.role === 'expert') {
      roleCta.href = currentUser.approval_status && currentUser.approval_status !== 'approved'
        ? '/expert/profile.html'
        : '/expert/appointments.html';
      icon.className = 'fa-solid fa-calendar-check';
      roleCta.appendChild(icon);
      roleCta.appendChild(document.createTextNode(' Quản lý lịch hẹn'));
    } else {
      roleCta.href = '/admin/dashboard.html';
      icon.className = 'fa-solid fa-chart-line';
      roleCta.appendChild(icon);
      roleCta.appendChild(document.createTextNode(' Bảng quản trị'));
    }

    bookingBtn.insertAdjacentElement('afterend', roleCta);
  } else {
    bookingBtn.style.display = '';
  }
}

export function updateHeaderAuthUI() {
  const desktopSlot = document.getElementById('headerAuthSlot');
  const mobileSlot = document.getElementById('mobileAuthSlot');
  const currentUser = getCurrentUser();
  syncRolePrimaryAction(currentUser);

  if (currentUser) {
    if (desktopSlot) {
      desktopSlot.innerHTML = '';

      const userBtn = document.createElement('button');
      userBtn.type = 'button';
      userBtn.className = 'header-user-btn';
      userBtn.id = 'headerUserBtn';
      userBtn.setAttribute('aria-haspopup', 'true');
      userBtn.setAttribute('aria-expanded', 'false');

      userBtn.appendChild(createAvatarElement(currentUser));

      const shortNameEl = document.createElement('span');
      shortNameEl.className = 'header-user-shortname';
      shortNameEl.textContent = getShortName(currentUser.full_name);
      userBtn.appendChild(shortNameEl);

      const chevronIcon = document.createElement('i');
      chevronIcon.className = 'fa-solid fa-chevron-down header-user-chevron';
      userBtn.appendChild(chevronIcon);

      desktopSlot.appendChild(userBtn);

      const dropdown = document.createElement('div');
      dropdown.className = 'header-user-dropdown';
      dropdown.id = 'headerUserDropdown';
      dropdown.setAttribute('hidden', '');

      const dropdownHeader = document.createElement('div');
      dropdownHeader.className = 'header-dropdown-header';

      const fullNameEl = document.createElement('div');
      fullNameEl.className = 'header-dropdown-fullname';
      fullNameEl.textContent = currentUser.full_name || 'Người dùng';
      dropdownHeader.appendChild(fullNameEl);

      const roleBadge = document.createElement('span');
      roleBadge.className = 'header-dropdown-role';
      roleBadge.textContent = getRoleDisplayName(currentUser.role);
      dropdownHeader.appendChild(roleBadge);

      dropdown.appendChild(dropdownHeader);
      dropdown.appendChild(createMenuItem('/', 'fa-solid fa-house', 'Trang chủ'));

      const menuItems = getRoleMenuItems(currentUser.role);
      menuItems.forEach(item => dropdown.appendChild(createMenuItem(item.href, item.icon, item.text)));

      const divider = document.createElement('div');
      divider.className = 'header-dropdown-divider';
      dropdown.appendChild(divider);

      const logoutBtn = document.createElement('button');
      logoutBtn.type = 'button';
      logoutBtn.className = 'header-dropdown-item logout-item';
      logoutBtn.id = 'headerLogoutBtn';
      const logoutIcon = document.createElement('i');
      logoutIcon.className = 'fa-solid fa-arrow-right-from-bracket';
      logoutBtn.appendChild(logoutIcon);
      logoutBtn.appendChild(document.createTextNode(' Đăng xuất'));
      dropdown.appendChild(logoutBtn);

      desktopSlot.appendChild(dropdown);

      userBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = dropdown.hasAttribute('hidden');
        if (isHidden) {
          dropdown.removeAttribute('hidden');
          userBtn.setAttribute('aria-expanded', 'true');
        } else {
          dropdown.setAttribute('hidden', '');
          userBtn.setAttribute('aria-expanded', 'false');
        }
      });

      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
      });

      document.addEventListener('click', (e) => {
        if (!desktopSlot.contains(e.target)) {
          dropdown.setAttribute('hidden', '');
          userBtn.setAttribute('aria-expanded', 'false');
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !dropdown.hasAttribute('hidden')) {
          dropdown.setAttribute('hidden', '');
          userBtn.setAttribute('aria-expanded', 'false');
          userBtn.focus();
        }
      });
    }

    if (mobileSlot) {
      mobileSlot.innerHTML = '';

      const mobileCard = document.createElement('div');
      mobileCard.className = 'mobile-user-card';
      mobileCard.appendChild(createAvatarElement(currentUser));

      const mobDetails = document.createElement('div');
      mobDetails.className = 'mobile-user-details';

      const mobName = document.createElement('span');
      mobName.className = 'mobile-user-name';
      mobName.textContent = currentUser.full_name || 'Người dùng';
      mobDetails.appendChild(mobName);

      const mobRole = document.createElement('span');
      mobRole.className = 'mobile-user-role';
      mobRole.textContent = getRoleDisplayName(currentUser.role);
      mobDetails.appendChild(mobRole);

      mobileCard.appendChild(mobDetails);
      mobileSlot.appendChild(mobileCard);

      const menuItems = getRoleMenuItems(currentUser.role);
      menuItems.forEach(item => mobileSlot.appendChild(createMenuItem(item.href, item.icon, item.text, true)));

      const mobLogoutBtn = document.createElement('button');
      mobLogoutBtn.type = 'button';
      mobLogoutBtn.className = 'mobile-auth-link logout-btn';
      mobLogoutBtn.id = 'mobileLogoutBtn';
      const mobLogoutIcon = document.createElement('i');
      mobLogoutIcon.className = 'fa-solid fa-arrow-right-from-bracket';
      mobLogoutBtn.appendChild(mobLogoutIcon);
      mobLogoutBtn.appendChild(document.createTextNode(' Đăng xuất'));

      mobLogoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
      });

      mobileSlot.appendChild(mobLogoutBtn);
    }
  } else {
    // TRẠNG THÁI CHƯA ĐĂNG NHẬP
    if (desktopSlot) {
      desktopSlot.innerHTML = '';
      const loginLink = document.createElement('a');
      loginLink.href = '/login.html';
      loginLink.className = 'btn btn-outline';
      loginLink.id = 'headerLoginBtn';
      loginLink.textContent = 'Đăng nhập';
      desktopSlot.appendChild(loginLink);
    }
    if (mobileSlot) {
      mobileSlot.innerHTML = '';
      const mobLoginLink = document.createElement('a');
      mobLoginLink.href = '/login.html';
      mobLoginLink.className = 'mobile-auth-link';
      const mobLoginIcon = document.createElement('i');
      mobLoginIcon.className = 'fa-solid fa-arrow-right-to-bracket';
      mobLoginLink.appendChild(mobLoginIcon);
      mobLoginLink.appendChild(document.createTextNode(' Đăng nhập'));
      mobileSlot.appendChild(mobLoginLink);

      const mobRegisterLink = document.createElement('a');
      mobRegisterLink.href = '/register.html';
      mobRegisterLink.className = 'mobile-auth-link';
      const mobRegIcon = document.createElement('i');
      mobRegIcon.className = 'fa-solid fa-user-plus';
      mobRegisterLink.appendChild(mobRegIcon);
      mobRegisterLink.appendChild(document.createTextNode(' Đăng ký'));
      mobileSlot.appendChild(mobRegisterLink);
    }
  }
}

export async function initAuth() {
  await fetchCurrentUser();
  updateHeaderAuthUI();
}
