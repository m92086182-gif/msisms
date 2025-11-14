const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// تهيئة قاعدة البيانات
const db = new sqlite3.Database('./database/applications.db', (err) => {
    if (err) {
        console.error('خطأ في فتح قاعدة البيانات:', err.message);
    } else {
        console.log('تم الاتصال بقاعدة البيانات SQLite.');
        
        // إنشاء جدول التقديمات إذا لم يكن موجوداً
        db.run(`CREATE TABLE IF NOT EXISTS applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            age INTEGER NOT NULL,
            country TEXT NOT NULL,
            education TEXT NOT NULL,
            experience TEXT NOT NULL,
            whatsapp TEXT NOT NULL,
            status TEXT DEFAULT 'قيد المراجعة',
            submission_date DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) {
                console.error('خطأ في إنشاء الجدول:', err.message);
            } else {
                console.log('جدول التقديمات جاهز للاستخدام.');
            }
        });
    }
});

// Routes

// الصفحة الرئيسية
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// صفحة الإدارة
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin', 'admin.html'));
});

// API لتقديم طلبات التوظيف
app.post('/api/apply', (req, res) => {
    const { name, age, country, education, experience, whatsapp } = req.body;
    
    // التحقق من البيانات المطلوبة
    if (!name || !age || !country || !education || !experience || !whatsapp) {
        return res.status(400).json({ 
            success: false, 
            message: 'جميع الحقول مطلوبة' 
        });
    }
    
    const sql = `INSERT INTO applications (name, age, country, education, experience, whatsapp) 
                 VALUES (?, ?, ?, ?, ?, ?)`;
    
    db.run(sql, [name, age, country, education, experience, whatsapp], function(err) {
        if (err) {
            console.error('خطأ في إدخال البيانات:', err.message);
            return res.status(500).json({ 
                success: false, 
                message: 'خطأ في حفظ البيانات' 
            });
        }
        
        console.log(`تم إضافة طلب جديد برقم: ${this.lastID}`);
        res.json({ 
            success: true, 
            message: 'تم تقديم طلبك بنجاح وسيتم التواصل معك قريباً',
            applicationId: this.lastID
        });
    });
});

// API للحصول على جميع التقديمات (للوحة الإدارة)
app.get('/api/applications', (req, res) => {
    const sql = `SELECT * FROM applications ORDER BY submission_date DESC`;
    
    db.all(sql, [], (err, rows) => {
        if (err) {
            console.error('خطأ في جلب البيانات:', err.message);
            return res.status(500).json({ 
                success: false, 
                message: 'خطأ في جلب البيانات' 
            });
        }
        
        res.json({
            success: true,
            applications: rows
        });
    });
});

// API لتحديث حالة التقديم
app.put('/api/applications/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    
    const sql = `UPDATE applications SET status = ? WHERE id = ?`;
    
    db.run(sql, [status, id], function(err) {
        if (err) {
            console.error('خطأ في تحديث البيانات:', err.message);
            return res.status(500).json({ 
                success: false, 
                message: 'خطأ في تحديث البيانات' 
            });
        }
        
        if (this.changes === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'لم يتم العثور على الطلب' 
            });
        }
        
        res.json({ 
            success: true, 
            message: 'تم تحديث حالة الطلب بنجاح' 
        });
    });
});

// API لحذف تقديم
app.delete('/api/applications/:id', (req, res) => {
    const { id } = req.params;
    
    const sql = `DELETE FROM applications WHERE id = ?`;
    
    db.run(sql, [id], function(err) {
        if (err) {
            console.error('خطأ في حذف البيانات:', err.message);
            return res.status(500).json({ 
                success: false, 
                message: 'خطأ في حذف البيانات' 
            });
        }
        
        if (this.changes === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'لم يتم العثور على الطلب' 
            });
        }
        
        res.json({ 
            success: true, 
            message: 'تم حذف الطلب بنجاح' 
        });
    });
});

// تشغيل السيرفر
app.listen(PORT, () => {
    console.log(`السيرفر يعمل على http://localhost:${PORT}`);
});

// إغلاق قاعدة البيانات عند إيقاف السيرفر
process.on('SIGINT', () => {
    db.close((err) => {
        if (err) {
            console.error('خطأ في إغلاق قاعدة البيانات:', err.message);
        } else {
            console.log('تم إغلاق قاعدة البيانات.');
        }
        process.exit(0);
    });
});