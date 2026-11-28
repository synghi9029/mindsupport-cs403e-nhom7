/**
 * Tiện ích xử lý chu kỳ tháng cho báo cáo và thống kê
 */
function parseMonth(str) {
  if (!str) return null;
  const match = String(str).trim().match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (m < 1 || m > 12) return null;
  return { year: y, month: m, str: `${y}-${String(m).padStart(2, '0')}` };
}

function getMonthsRange(fromParsed, toParsed) {
  const list = [];
  let curY = fromParsed.year;
  let curM = fromParsed.month;

  while (curY < toParsed.year || (curY === toParsed.year && curM <= toParsed.month)) {
    list.push(`${curY}-${String(curM).padStart(2, '0')}`);
    curM++;
    if (curM > 12) {
      curM = 1;
      curY++;
    }
  }
  return list;
}

module.exports = {
  parseMonth,
  getMonthsRange
};
