/**
 * Article Reader Modal (Quick Read)
 * Hỗ trợ render an toàn text thuần từ CSDL (tách \n thành các thẻ <p>)
 * Sử dụng Event Delegation để hoạt động trơn tru với các thẻ được render động
 */
import { openModal, closeModal } from './modal.js';
import { navigateToBooking } from './auth.js';
import { assetUrl } from './asset-url.js';

export function initArticleReader() {
  const readerModal = document.getElementById('articleReaderModal');
  if (!readerModal) return;

  const titleEl = document.getElementById('readerTitle');
  const dateEl = document.getElementById('readerDate');
  const imgEl = document.getElementById('readerImage');
  const contentEl = document.getElementById('readerContent');

  // Lắng nghe sự kiện click sử dụng Event Delegation
  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-read-article]');
    if (!card) return;

    e.preventDefault();
    const title = card.dataset.title || 'Bài viết';
    const date = card.dataset.date || '';
    const img = card.dataset.img || '';
    const text = card.dataset.content || '';

    // 1. Gán tiêu đề an toàn bằng textContent
    if (titleEl) {
      titleEl.textContent = title;
    }

    // 2. Gán ngày đăng an toàn
    if (dateEl) {
      dateEl.textContent = '';
      const clockIcon = document.createElement('i');
      clockIcon.className = 'fa-regular fa-clock';
      dateEl.appendChild(clockIcon);
      dateEl.append(` Ngày đăng: ${date}`);
    }

    // 3. Hiển thị ảnh bìa bài viết
    if (imgEl) {
      if (img) {
        imgEl.src = assetUrl(img);
        imgEl.style.display = 'block';
      } else {
        imgEl.style.display = 'none';
      }
    }

    // 4. Render nội dung bài viết: tách theo \n thành các đoạn <p> bằng textContent
    if (contentEl) {
      contentEl.innerHTML = '';

      const paragraphs = text.split(/\r?\n/).filter(p => p.trim().length > 0);
      if (paragraphs.length === 0) {
        const emptyP = document.createElement('p');
        emptyP.textContent = text;
        contentEl.appendChild(emptyP);
      } else {
        paragraphs.forEach((pText, idx) => {
          const pEl = document.createElement('p');
          if (idx === 0) {
            pEl.className = 'lead';
            pEl.style.cssText = 'font-weight: 500; font-size: 1.05rem; line-height: 1.7; margin-bottom: 20px;';
          } else {
            pEl.style.cssText = 'line-height: 1.7; margin-bottom: 16px;';
          }
          pEl.textContent = pText; // Gán an toàn tuyệt đối chống XSS
          contentEl.appendChild(pEl);
        });
      }

      // Khối Lời nhắn từ Chuyên gia SHARE
      const noteBox = document.createElement('div');
      noteBox.style.cssText = 'background: var(--navy-50); border-left: 4px solid var(--primary-600); padding: 18px; border-radius: 8px; margin: 24px 0;';
      noteBox.innerHTML = `
        <p style="margin: 0; font-size: 0.92rem; color: var(--text-main);">
          <strong>Lời nhắn từ Chuyên gia SHARE:</strong> Mọi khó khăn tâm lý đều có thể thấu cảm và chuyển hóa khi bạn được lắng nghe trong một môi trường an toàn và bảo mật. Đừng ngần ngại liên hệ với chúng tôi để nhận sự hỗ trợ kịp thời.
        </p>
      `;
      contentEl.appendChild(noteBox);

      // Nút đặt lịch tư vấn theo chủ đề
      const btnWrap = document.createElement('div');
      btnWrap.style.cssText = 'text-align: center; margin-top: 28px;';
      const bookingBtn = document.createElement('button');
      bookingBtn.type = 'button';
      bookingBtn.className = 'btn btn-primary';
      bookingBtn.innerHTML = '<i class="fa-regular fa-calendar-check"></i> Đặt lịch tư vấn về chủ đề này';

      bookingBtn.addEventListener('click', () => {
        closeModal('articleReaderModal');
        navigateToBooking();
      });

      btnWrap.appendChild(bookingBtn);
      contentEl.appendChild(btnWrap);
    }

    openModal('articleReaderModal');
  });
}
