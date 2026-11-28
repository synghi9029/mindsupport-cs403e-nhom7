/**
 * scripts/check-imports.js
 * Quét toàn bộ file .js trong public/js (đệ quy)
 * Kiểm tra từng import trỏ tới file tồn tại và từng named import khớp với export
 */
const fs = require('fs');
const path = require('path');

const PUBLIC_JS_DIR = path.resolve(__dirname, '../public/js');

function getAllJsFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllJsFiles(fullPath));
    } else if (file.endsWith('.js')) {
      results.push(fullPath);
    }
  }
  return results;
}

function parseExports(filePath) {
  if (!fs.existsSync(filePath)) return new Set();
  const content = fs.readFileSync(filePath, 'utf8');
  const exports = new Set();

  // export function/class/const/let/var name
  const declRegex = /export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([a-zA-Z0-9_$]+)/g;
  let match;
  while ((match = declRegex.exec(content)) !== null) {
    exports.add(match[1]);
  }

  // export { a, b as c }
  const blockRegex = /export\s*\{([^}]+)\}(?:\s*from\s*['"]([^'"]+)['"])?/g;
  while ((match = blockRegex.exec(content)) !== null) {
    const fromPath = match[2];
    const items = match[1].split(',').map(s => s.trim()).filter(Boolean);
    if (fromPath) {
      // Re-export: resolve target
      const resolvedFrom = resolveImportPath(path.dirname(filePath), fromPath);
      const targetExports = resolvedFrom ? parseExports(resolvedFrom) : new Set();
      for (const item of items) {
        const parts = item.split(/\s+as\s+/);
        const originalName = parts[0].trim();
        const exportName = parts[1] ? parts[1].trim() : originalName;
        if (targetExports.has(originalName)) {
          exports.add(exportName);
        }
      }
    } else {
      for (const item of items) {
        const parts = item.split(/\s+as\s+/);
        const exportName = parts[1] ? parts[1].trim() : parts[0].trim();
        exports.add(exportName);
      }
    }
  }

  // export default
  if (/export\s+default\s+/.test(content)) {
    exports.add('default');
  }

  return exports;
}

function resolveImportPath(currentDir, specifier) {
  if (specifier.startsWith('/')) {
    // Web root path, e.g. /js/foo.js -> public/js/foo.js
    const relFromPublic = specifier.replace(/^\//, '');
    return path.resolve(__dirname, '../public', relFromPublic);
  } else if (specifier.startsWith('.')) {
    return path.resolve(currentDir, specifier);
  }
  return null;
}

function runCheck() {
  const files = getAllJsFiles(PUBLIC_JS_DIR);
  let totalImportsChecked = 0;
  const errors = [];

  const importRegex = /import\s+(?:(?:(?:([a-zA-Z0-9_$]+)\s*,?\s*)?(?:\{([^}]+)\})?)\s*from\s*)?['"]([^'"]+)['"]/g;

  for (const file of files) {
    const relPath = path.relative(path.resolve(__dirname, '..'), file);
    const content = fs.readFileSync(file, 'utf8');
    let match;

    while ((match = importRegex.exec(content)) !== null) {
      totalImportsChecked++;
      const defaultImport = match[1];
      const namedImports = match[2];
      const specifier = match[3];

      const resolved = resolveImportPath(path.dirname(file), specifier);
      if (!resolved) {
        // External import (e.g. cdn or package)
        continue;
      }

      if (!fs.existsSync(resolved)) {
        errors.push(`[FILE NOT FOUND] ${relPath} imports '${specifier}' which resolves to non-existent file: ${resolved}`);
        continue;
      }

      const exportedSymbols = parseExports(resolved);
      const targetRel = path.relative(path.resolve(__dirname, '..'), resolved);

      if (defaultImport && !exportedSymbols.has('default')) {
        errors.push(`[DEFAULT EXPORT MISSING] ${relPath} imports default '${defaultImport}' from ${targetRel}, but it has no default export`);
      }

      if (namedImports) {
        const names = namedImports.split(',').map(s => s.trim()).filter(Boolean);
        for (const name of names) {
          const importName = name.split(/\s+as\s+/)[0].trim();
          if (!exportedSymbols.has(importName)) {
            errors.push(`[EXPORT MISSING] ${relPath} imports '${importName}' from ${targetRel}, but it is NOT exported`);
          }
        }
      }
    }
  }

  console.log('================================================================');
  console.log('KIỂM TRA IMPORT / EXPORT JAVASCRIPT FRONTEND (CHECK:IMPORTS)');
  console.log(`Đã quét: ${files.length} file .js | Kiểm tra: ${totalImportsChecked} câu lệnh import`);
  console.log('================================================================');

  if (errors.length > 0) {
    console.error(`\n✖ Phát hiện ${errors.length} lỗi import/export:`);
    errors.forEach(e => console.error(`  - ${e}`));
    console.log('================================================================\n');
    process.exit(1);
  } else {
    console.log('\n✔ 100% các câu lệnh import đều trỏ đúng file và khớp tên hàm/biến export!');
    console.log('================================================================\n');
    process.exit(0);
  }
}

runCheck();
