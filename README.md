# PaisaPath — Full-stack personal finance tracker

A responsive finance tracker inspired by the provided lavender/purple dashboard. Built with React + TypeScript + Vite, Node.js + Express, SQLite, JWT authentication and ExcelJS exports.

## Requirements
- Node.js 20 or newer (18.18+ may also work)
- npm

## Folder layout
```
paisapath-fullstack/
  client/       React + TypeScript website
  server/       Express API + SQLite database
```

## 1) Start the backend
```bash
cd server
npm install
cp .env.example .env
```
Open `server/.env` and change `JWT_SECRET` to a long random secret. Then run:
```bash
npm run dev
```
The API runs at `http://localhost:4000` and creates `server/paisapath.sqlite` automatically.

## 2) Start the frontend (new terminal)
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173`.

If your API is hosted somewhere else, create `client/.env`:
```
VITE_API_URL=https://your-api-domain.com/api
```

## Included features
- Sign up / sign in / sign out (bcrypt password hashing, JWT session)
- Personal opening bank balance
- Add and delete income, expense, loan given/taken, investment and loan repayment transactions
- Monthly dashboard, estimated live balance, expense category bars and money overview chart
- Search transactions and select a month
- Create recurring SIP, chit, EMI, rent, insurance, subscription and other commitments
- Mark commitments paid or pending separately for each month
- Export selected month's transactions and recurring commitments to a real Excel `.xlsx` workbook
- Responsive desktop/mobile navigation

## Financial calculation notes
- The bank balance is opening balance plus recorded cash inflows minus recorded cash outflows across all dates.
- Income, loan received and repayments received increase balance.
- Expenses, investments, loans given and repayments paid decrease balance.
- Monthly SIP/chit/commitment records are reminders and are **not automatically deducted** from the bank balance. Record the actual payment as an investment/expense transaction to update balance. This avoids double-counting.
- This is a manual tracker, not a bank-connected application. Users enter records themselves.

## Before public deployment
- Set a strong `JWT_SECRET` and secure environment variables.
- Use HTTPS, restrict CORS to your deployed frontend, and add rate limiting / account recovery.
- Back up the SQLite database, or use a managed PostgreSQL database for multi-instance deployment.
- Consider adding transaction edit, recurring auto-generation, audit logs and stronger validation.
