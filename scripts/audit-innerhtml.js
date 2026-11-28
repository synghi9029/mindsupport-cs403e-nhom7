/**
 * scripts/audit-innerhtml.js
 * Quét toàn bộ vị trí sử dụng innerHTML, outerHTML, insertAdjacentHTML, document.write
 * trong public/js và public/*.html (kể cả thư mục con)
 */
const fs = require('fs');
const path = require('path');

const TARGET_DIRS = [
  path.resolve(__dirname, '../public/js'),
  path.resolve(__dirname, '../public')
];

function getAllFiles(dir, extensions) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const item of list) {
    const full = path.join(dir, item);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (item !== 'images' && item !== 'css' && item !== 'fonts') {
        results = results.concat(getAllFiles(full, extensions));
      }
    } else {
      if (extensions.some(ext => item.endsWith(ext))) {
        results.push(full);
      }
    }
  }
  return results;
}

function audit() {
  const jsFiles = getAllFiles(path.resolve(__dirname, '../public/js'), ['.js']);
  const htmlFiles = getAllFiles(path.resolve(__dirname, '../public'), ['.html']);
  // Deduplicate files
  const allFiles = Array.from(new Set([...jsFiles, ...htmlFiles]));

  const patterns = [
    { name: 'innerHTML', regex: /\.innerHTML\s*(=|\+=)/g },
    { name: 'outerHTML', regex: /\.outerHTML\s*(=|\+=)/g },
    { name: 'insertAdjacentHTML', regex: /\.insertAdjacentHTML\s*\(/g },
    { name: 'document.write', regex: /document\.write(?:ln)?\s*\(/g }
  ];

  const results = [];

  for (const file of allFiles) {
    const relPath = path.relative(path.resolve(__dirname, '..'), file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const lineContent = lines[i];
      for (const p of patterns) {
        if (p.regex.test(lineContent)) {
          p.regex.lastIndex = 0;
          const trimmed = lineContent.trim();

          // Thu thập toàn bộ khối lệnh nếu là template string nhiều dòng hoặc nối chuỗi nhiều dòng
          let fullExpr = trimmed;
          let j = i;
          if (trimmed.includes('`') && (trimmed.match(/`/g) || []).length % 2 !== 0) {
            // Template string chưa đóng ở dòng hiện tại, đọc tiếp cho đến khi gặp dấu đóng `
            while (j + 1 < lines.length) {
              j++;
              fullExpr += '\n' + lines[j].trim();
              if (lines[j].includes('`')) break;
            }
          } else if (trimmed.endsWith('+') || trimmed.endsWith('=')) {
            while (j + 1 < lines.length && !lines[j].includes(';')) {
              j++;
              fullExpr += ' ' + lines[j].trim();
            }
          }

          let classification = 'Chuỗi tĩnh (HTML template tĩnh)';
          const hasInterpolation = fullExpr.includes('${');
          const hasConcatVariable = /=\s*[^'"`<]+\s*\+/g.test(fullExpr) || /\+\s*[^'"`>]+\s*;/g.test(fullExpr) || (fullExpr.includes(' + ') && !fullExpr.includes("' + '") && !fullExpr.includes('" + "'));

          if (trimmed.includes("= ''") || trimmed.includes('=""') || trimmed.includes("= ``") || trimmed.includes('= ""')) {
            classification = 'Chuỗi tĩnh (xóa rỗng container)';
          } else if (hasInterpolation || hasConcatVariable) {
            classification = 'CÓ CHỨA BIẾN / DỮ LIỆU ĐỘNG CẦN KIỂM TRA';
          } else if (trimmed.includes('<span') || trimmed.includes('<i class=') || trimmed.includes('<strong>') || trimmed.includes('<button') || trimmed.includes('<div') || trimmed.includes('<p')) {
            classification = 'Chuỗi tĩnh (icon / spinner / nhãn tĩnh)';
          }

          results.push({
            file: relPath,
            line: i + 1,
            type: p.name,
            code: trimmed.length > 75 ? trimmed.substring(0, 72) + '...' : trimmed,
            classification,
            hasInterpolation: hasInterpolation || hasConcatVariable
          });
        }
      }
    }
  }

  console.log('| STT | Tệp tin : Dòng | Thao tác | Đoạn mã trích xuất | Phân loại & Đánh giá |');
  console.log('|---|---|---|---|---|');
  results.forEach((r, idx) => {
    const cleanCode = r.code.replace(/\|/g, '\\|');
    console.log(`| ${idx + 1} | \`${r.file}:${r.line}\` | \`${r.type}\` | \`${cleanCode}\` | ${r.classification} |`);
  });

  console.log(`\nTổng số vị trí phát hiện: ${results.length}`);
  return results;
}

if (require.main === module) {
  audit();
}

module.exports = { audit };
