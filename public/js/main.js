/**
 * TRUNG TÂM TƯ VẤN - TRỊ LIỆU TÂM LÝ SHARE
 * Main Client Entry (ES6 Module)
 */

import { loadComponents, syncInitialScrollPosition } from './components-loader.js';
import { renderHomeExperts } from './home-experts.js';
import { renderHomePosts } from './home-posts.js';
import { initAuth } from './auth.js';
import { initThemeToggle } from './theme.js';
import { initStickyHeader, initMobileMenu } from './header.js';
import { initHeroSlider } from './hero-slider.js';
import { initTopicTabs } from './topic-tabs.js';
import { initModals } from './modal.js';
import { initArticleReader } from './article-reader.js';
import { initBackToTop } from './back-to-top.js';
import { initSearchFilter } from './search-filter.js';

// 1. Tải components giao diện dùng chung (header, footer, modals...)
await loadComponents();

// 2. Khởi tạo xác thực tài khoản trên header
await initAuth();

// 3. Render động dữ liệu chuyên gia và bài viết từ API
await renderHomeExperts();
await renderHomePosts();

// 3b. Đồng bộ lại vị trí cuộn sau khi các khối động render xong (giữ đúng #hash nếu có)
syncInitialScrollPosition();

// 4. Khởi chạy các module tương tác DOM sau khi đã render xong
initThemeToggle();
initStickyHeader();
initMobileMenu();
initHeroSlider();
initTopicTabs();
initModals();
initArticleReader();
initBackToTop();
initSearchFilter();
