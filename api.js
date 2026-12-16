// ตัวเชื่อมกับ Apps Script (ไม่ต้องแก้ไฟล์นี้)
(function () {
  const C = window.CLIP_CONFIG || {};
  // หน้าครูเปิดโหมดตัวอย่างได้ด้วย admin.html?demo (ข้อมูลปลอม ไม่แตะข้อมูลจริง)
  const DEMO = !C.API_URL || (/\/admin\.html$/.test(location.pathname) && /[?&]demo(?:[=&]|$)/.test(location.search));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ----- โหมดตัวอย่าง: จำลองเซิร์ฟเวอร์ ไม่มีไฟล์ถูกส่งจริง -----
  const CLASSES = ['ม.3/1','ม.3/2','ม.3/3','ม.3/4','ม.3/5','ม.3/6','ม.3/7','ม.3/8',
                   'ม.6/1','ม.6/2','ม.6/3','ม.6/4','ม.6/5','ม.6/6'];
  const UP = {};
  // จำนวนตัวอย่าง ให้เห็นว่ากล่องแต่ละห้องเต็มไม่เท่ากัน
  const COUNTS = {};
  [3, 0, 7, 12, 1, 5, 0, 9, 22, 14, 6, 18, 2, 10].forEach((n, i) => {
    if (n) COUNTS[CLASSES[i]] = { clips: n, people: Math.max(1, Math.round(n * 0.7)) };
  });
  const TEACHER = { clips: 4, people: 2 };
  const TARGETS = ['นักเรียนทุกคน', 'นักเรียน ม.3 ทุกห้อง', 'นักเรียน ม.6 ทุกห้อง'].concat(CLASSES);
  const SENDERS = {};
  const b64Bytes = s => Math.floor(s.length * 3 / 4) - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0);
  // จดหมายตัวอย่างสำหรับหน้าครู: 1 ฉบับมีได้หลายไฟล์
  let ROW = 1;
  const letter = (id, cls, name, no, desc, files, status, teacher) => files.map(([kind, mb], i) => ({
    to: cls, teacher: !!teacher,
    row: ++ROW, time: '14/12/2569 10:' + (10 + ROW), name, no, desc,
    fileName: kind[0] === 'v' ? 'clip' + i + '.mp4' : 'photo' + i + '.jpg', sizeMB: mb, url: '#',
    fileId: (kind === 'vn' ? 'demo-x' : 'demo-') + ROW, status: status || 'ใหม่', note: '', letter: id,
    mime: kind[0] === 'v' ? 'video/mp4' : 'image/jpeg'
  }));
  const ADMIN = {
    'ม.6/1': [...letter('a1', 'ม.6/1', 'นางสาวใจดี มีสุข', 12, 'ตอนทำการทดลองวิชาเคมี ห้องเราเสียงดังที่สุดในตึกเลย ขอบคุณที่อยู่ด้วยกันมาตลอด 3 ปีนะทุกคน', [['v', 84.2], ['p', 3.1], ['p', 2.4]], 'ใช้ได้'),
              ...letter('a2', 'ม.6/1', 'นายกล้า ทองดี', 5, 'เพื่อนเล่นดนตรีตอนพักกลางวัน', [['v', 132.5]])],
    'ม.3/2': [...letter('b1', 'ม.3/2', 'ด.ญ.ฟ้าใส ใจงาม', 21, 'ห้องเราตอนเช้าก่อนเข้าแถว', [['p', 2.0], ['p', 1.8]])],
    'ม.6/4': [...letter('c1', 'ม.6/4', 'นายภูผา แสงทอง', 30, '', [['p', 5.2]])],
    'ม.6/2': [...letter('d1', 'ม.6/2', 'นายพีระ ใจกล้า', 8, 'ฝากถึงคนที่หลายใจ\nและเพิ่งอกหัก\nอย่าเพิ่งท้อ\nท้อคือกัน', [['p', 2.6]])],
    'ม.3/4': [...letter('e1', 'ม.3/4', 'ด.ช.ต้นกล้า สายลม', 17, 'รวมภาพห้องเราทั้งปี ตั้งแต่วันแรกจนวันสุดท้าย', [['p', 2.1], ['p', 1.9], ['v', 45.0], ['p', 2.2], ['vn', 30.5], ['p', 1.2], ['p', 1.1]])]
  };
  const ADMIN_T = [...letter('t1', 'นักเรียน ม.6 ทุกห้อง', 'ครูสมใจ รักเรียน', '', 'ภาพพวกเธอวันกีฬาสีปีที่แล้ว ครูภูมิใจในทุกคนมาก ขอให้โตไปเป็นคนดีของสังคมนะ', [['p', 2.2], ['v', 60.4]], 'ใช้ได้', true),
                   ...letter('t2', 'ม.3/2', 'ครูธนพล ริมโพธิ์', '', 'คลิปห้องคอมตอนพวกเราทำหุ่นยนต์ด้วยกัน', [['v', 98.0], ['p', 1.4]], 'ใหม่', true)];
  const HUES = [8, 32, 200, 150, 280, 340];
  function demoThumb(id) {
    const n = Number(String(id).replace(/\D/g, '')) || 1;
    if (/x/.test(String(id))) return null; // วีดีโอที่ Drive ยังทำรูปย่อไม่เสร็จ
    const [w, h] = [[640, 480], [480, 640], [405, 720], [720, 405]][n % 4];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, 'hsl(' + HUES[n % 6] + ',70%,72%)'); gr.addColorStop(1, 'hsl(' + (HUES[n % 6] + 40) + ',60%,45%)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < Math.ceil(w / 130); i++) { g.beginPath(); g.arc(70 + i * 120, h - 180 - (i % 2) * 40, 46, 0, 7); g.fill(); g.fillRect(30 + i * 120, h - 140 - (i % 2) * 40, 80, 140); }
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#fff'; g.font = '40px Itim, sans-serif'; g.fillText('รูปตัวอย่าง ' + n, 30, 70);
    return c.toDataURL('image/jpeg', .85);
  }
  const demo = {
    config: () => ({
      title: 'จดหมายถึงห้องเรา',
      intro: 'ส่งคลิปวีดีโอหรือรูปภาพบรรยากาศในห้อง เพื่อน ๆ และการเรียนการสอนของห้องเรา เพื่อนำไปทำวีดีโอปัจฉิมนิเทศ ถ่ายแนวนอนจะสวยที่สุด',
      open: true, maxMB: 500, chunkSize: 8 * 1024 * 1024, classes: CLASSES,
      teacherTargets: TARGETS,
      goal: 20, counts: JSON.parse(JSON.stringify(COUNTS)), teacher: Object.assign({}, TEACHER)
    }),
    counts: () => ({ counts: JSON.parse(JSON.stringify(COUNTS)), teacher: Object.assign({}, TEACHER), goal: 20 }),
    start: r => { const id = String(Math.random()); UP[id] = r.meta; return { uploadId: id, fileName: r.meta.fileName }; },
    chunk: r => {
      const m = UP[r.uploadId], n = r.start + b64Bytes(r.data);
      if (n < m.size) return { done: false, next: n };
      const t = m.role === 'teacher';
      const c = t ? TEACHER : (COUNTS[m.cls] = COUNTS[m.cls] || { clips: 0, people: 0 });
      c.clips++;
      const who = (t ? 'T' : m.cls) + '|' + m.name + '|' + m.no;
      if (!SENDERS[who]) { SENDERS[who] = true; c.people++; }
      return { done: true, fileId: 'demo' };
    },
    status: () => ({ done: false, next: 0 }),
    admin: r => {
      if (r.pw !== 'demo') throw new Error('รหัสผ่านไม่ถูกต้อง (โหมดตัวอย่างใช้รหัส demo)');
      const total = Object.values(ADMIN).reduce((s, a) => s + a.length, 0) + ADMIN_T.length;
      return { groups: CLASSES.map(c => ({ cls: c, items: (ADMIN[c] || []).slice().reverse(), folderUrl: '' })),
               teacher: { cls: 'จากคุณครู', items: ADMIN_T.slice().reverse(), folderUrl: '' }, rootUrl: '#', sheetUrl: '#', total, goal: 20 };
    },
    thumb: r => ({ data: demoThumb(r.fileId) }),
    setStatus: () => true
  };

  async function api(action, payload) {
    const body = Object.assign({ action }, payload || {});
    if (DEMO) {
      await sleep(action === 'chunk' ? 700 : 350);
      return demo[action](body);
    }
    // text/plain ไม่ทำให้เบราว์เซอร์ส่ง preflight จึงเรียก Apps Script ข้ามโดเมนได้
    const res = await fetch(C.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    if (!res.ok) throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ (' + res.status + ')');
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง ตรวจว่า deploy ให้ "ทุกคน" เข้าถึงได้'); }
    if (!j.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด');
    return j.data;
  }

  window.ClipAPI = { api, DEMO, config: C };
})();
