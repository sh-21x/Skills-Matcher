const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3042;

// إعدادات قاعدة البيانات
const db = new sqlite3.Database('./database/db.sqlite', (err) => {
  if (err) console.error('DB error:', err);
  else console.log('✅ Connected to SQLite database');
});

// إنشاء الجداول إذا ما كانت موجودة
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    password TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    skill TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rating INTEGER,
    comment TEXT
  )`);
});

// إعدادات الجلسة
app.use(session({
  secret: 'skills-matching-secret',
  resave: false,
  saveUninitialized: true
}));

// إعدادات عامة
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/views', express.static('views'));

// الصفحة الرئيسية
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

// تسجيل الدخول
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  db.get(`SELECT * FROM users WHERE username = ? AND password = ?`, [username, password], (err, user) => {
    if (user) {
      req.session.userId = user.id;
      res.redirect('/views/dashboard.html');
    } else {
      res.send('خطأ في اسم المستخدم أو كلمة المرور');
    }
  });
});

// تسجيل مستخدم جديد
app.post('/register', (req, res) => {
  const { username, password } = req.body;
  db.run(`INSERT INTO users (username, password) VALUES (?, ?)`, [username, password], function(err) {
    if (err) return res.send('خطأ في التسجيل');
    res.redirect('/');
  });
});

// حفظ المهارات
app.post('/save-skills', (req, res) => {
  const userId = req.session.userId;
  const skills = req.body.skills.split(',');
  skills.forEach(skill => {
    db.run(`INSERT INTO skills (user_id, skill) VALUES (?, ?)`, [userId, skill.trim()]);
  });
  res.redirect('/views/dashboard.html');
});

// إرسال تقييم
app.post('/feedback', (req, res) => {
  const { rating, comment } = req.body;
  db.run(`INSERT INTO feedback (rating, comment) VALUES (?, ?)`, [rating, comment]);
  res.redirect('/views/feedback.html');
});

// اقتراح الوظيفة بناء على المهارات
app.post('/suggest-job', (req, res) => {
  const selectedSkills = Array.isArray(req.body.skills) ? req.body.skills : [req.body.skills];

  let job = 'لم يتم التعرف على الوظيفة';
  let companies = [];

  const skillMap = {
    'برمجة': { job: 'مطور برامج', companies: ['Google', 'Microsoft', 'Oracle'] },
    'تصميم': { job: 'مصمم واجهات', companies: ['Adobe', 'Behance', 'Fiverr'] },
    'تحليل بيانات': { job: 'محلل بيانات', companies: ['IBM', 'Tableau', 'SAP'] },
    'تسويق رقمي': { job: 'أخصائي تسويق رقمي', companies: ['Meta', 'HubSpot', 'Mailchimp'] },
    'إدارة مشاريع': { job: 'مدير مشاريع', companies: ['Asana', 'Basecamp', 'Jira'] },
    'دعم فني': { job: 'أخصائي دعم فني', companies: ['Dell', 'HP', 'Lenovo'] },
    'ذكاء اصطناعي': { job: 'مهندس ذكاء اصطناعي', companies: ['OpenAI', 'NVIDIA', 'DeepMind'] },
    'كتابة محتوى': { job: 'كاتب محتوى', companies: ['Upwork', 'Fiverr', 'Medium'] },
    'تحسين محركات البحث': { job: 'خبير SEO', companies: ['Moz', 'Ahrefs', 'SEMrush'] },
    'شبكات': { job: 'مهندس شبكات', companies: ['Cisco', 'Juniper', 'Huawei'] }
  };

  const matched = selectedSkills.find(skill => skillMap[skill]);
  if (matched) {
    job = skillMap[matched].job;
    companies = skillMap[matched].companies;
  }

  let html = `<h2>الوظيفة المقترحة: ${job}</h2>`;
  html += '<h3>شركات مقترحة:</h3><ul>' + companies.map(c => `<li>${c}</li>`).join('') + '</ul>';
  res.send(html);
});

// تشغيل السيرفر
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
