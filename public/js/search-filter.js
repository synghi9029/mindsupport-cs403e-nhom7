/**
 * Real-time Search Filter for Articles
 * Nguồn: app.js dòng 362–384
 */
export function initSearchFilter() {
  const searchInput = document.getElementById('topicSearchInput');
  if (!searchInput) return;

  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    const cards = document.querySelectorAll('.topic-item-card, .activity-card');

    cards.forEach(card => {
      const title = (card.querySelector('.topic-item-title, .activity-title')?.textContent || '').toLowerCase();
      const desc = (card.querySelector('.topic-item-desc, .activity-excerpt')?.textContent || '').toLowerCase();

      if (title.includes(query) || desc.includes(query)) {
        card.style.display = '';
      } else {
        card.style.display = 'none';
      }
    });
  });
}
