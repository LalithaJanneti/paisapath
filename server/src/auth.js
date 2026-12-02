import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();
const secret = process.env.JWT_SECRET || 'dev-only-change-this-secret';
export function createToken(user) { return jwt.sign({ id: user.id, email: user.email }, secret, { expiresIn: '7d' }); }
export function auth(req, res, next) {
 const header = req.headers.authorization || '';
 const token = header.startsWith('Bearer ') ? header.slice(7) : '';
 if (!token) return res.status(401).json({ error: 'Please sign in to continue.' });
 try { req.user = jwt.verify(token, secret); next(); }
 catch { return res.status(401).json({ error: 'Your session expired. Please sign in again.' }); }
}
