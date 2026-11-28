/**
 * scripts/lib/db-snapshot.js
 * Chụp "dấu vân tay" và số lượng bản ghi của CSDL để đối chiếu trước/sau mỗi bộ test
 */

async function getTableCounts(db) {
  const tables = [
    'users',
    'customer_profiles',
    'expert_profiles',
    'availability_slots',
    'appointments',
    'payments',
    'reviews',
    'posts',
    'contact_messages',
    'system_settings',
    'activity_logs'
  ];

  const counts = {};
  for (const table of tables) {
    const [res] = await db.query(`SELECT COUNT(*) AS total FROM \`${table}\``);
    counts[table] = Number(res[0].total);
  }
  return counts;
}

async function getFingerprint(db) {
  const [users] = await db.query('SELECT id, status, role FROM users ORDER BY id ASC');
  const [expertProfiles] = await db.query(
    'SELECT user_id, approval_status, price_per_session FROM expert_profiles ORDER BY user_id ASC'
  );
  const [systemSettings] = await db.query(
    'SELECT setting_key, setting_value FROM system_settings ORDER BY setting_key ASC'
  );
  const [appointments] = await db.query('SELECT id, status FROM appointments ORDER BY id ASC');
  const [slots] = await db.query('SELECT id, status FROM availability_slots ORDER BY id ASC');
  const [posts] = await db.query('SELECT id, status FROM posts ORDER BY id ASC');
  const [messages] = await db.query('SELECT id, status FROM contact_messages ORDER BY id ASC');

  return {
    users,
    expertProfiles,
    systemSettings,
    appointments,
    slots,
    posts,
    messages
  };
}

async function takeSnapshot(db) {
  const [maxLogRes] = await db.query('SELECT COALESCE(MAX(id), 0) AS max_id FROM activity_logs');
  const maxLogId = Number(maxLogRes[0].max_id);
  const counts = await getTableCounts(db);
  const fingerprint = await getFingerprint(db);

  return {
    maxLogId,
    counts,
    fingerprint
  };
}

function compareSnapshots(before, after) {
  const diffs = [];

  // 1. So khớp số lượng bản ghi 11 bảng
  for (const [table, count] of Object.entries(before.counts)) {
    const afterCount = after.counts[table];
    if (count !== afterCount) {
      diffs.push(`Số dòng bảng ${table} thay đổi: Trước=${count}, Sau=${afterCount}`);
    }
  }

  // 2. So khớp dấu vân tay trạng thái
  const fpKeys = ['users', 'expertProfiles', 'systemSettings', 'appointments', 'slots', 'posts', 'messages'];
  for (const key of fpKeys) {
    const bJson = JSON.stringify(before.fingerprint[key]);
    const aJson = JSON.stringify(after.fingerprint[key]);
    if (bJson !== aJson) {
      diffs.push(`Dấu vân tay trạng thái [${key}] bị lệch so với ban đầu`);
    }
  }

  return {
    isMatch: diffs.length === 0,
    diffs
  };
}

async function cleanupActivityLogs(db, startMaxId) {
  if (typeof startMaxId === 'number') {
    await db.query('DELETE FROM activity_logs WHERE id > ?', [startMaxId]);
  }
}

module.exports = {
  getTableCounts,
  getFingerprint,
  takeSnapshot,
  compareSnapshots,
  cleanupActivityLogs
};

