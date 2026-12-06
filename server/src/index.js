
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import dotenv from 'dotenv';
import { db } from './db.js';
import { auth, createToken } from './auth.js';

dotenv.config();

const app = express();

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
    'http://localhost:5173',
    'https://paisapath-1-nm9m.onrender.com',
    'https://finance.devyora.in'
];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests without an Origin header
        // (for example, server-to-server requests)
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const asyncRoute = (fn) =>
    (req, res, next) =>
        Promise.resolve(fn(req, res, next)).catch(next);

const userById = db.prepare(
    'SELECT id,name,email,opening_balance FROM users WHERE id=?'
);

// ==========================================
// VALIDATION SCHEMAS
// ==========================================

const registerSchema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(160),
    password: z.string().min(8).max(100),
    openingBalance: z.coerce.number().min(0).max(1e9).default(0)
});

const transactionSchema = z.object({
    kind: z.enum([
        'income',
        'expense',
        'loan_given',
        'loan_taken',
        'investment',
        'loan_repayment_received',
        'loan_repayment_paid'
    ]),
    amount: z.coerce.number().positive().max(1e9),
    category: z.string().trim().min(1).max(60),
    note: z.string().trim().max(300).optional().default(''),
    person: z.string().trim().max(100).optional().default(''),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

const commitmentSchema = z.object({
    title: z.string().trim().min(1).max(100),
    kind: z.enum([
        'SIP',
        'Chit',
        'EMI',
        'Rent',
        'Insurance',
        'Subscription',
        'Other'
    ]),
    amount: z.coerce.number().positive().max(1e9),
    dueDay: z.coerce.number().int().min(1).max(31),
    category: z.string().trim().max(60).optional().default('')
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const hash = await bcrypt.hash(data.password, 12);

    try {
        const info = db.prepare(
            'INSERT INTO users(name,email,password_hash,opening_balance) VALUES(?,?,?,?)'
        ).run(data.name, email, hash, data.openingBalance);

        const user = userById.get(info.lastInsertRowid);

        res.status(201).json({
            token: createToken(user),
            user
        });

    } catch (e) {
        if (String(e.message).includes('UNIQUE')) {
            return res.status(409).json({
                error: 'An account with this email already exists.'
            });
        }
        throw e;
    }
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const row = db.prepare(
        'SELECT * FROM users WHERE email=?'
    ).get(email);

    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
        return res.status(401).json({
            error: 'Email or password is incorrect.'
        });
    }

    const user = {
        id: row.id,
        name: row.name,
        email: row.email,
        opening_balance: row.opening_balance
    };

    res.json({
        token: createToken(user),
        user
    });
}));

app.get('/api/auth/me', auth, (req, res) => {
    const user = userById.get(req.user.id);

    if (!user) {
        return res.status(401).json({
            error: 'Account not found.'
        });
    }

    res.json({ user });
});

// ==========================================
// TRANSACTION ROUTES
// ==========================================

app.get('/api/transactions', auth, (req, res) => {
    const { month, kind, search } = req.query;

    let sql = 'SELECT * FROM transactions WHERE user_id=?';
    const args = [req.user.id];

    if (month && /^\d{4}-\d{2}$/.test(month)) {
        sql += ' AND substr(date,1,7)=?';
        args.push(month);
    }

    if (kind && [
        'income',
        'expense',
        'loan_given',
        'loan_taken',
        'investment',
        'loan_repayment_received',
        'loan_repayment_paid'
    ].includes(kind)) {
        sql += ' AND kind=?';
        args.push(kind);
    }

    if (search) {
        sql += ' AND (category LIKE ? OR note LIKE ? OR person LIKE ?)';

        const q = `%${String(search).slice(0, 100)}%`;
        args.push(q, q, q);
    }

    sql += ' ORDER BY date DESC,id DESC';

    res.json({
        transactions: db.prepare(sql).all(...args)
    });
});

app.post('/api/transactions', auth, (req, res) => {
    const d = transactionSchema.parse(req.body);

    const r = db.prepare(
        'INSERT INTO transactions(user_id,kind,amount,category,note,person,date) VALUES(?,?,?,?,?,?,?)'
    ).run(
        req.user.id,
        d.kind,
        d.amount,
        d.category,
        d.note,
        d.person,
        d.date
    );

    res.status(201).json({
        transaction: db.prepare(
            'SELECT * FROM transactions WHERE id=?'
        ).get(r.lastInsertRowid)
    });
});

