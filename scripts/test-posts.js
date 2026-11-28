/**
 * scripts/test-posts.js
 * Kiểm thử tự động API bài viết cá nhân (Module 7 - Phần B & D)
 * Chạy bằng lệnh: npm run test:posts
 */
require('dotenv').config();
const db = require('../src/config/db');
const { takeSnapshot, compareSnapshots, cleanupActivityLogs } = require('./lib/db-snapshot');

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;
let passedCount = 0;
let failedCount = 0;

function report(caseName, isPass, details = '') {
  if (isPass) {
    passedCount++;
    console.log(`  ✔ [PASS] ${caseName}${details ? ' - ' + details : ''}`);
  } else {
    failedCount++;
    console.error(`  ✖ [FAIL] ${caseName} => ${details}`);
  }
}

async function loginUser(email, password = 'Share@2026') {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const cookie = res.headers.get('set-cookie') || '';
  const match = cookie.match(/token=([^;]+)/);
  return match ? match[1] : '';
}

async function runTests() {
  console.log('================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ API BÀI VIẾT CÁ NHÂN (TEST:POSTS)');
  console.log(`Target: ${BASE_URL}`);
  console.log('================================================================\n');

  const beforeSnapshot = await takeSnapshot(db);

  try {
    const customerToken = await loginUser('khachhang@gmail.com');
    const expertToken = await loginUser('jean.christine@sharevn.org'); // expert id 3
    const adminToken = await loginUser('admin@sharevn.org');

    const createdPostIds = [];

    // 1. Chưa đăng nhập 401
    const unauthRes = await fetch(`${BASE_URL}/api/posts/my`);
    report('1. GET /api/posts/my khi chưa đăng nhập trả về HTTP 401', unauthRes.status === 401, `Status: ${unauthRes.status}`);

    // 2. Admin gọi API bài viết cá nhân trả về 403
    const adminMyRes = await fetch(`${BASE_URL}/api/posts/my`, {
      headers: { Cookie: `token=${adminToken}` }
    });
    report('2. Admin gọi GET /api/posts/my trả về HTTP 403', adminMyRes.status === 403, `Status: ${adminMyRes.status}`);

    // 3. Validation: title quá ngắn (< 5) hoặc content quá ngắn (< 50) trả 400
    const shortTitleRes = await fetch(`${BASE_URL}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
      body: JSON.stringify({
        title: 'Hi',
        content: 'Nội dung bài viết mẫu hợp lệ có độ dài hơn năm mươi ký tự để kiểm tra trường tiêu đề ngắn.'
      })
    });
    report('3.1 POST /api/posts tiêu đề quá ngắn (< 5 ký tự) trả HTTP 400', shortTitleRes.status === 400, `Status: ${shortTitleRes.status}`);

    const shortContentRes = await fetch(`${BASE_URL}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
      body: JSON.stringify({
        title: 'Tiêu đề bài viết hợp lệ',
        content: 'Nội dung quá ngắn'
      })
    });
    report('3.2 POST /api/posts nội dung quá ngắn (< 50 ký tự) trả HTTP 400', shortContentRes.status === 400, `Status: ${shortContentRes.status}`);

    // 4. Tạo bài hợp lệ 201: pending, category=topic dù gửi category='activity', status='approved', author_id=1
    const validPostRes = await fetch(`${BASE_URL}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
      body: JSON.stringify({
        title: 'Trải nghiệm vượt qua khủng hoảng tâm lý đầu đời',
        summary: 'Tóm tắt trải nghiệm thực tế chia sẻ cùng cộng đồng.',
        content: 'Đây là nội dung chia sẻ chi tiết về hành trình vượt qua khủng hoảng tâm lý bản thân trong giai đoạn khó khăn nhất, kéo dài hơn năm mươi ký tự.',
        category: 'activity',
        status: 'approved',
        author_id: 1
      })
    });
    const validPostData = await validPostRes.json();
    const newPostId = validPostData.post?.id;
    if (newPostId) createdPostIds.push(newPostId);

    // Kiểm tra trực tiếp trong DB xem các trường thừa có bị bỏ qua không
    let dbPost = null;
    if (newPostId) {
      const [rows] = await db.query('SELECT * FROM posts WHERE id = ?', [newPostId]);
      dbPost = rows[0];
    }

    report(
      '4. POST /api/posts tạo bài hợp lệ: HTTP 201, category luôn là topic, status=pending, author lấy từ token',
      validPostRes.status === 201 && dbPost && dbPost.category === 'topic' && dbPost.status === 'pending' && dbPost.author_id === 2,
      `Status: ${validPostRes.status}, Category: ${dbPost?.category}, Status: ${dbPost?.status}, AuthorId: ${dbPost?.author_id}`
    );

    // 5. Payload XSS "<script>alert(1)</script>" được lưu nguyên dạng text
    const xssTitle = 'Tiêu đề kiểm tra <script>alert(1)</script>';
    const xssContent = 'Nội dung kiểm tra có chứa mã độc <script>alert("xss")</script> phải được lưu nguyên văn.';
    const xssRes = await fetch(`${BASE_URL}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
      body: JSON.stringify({ title: xssTitle, content: xssContent })
    });
    const xssData = await xssRes.json();
    const xssPostId = xssData.post?.id;
    if (xssPostId) createdPostIds.push(xssPostId);

    const [xssRows] = await db.query('SELECT title, content FROM posts WHERE id = ?', [xssPostId]);
    report(
      '5. Payload "<script>alert(1)</script>" lưu nguyên dạng text thuần trong DB',
      xssRows.length > 0 && xssRows[0].title === xssTitle && xssRows[0].content === xssContent,
      `Lưu nguyên văn: ${xssRows[0]?.title === xssTitle}`
    );

    // 6. Giới hạn tối đa 5 bài pending cùng lúc (409 nếu vượt)
    // Hiện tại khachhang@gmail.com có: 2 bài vừa tạo (đều pending).
    // Tạo thêm 3 bài nữa để đạt 5 bài pending:
    for (let i = 1; i <= 3; i++) {
      const r = await fetch(`${BASE_URL}/api/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
        body: JSON.stringify({
          title: `Bài viết pending bổ sung số ${i} của khách hàng`,
          content: 'Nội dung bài viết để kiểm tra giới hạn năm bài viết chờ duyệt cùng một thời điểm của tác giả.'
        })
      });
      const d = await r.json();
      if (d.post?.id) createdPostIds.push(d.post.id);
    }

    // Bài thứ 6 pending sẽ bị 409
    const limitRes = await fetch(`${BASE_URL}/api/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
      body: JSON.stringify({
        title: 'Bài viết pending thứ 6 vượt giới hạn',
        content: 'Nội dung bài viết vượt quá giới hạn 5 bài chờ duyệt cùng lúc của người dùng.'
      })
    });
    report(
      '6. Vượt quá 5 bài viết pending cùng lúc trả về HTTP 409',
      limitRes.status === 409,
      `Status: ${limitRes.status}`
    );

    // 7. GET /api/posts/my chỉ trả bài của chính mình
    const myRes = await fetch(`${BASE_URL}/api/posts/my`, {
      headers: { Cookie: `token=${customerToken}` }
    });
    const myData = await myRes.json();
    const myPosts = myData.posts || [];
    // Trong seed khachhang có bài 10 (rejected) + 5 bài pending vừa tạo = 6 bài
    const onlyOwnPosts = myPosts.every(p => createdPostIds.includes(p.id) || p.id === 10);
    report(
      '7. GET /api/posts/my chỉ trả bài của chính người dùng đăng nhập',
      myRes.status === 200 && myPosts.length >= 5 && onlyOwnPosts,
      `Số bài của tôi: ${myPosts.length}, 100% thuộc sở hữu: ${onlyOwnPosts}`
    );

    // 8. Tác giả khác sửa / xóa bài người khác trả về 404
    const diffAuthorEditRes = await fetch(`${BASE_URL}/api/posts/${newPostId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${expertToken}` },
      body: JSON.stringify({
        title: 'Chuyên gia cố ý sửa bài của khách hàng',
        content: 'Nội dung sửa trái phép phải bị từ chối trả về 404 để bảo mật.'
      })
    });
    report(
      '8.1 Tác giả khác cố ý sửa bài người khác trả về HTTP 404',
      diffAuthorEditRes.status === 404,
      `Status: ${diffAuthorEditRes.status}`
    );

    const diffAuthorDelRes = await fetch(`${BASE_URL}/api/posts/${newPostId}`, {
      method: 'DELETE',
      headers: { Cookie: `token=${expertToken}` }
    });
    report(
      '8.2 Tác giả khác cố ý xóa bài người khác trả về HTTP 404',
      diffAuthorDelRes.status === 404,
      `Status: ${diffAuthorDelRes.status}`
    );

    // 9. Sửa bài approved thì tự động chuyển về pending và xóa reviewed_by, rejection_reason
    // Giả lập admin duyệt bài newPostId:
    await db.query(
      "UPDATE posts SET status = 'approved', reviewed_by = 1, reviewed_at = NOW() WHERE id = ?",
      [newPostId]
    );

    // Kiểm tra bài đã approved xuất hiện ở API công khai /api/posts
    const pubCheck1 = await fetch(`${BASE_URL}/api/posts/${newPostId}`);
    const pubCheck1Data = await pubCheck1.json();
    report(
      '9.1 Bài sau khi được admin duyệt (approved) xuất hiện trên API công khai /api/posts/:id',
      pubCheck1.status === 200 && pubCheck1Data.post?.id === newPostId,
      `Status: ${pubCheck1.status}, ID: ${pubCheck1Data.post?.id}`
    );

    // Tác giả sửa bài đã duyệt
    const editApprovedRes = await fetch(`${BASE_URL}/api/posts/${newPostId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${customerToken}` },
      body: JSON.stringify({
        title: 'Tiêu đề bài viết sau khi được tác giả cập nhật lại',
        content: 'Nội dung bài viết đã được chỉnh sửa bổ sung thêm thông tin chi tiết.'
      })
    });

    const [recheckRows] = await db.query('SELECT status, reviewed_by, reviewed_at, rejection_reason FROM posts WHERE id = ?', [newPostId]);
    const recheckPost = recheckRows[0];
    report(
      '9.2 Sửa bài approved: tự động về pending và xóa reviewed_by, reviewed_at, rejection_reason',
      editApprovedRes.status === 200 && recheckPost.status === 'pending' && recheckPost.reviewed_by === null && recheckPost.rejection_reason === null,
      `Status: ${recheckPost.status}, ReviewedBy: ${recheckPost.reviewed_by}`
    );

    // Bài pending lập tức biến mất khỏi API công khai
    const pubCheck2 = await fetch(`${BASE_URL}/api/posts/${newPostId}`);
    report(
      '9.3 Bài đang pending KHÔNG xuất hiện trên API công khai (trả HTTP 404)',
      pubCheck2.status === 404,
      `Status: ${pubCheck2.status}`
    );

    // 10. Luồng admin từ chối có lý do: tác giả thấy rejection_reason ở /my
    const rejectReasonText = 'Nội dung bài viết chưa phù hợp với định hướng chuyên môn của SHARE.';
    await fetch(`${BASE_URL}/api/admin/posts/${newPostId}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: `token=${adminToken}` },
      body: JSON.stringify({
        status: 'rejected',
        rejection_reason: rejectReasonText
      })
    });

    const myRecheckRes = await fetch(`${BASE_URL}/api/posts/my`, {
      headers: { Cookie: `token=${customerToken}` }
    });
    const myRecheckData = await myRecheckRes.json();
    const rejectedPost = (myRecheckData.posts || []).find(p => p.id === newPostId);
    report(
      '10. Admin từ chối bài có lý do: Tác giả thấy rejection_reason đầy đủ tại GET /api/posts/my',
      rejectedPost && rejectedPost.status === 'rejected' && rejectedPost.rejection_reason === rejectReasonText,
      `Status: ${rejectedPost?.status}, Lý do: "${rejectedPost?.rejection_reason}"`
    );

    // 11. Xóa thật bài viết
    const delRes = await fetch(`${BASE_URL}/api/posts/${newPostId}`, {
      method: 'DELETE',
      headers: { Cookie: `token=${customerToken}` }
    });
    const [delCheckRows] = await db.query('SELECT id FROM posts WHERE id = ?', [newPostId]);
    report(
      '11. DELETE /api/posts/:id xóa thật bài viết khỏi CSDL',
      delRes.status === 200 && delCheckRows.length === 0,
      `Status: ${delRes.status}, Còn trong DB: ${delCheckRows.length > 0}`
    );

    // Dọn dẹp các bài còn lại tạo ra trong quá trình test
    for (const pid of createdPostIds) {
      await db.query('DELETE FROM posts WHERE id = ?', [pid]);
    }

  } finally {
    // Dọn dẹp activity_logs phát sinh
    await cleanupActivityLogs(db, beforeSnapshot.maxLogId);

    // Đối chiếu snapshot CSDL
    console.log('\n--- ĐỐI CHIẾU DẤU VÂN TAY & DỮ LIỆU CƠ SỞ DỮ LIỆU ---');
    const afterSnapshot = await takeSnapshot(db);
    const comparison = compareSnapshots(beforeSnapshot, afterSnapshot);

    if (comparison.isMatch) {
      console.log('✔ CSDL toàn vẹn: 11 bảng và dấu vân tay trạng thái hoàn toàn khớp trước và sau khi chạy test!');
    } else {
      console.error('✖ CẢNH BÁO: Dữ liệu CSDL có sự sai lệch sau khi chạy test:');
      comparison.diffs.forEach(d => console.error(`  - ${d}`));
      failedCount++;
    }
  }

  console.log('\n================================================================');
  console.log(`KẾT QUẢ KIỂM THỬ: ${passedCount} PASS, ${failedCount} FAIL`);
  console.log('================================================================');

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