app.delete('/api/transactions/:id', auth, (req, res) => {
    const r = db.prepare(
        'DELETE FROM transactions WHERE id=? AND user_id=?'
    ).run(Number(req.params.id), req.user.id);

    if (!r.changes) {
        return res.status(404).json({
            error: 'Transaction not found.'
        });
    }

    res.json({ ok: true });
});

// ==========================================
// COMMITMENT ROUTES
// ==========================================

app.get('/api/commitments', auth, (req, res) => {
    const month = String(
        req.query.month || new Date().toISOString().slice(0, 7)
    );

    const rows = db.prepare(`
        SELECT c.*,
        CASE WHEN p.id IS NULL THEN 0 ELSE 1 END AS paid
        FROM commitments c
        LEFT JOIN commitment_payments p
        ON p.commitment_id=c.id AND p.month_key=?
        WHERE c.user_id=? AND c.active=1
        ORDER BY c.due_day
    `).all(month, req.user.id);

    res.json({ commitments: rows });
});

app.post('/api/commitments', auth, (req, res) => {
    const d = commitmentSchema.parse(req.body);

    const r = db.prepare(
        'INSERT INTO commitments(user_id,title,kind,amount,due_day,category) VALUES(?,?,?,?,?,?)'
    ).run(
        req.user.id,
        d.title,
        d.kind,
        d.amount,
        d.dueDay,
        d.category
    );

    res.status(201).json({
        commitment: db.prepare(
            'SELECT * FROM commitments WHERE id=?'
        ).get(r.lastInsertRowid)
    });
});

app.patch('/api/commitments/:id/paid', auth, (req, res) => {
    const month = String(
        req.body.month || new Date().toISOString().slice(0, 7)
    );

    if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({
            error: 'Invalid month.'
        });
    }

    const c = db.prepare(
        'SELECT id FROM commitments WHERE id=? AND user_id=? AND active=1'
    ).get(Number(req.params.id), req.user.id);

    if (!c) {
        return res.status(404).json({
            error: 'Commitment not found.'
        });
    }

    const existing = db.prepare(
        'SELECT id FROM commitment_payments WHERE commitment_id=? AND month_key=?'
    ).get(c.id, month);

    if (existing) {
        db.prepare(
            'DELETE FROM commitment_payments WHERE id=?'
        ).run(existing.id);
    } else {
        db.prepare(
            'INSERT INTO commitment_payments(user_id,commitment_id,month_key) VALUES(?,?,?)'
        ).run(req.user.id, c.id, month);
    }

    res.json({
        ok: true,
        paid: !existing
    });
});

app.delete('/api/commitments/:id', auth, (req, res) => {
    const r = db.prepare(
        'UPDATE commitments SET active=0 WHERE id=? AND user_id=?'
    ).run(Number(req.params.id), req.user.id);

    if (!r.changes) {
        return res.status(404).json({
            error: 'Commitment not found.'
        });
    }

    res.json({ ok: true });
});

// ==========================================
// SUMMARY ROUTE
// ==========================================

app.get('/api/summary', auth, (req, res) => {
    const month = String(
        req.query.month || new Date().toISOString().slice(0, 7)
    );

    if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({
            error: 'Invalid month.'
        });
    }

    const all = db.prepare(
        'SELECT kind,amount FROM transactions WHERE user_id=? AND substr(date,1,7)=?'
    ).all(req.user.id, month);

    const sums = {
        income: 0,
        expense: 0,
        loan_given: 0,
        loan_taken: 0,
        investment: 0,
        loan_repayment_received: 0,
        loan_repayment_paid: 0
    };

    for (const t of all) {
        sums[t.kind] = (sums[t.kind] || 0) + t.amount;
    }

    const balanceRow = db.prepare(`
        SELECT COALESCE(SUM(
            CASE
                WHEN kind IN ('income','loan_taken','loan_repayment_received') THEN amount
                WHEN kind IN ('expense','loan_given','investment','loan_repayment_paid') THEN -amount
                ELSE 0
            END
        ),0) AS net
        FROM transactions WHERE user_id=?
    `).get(req.user.id);

    const user = userById.get(req.user.id);

    const balance =
        Number(user.opening_balance || 0) +
        Number(balanceRow.net || 0);

    const commitments = db.prepare(`
        SELECT c.amount,
        CASE WHEN p.id IS NULL THEN 0 ELSE 1 END paid
        FROM commitments c
        LEFT JOIN commitment_payments p
        ON p.commitment_id=c.id AND p.month_key=?
        WHERE c.user_id=? AND c.active=1
    `).all(month, req.user.id);

    const due = commitments.reduce(
        (s, c) => s + (c.paid ? 0 : c.amount), 0
    );

    const paid = commitments.reduce(
        (s, c) => s + (c.paid ? c.amount : 0), 0
    );

    res.json({
        month,
        sums,
        balance,
        commitments: {
            total: commitments.reduce((s, c) => s + c.amount, 0),
            due,
            paid,
            count: commitments.length
        },
        transactionCount: all.length
    });
});

// ==========================================
// EXCEL EXPORT ROUTE
// ==========================================

app.get('/api/export.xlsx', auth, asyncRoute(async (req, res) => {
    const month = String(
        req.query.month || new Date().toISOString().slice(0, 7)
    );

    if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({
            error: 'Invalid month.'
        });
    }

    const user = userById.get(req.user.id);

    const tx = db.prepare(
        'SELECT date,kind,category,amount,person,note FROM transactions WHERE user_id=? AND substr(date,1,7)=? ORDER BY date'
    ).all(req.user.id, month);

    const commitments = db.prepare(
        'SELECT title,kind,amount,due_day,category FROM commitments WHERE user_id=? AND active=1 ORDER BY due_day'
    ).all(req.user.id);

    const wb = new ExcelJS.Workbook();

    wb.creator = 'PaisaPath';
    wb.created = new Date();

    const sheet = wb.addWorksheet('Transactions');

    sheet.columns = [
        { header: 'Date', key: 'date', width: 15 },
        { header: 'Type', key: 'kind', width: 25 },
        { header: 'Category', key: 'category', width: 22 },
        { header: 'Amount (INR)', key: 'amount', width: 16 },
        { header: 'Person', key: 'person', width: 24 },
        { header: 'Note', key: 'note', width: 38 }
    ];

    sheet.addRows(tx);
    sheet.getRow(1).font = {
        bold: true,
        color: { argb: 'FFFFFFFF' }
    };

    sheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF6F35C7' }
    };

    sheet.autoFilter = 'A1:F1';

    const summary = wb.addWorksheet('Monthly Summary');

    summary.addRows([
        ['PaisaPath Monthly Summary', month],
        ['Account Holder', user.name],
        ['Opening Balance', user.opening_balance],
        ['Transactions in month', tx.length]
    ]);

    summary.getColumn(1).width = 28;
    summary.getColumn(2).width = 24;

    const cs = wb.addWorksheet('SIPs & Commitments');

    cs.columns = [
        { header: 'Name', key: 'title', width: 28 },
        { header: 'Type', key: 'kind', width: 18 },
        { header: 'Monthly Amount (INR)', key: 'amount', width: 22 },
        { header: 'Due Day', key: 'due_day', width: 14 },
        { header: 'Category', key: 'category', width: 22 }
    ];

    cs.addRows(commitments);

    cs.getRow(1).font = {
        bold: true,
        color: { argb: 'FFFFFFFF' }
    };

    cs.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF6F35C7' }
    };

    res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    res.setHeader(
        'Content-Disposition',
        `attachment; filename="paisapath-${month}.xlsx"`
    );

    await wb.xlsx.write(res);
    res.end();
}));

// ==========================================
// ERROR HANDLING
// ==========================================

app.use((err, _req, res, _next) => {
    if (err instanceof z.ZodError) {
        return res.status(400).json({
            error: err.issues[0]?.message || 'Please check your input.'
        });
    }

    console.error(err);

    res.status(500).json({
        error: 'Something went wrong. Please try again.'
    });
});

// ==========================================
// START SERVER
// ==========================================

const port = Number(process.env.PORT || 4000);

app.listen(port, () => {
    console.log(`PaisaPath API running at http://localhost:${port}`);
});
