import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, money, currentMonth, dateToday } from './api';
import { ScreenGuard } from './ScreenGuard';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, Pie, PieChart, Cell, XAxis } from 'recharts';
import {
  Wallet, LayoutDashboard, ReceiptText, Handshake, ChartNoAxesCombined, CalendarDays,
  ChartPie, Download, Settings, Bell, Search, Plus, ArrowUpRight, ArrowLeft,
  CircleDollarSign, Landmark, Target, Trash2, CheckCircle2, Clock3, LogOut,
  Menu, X, FileSpreadsheet, Sparkles, TrendingUp, UserRound, LockKeyhole,
  Eye, EyeOff, Home, ChevronDown
} from 'lucide-react';

type User = { id: number; name: string; email: string; opening_balance: number };
type Tx = { id: number; kind: string; amount: number; category: string; note: string; person: string; date: string };
type Commitment = { id: number; title: string; kind: string; amount: number; due_day: number; category: string; paid: number };

const kinds = [
  { value: 'expense', label: 'Expense', tab: 'Expense' },
  { value: 'income', label: 'Income', tab: 'Income' },
  { value: 'loan_given', label: 'Loan given', tab: 'Loan given' },
  { value: 'loan_taken', label: 'Loan taken', tab: 'Loan taken' },
  { value: 'investment', label: 'Investment', tab: 'Invest' },
  { value: 'loan_repayment_received', label: 'Repayment received', tab: 'Repay in' },
  { value: 'loan_repayment_paid', label: 'Loan repayment', tab: 'Repay out' },
];

const categories: Record<string, string[]> = {
  expense: ['Food & Dining', 'Shopping', 'Travel', 'Bills', 'Health', 'Education', 'Personal', 'Other'],
  income: ['Salary', 'Freelance', 'Business', 'Gift', 'Interest', 'Other'],
  loan_given: ['Loan to friend', 'Loan to family', 'Other'],
  loan_taken: ['Loan from friend', 'Loan from family', 'Bank loan', 'Other'],
  investment: ['SIP', 'Chit fund', 'RD', 'Stocks', 'Other'],
  loan_repayment_received: ['Loan return', 'Other'],
  loan_repayment_paid: ['EMI', 'Personal loan', 'Other'],
};

const nav = [
  ['Dashboard', LayoutDashboard],
  ['Transactions', ReceiptText],
  ['Loans & Advances', Handshake],
  ['SIPs & Investments', ChartNoAxesCombined],
  ['Monthly Commitments', CalendarDays],
  ['Reports & Insights', ChartPie],
  ['Download Data', Download],
] as const;

const mobileBottomTabs = [
  ['Dashboard', 'Home', Home],
  ['Transactions', 'History', ReceiptText],
  ['Loans & Advances', 'Loans', Handshake],
  ['Monthly Commitments', 'Plans', CalendarDays],
  ['Reports & Insights', 'Reports', ChartPie],
] as const;

const COLORS = ['#7c45ca', '#f58d9b', '#55b7e9', '#f4b64f', '#55c99a', '#b29aff'];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', openingBalance: '0' });
  const [authKey, setAuthKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [page, setPage] = useState('Dashboard');
  const [month, setMonth] = useState(currentMonth());
  const [summary, setSummary] = useState<any>(null);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmTxId, setConfirmTxId] = useState<number | null>(null);
  const [confirmCommitId, setConfirmCommitId] = useState<number | null>(null);

  const [txForm, setTxForm] = useState({
    kind: 'expense',
    amount: '',
    category: 'Food & Dining',
    date: dateToday(),
    note: '',
    person: '',
  });
  const [commitForm, setCommitForm] = useState({
    title: '',
    kind: 'SIP',
    amount: '',
    dueDay: '10',
    category: '',
  });

  const profileRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  const logout = useCallback((reason?: string) => {
    localStorage.removeItem('paisapath_token');
    setUser(null);
    setSummary(null);
    setTransactions([]);
    setCommitments([]);
    setSearch('');
    setPage('Dashboard');
    setMobileNav(false);
    setProfileOpen(false);
    setConfirmTxId(null);
    setConfirmCommitId(null);
    setAuthForm({ name: '', email: '', password: '', openingBalance: '0' });
    setShowPassword(false);
    setAuthMode('login');
    setAuthKey((k) => k + 1);
    setAuthError(typeof reason === 'string' ? reason : '');
  }, []);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [s, t, c] = await Promise.all([
        api.get('/summary', { params: { month } }),
        api.get('/transactions', { params: { month } }),
        api.get('/commitments', { params: { month } }),
      ]);
      setSummary(s.data);
      setTransactions(t.data.transactions);
      setCommitments(c.data.commitments);
    } catch (e: any) {
      if (e.response?.status !== 401) {
        showToast(e.response?.data?.error || 'Could not load your dashboard.');
      }
    }
  }, [user, month, showToast]);

  useEffect(() => {
    const token = localStorage.getItem('paisapath_token');
    if (!token) return;
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem('paisapath_token'));
  }, []);

  useEffect(() => {
    const onUnauthorized = () => logout('Your session expired. Please sign in again.');
    window.addEventListener('paisapath:unauthorized', onUnauthorized);
    return () => window.removeEventListener('paisapath:unauthorized', onUnauthorized);
  }, [logout]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('touchstart', onOutsideClick);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('touchstart', onOutsideClick);
    };
  }, []);

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setAuthError('');
    const cleanEmail = authForm.email.trim().toLowerCase();
    try {
      const endpoint = authMode === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        authMode === 'register'
          ? {
              name: authForm.name.trim(),
              email: cleanEmail,
              password: authForm.password,
              openingBalance: Number(authForm.openingBalance || 0),
            }
          : { email: cleanEmail, password: authForm.password };
      const r = await api.post(endpoint, payload);
      localStorage.setItem('paisapath_token', r.data.token);
      setUser(r.data.user);
      setAuthForm({ name: '', email: '', password: '', openingBalance: '0' });
      setShowPassword(false);
      setPage('Dashboard');
      showToast(authMode === 'register' ? 'Welcome to PaisaPath!' : 'Welcome back!');
    } catch (e: any) {
      if (!e.response) {
        setAuthError('Cannot reach the server right now. Please check your connection and try again.');
      } else {
        setAuthError(e.response?.data?.error || 'Unable to sign in.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (Number(txForm.amount) <= 0) return showToast('Enter an amount greater than zero.');
    try {
      await api.post('/transactions', { ...txForm, amount: Number(txForm.amount) });
      setTxForm({ ...txForm, amount: '', note: '', person: '' });
      await load();
      showToast('Transaction added successfully!');
    } catch (e: any) {
      showToast(e.response?.data?.error || 'Could not add transaction.');
    }
  }

  async function addCommitment(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/commitments', {
        ...commitForm,
        amount: Number(commitForm.amount),
        dueDay: Number(commitForm.dueDay),
      });
      setCommitForm({ title: '', kind: 'SIP', amount: '', dueDay: '10', category: '' });
      await load();
      showToast('Monthly payment added!');
    } catch (e: any) {
      showToast(e.response?.data?.error || 'Could not add payment.');
    }
  }

  async function togglePaid(c: Commitment) {
    try {
      await api.patch(`/commitments/${c.id}/paid`, { month });
      await load();
      showToast(c.paid ? 'Payment marked pending' : 'Payment marked paid');
    } catch {
      showToast('Could not update payment.');
    }
  }

  async function deleteTx(id: number) {
    if (confirmTxId !== id) {
      setConfirmTxId(id);
      window.setTimeout(() => setConfirmTxId((prev) => (prev === id ? null : prev)), 3500);
      return;
    }
    setConfirmTxId(null);
    try {
      await api.delete(`/transactions/${id}`);
      await load();
      showToast('Transaction deleted.');
    } catch {
      showToast('Could not delete transaction.');
    }
  }

  async function deleteCommitment(id: number) {
    if (confirmCommitId !== id) {
      setConfirmCommitId(id);
      window.setTimeout(() => setConfirmCommitId((prev) => (prev === id ? null : prev)), 3500);
      return;
    }
    setConfirmCommitId(null);
    try {
      await api.delete(`/commitments/${id}`);
      await load();
      showToast('Payment removed.');
    } catch {
      showToast('Could not remove payment.');
    }
  }

  async function downloadExcel() {
    try {
      const r = await api.get('/export.xlsx', { params: { month }, responseType: 'blob' });
      const url = URL.createObjectURL(
        new Blob([r.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `paisapath-${month}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Your Excel report is ready!');
    } catch {
      showToast('Could not download report.');
    }
  }

  const goHome = () => {
    setPage('Dashboard');
    setMobileNav(false);
    setProfileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filtered = useMemo(
    () =>
      transactions.filter((t) =>
        `${t.category} ${t.note} ${t.person} ${t.kind}`.toLowerCase().includes(search.toLowerCase())
      ),
    [transactions, search]
  );

  const sums = summary?.sums || {};
  const spent = (sums.expense || 0) + (sums.investment || 0) + (sums.loan_given || 0) + (sums.loan_repayment_paid || 0);
  const income = (sums.income || 0) + (sums.loan_taken || 0) + (sums.loan_repayment_received || 0);
  const savingsRate = income > 0 ? Math.max(0, Math.round(((income - spent) / income) * 100)) : 0;
  const chartData = [
    { name: 'Income', value: sums.income || 0 },
    { name: 'Expenses', value: sums.expense || 0 },
    { name: 'Investments', value: sums.investment || 0 },
    { name: 'Loans given', value: sums.loan_given || 0 },
    {
      name: 'Savings',
      value: Math.max(0, (sums.income || 0) - (sums.expense || 0) - (sums.investment || 0) - (sums.loan_given || 0)),
    },
  ].filter((x) => x.value > 0);

  const isCurrentMonth = month === currentMonth();

  return (
    <ScreenGuard userEmail={user?.email}>
      {!user ? (
        <main className="auth-screen">
          <div className="auth-blob blob-one" />
          <div className="auth-blob blob-two" />
          <section className="auth-card">
            <div className="brand">
              <div className="brand-mark">
                <Wallet size={26} />
                <TrendingUp size={16} />
              </div>
              <div>
                <b>PaisaPath</b>
                <small>Track • Plan • Grow</small>
              </div>
            </div>
            <div className="auth-art">
              <div className="coin">₹</div>
              <div className="auth-pig">🐷</div>
              <div className="sparkle">
                <Sparkles />
              </div>
            </div>
            <h1>{authMode === 'login' ? 'Welcome back!' : 'Your money journey starts here.'}</h1>
            <p className="muted">
              {authMode === 'login'
                ? 'Your complete financial picture, all in one happy place.'
                : 'Create your free account and give every rupee a purpose.'}
            </p>
            <form key={authKey} onSubmit={submitAuth} className="auth-form" autoComplete="off">
              {authMode === 'register' && (
                <label>
                  Full name
                  <input
                    required
                    minLength={2}
                    autoComplete="off"
                    placeholder="Your name"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  />
                </label>
              )}
              <label>
                Email address
                <input
                  type="email"
                  name={`auth-email-${authKey}`}
                  required
                  inputMode="email"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="you@example.com"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value.trimStart() })}
                />
              </label>
              <label>
                Password
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name={`auth-pass-${authKey}`}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="At least 8 characters"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
              {authMode === 'register' && (
                <label>
                  Current bank balance (₹)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={authForm.openingBalance}
                    onChange={(e) => setAuthForm({ ...authForm, openingBalance: e.target.value })}
                  />
                </label>
              )}
              {authError && <div className="error">{authError}</div>}
              <button type="submit" className="primary full" disabled={busy}>
                {busy ? 'Please wait…' : authMode === 'login' ? 'Sign in to PaisaPath' : 'Create my account'}{' '}
                <ArrowUpRight size={17} />
              </button>
            </form>
            <p className="auth-switch">
              {authMode === 'login' ? 'New to PaisaPath?' : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                  setAuthError('');
                }}
              >
                {authMode === 'login' ? 'Create account' : 'Sign in'}
              </button>
            </p>
            <div className="auth-foot">
              <LockKeyhole size={13} /> Your financial data is private and protected.
            </div>
          </section>
        </main>
      ) : (
        <div className="app-shell">
          <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
            <div className="brand">
              <button type="button" className="brand-home-btn" onClick={goHome}>
                <div className="brand-mark">
                  <Wallet size={26} />
                  <TrendingUp size={16} />
                </div>
                <div>
                  <b>PaisaPath</b>
                  <small>Track • Plan • Grow</small>
                </div>
              </button>
              <button type="button" className="mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu">
                <X />
              </button>
            </div>
            <nav>
              {nav.map(([label, Icon]) => (
                <button
                  type="button"
                  key={label}
                  className={`nav-item ${page === label ? 'active' : ''}`}
                  onClick={() => {
                    setPage(label);
                    setMobileNav(false);
                    if (label === 'Download Data') downloadExcel();
                  }}
                >
                  <Icon size={20} />
                  <span>{label}</span>
                  {label === 'Download Data' && <span className="nav-badge">XLS</span>}
                </button>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <div className="sidebar-illustration">
                <div className="hearts">♡ ✦ ♡</div>
                <div className="girl">👩🏻‍💻</div>
                <div className="pig">🐷</div>
                <strong>
                  Dream big,
                  <br />
                  plan better!
                </strong>
              </div>
              <button
                type="button"
                className="nav-item"
                onClick={() => {
                  setMobileNav(false);
                  showToast('Settings are coming soon.');
                }}
              >
                <Settings size={20} />
                Settings
              </button>
              <button type="button" className="nav-item logout" onClick={() => logout()}>
                <LogOut size={20} />
                Sign out
              </button>
            </div>
          </aside>
          {mobileNav && <div className="scrim" onClick={() => setMobileNav(false)} />}

          <main className="main">
            <header className="topbar">
              <button type="button" className="menu-toggle" onClick={() => setMobileNav(true)} aria-label="Open menu">
                <Menu />
              </button>
              <div className="greeting" onClick={goHome} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && goHome()}>
                <span className="hello-mark">✳</span>
                <div>
                  <h1>
                    Hello, {user.name.split(' ')[0]}! <span>👋</span>
                  </h1>
                  <p>
                    Here's your financial snapshot for{' '}
                    {new Date(`${month}-01T12:00:00`).toLocaleDateString('en-IN', {
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </div>
              <div className="top-actions">
                <div className="searchbox">
                  <Search size={17} />
                  <input
                    placeholder="Search transactions…"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      if (page !== 'Transactions') setPage('Transactions');
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="icon-button"
                  title="Notifications"
                  aria-label="Monthly Commitments"
                  onClick={() => setPage('Monthly Commitments')}
                >
                  <Bell size={20} />
                  <i />
                </button>
                <div className="user-menu-wrap" ref={profileRef}>
                  <button
                    type="button"
                    className="user-chip"
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-expanded={profileOpen}
                    title="Account menu"
                  >
                    <span>{user.name.charAt(0).toUpperCase()}</span>
                    <b>{user.name.split(' ')[0]}</b>
                    <ChevronDown size={14} className="chip-caret" />
                  </button>
                  {profileOpen && (
                    <div className="user-dropdown" role="menu">
                      <div className="user-dropdown-info">
                        <b>{user.name}</b>
                        <small>{user.email}</small>
                      </div>
                      <button type="button" className="user-dropdown-logout" onClick={() => logout()}>
                        <LogOut size={16} /> Sign out
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="icon-button logout-chip-btn"
                  onClick={() => logout()}
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </header>

            <div className="month-row">
              <div className="month-label">
                <CalendarDays size={17} />
                <span>Monthly view</span>
              </div>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>

            {page === 'Dashboard' || page === 'Download Data' ? (
              <>
                <section className="stats-grid">
                  <Stat icon={<CircleDollarSign />} label="Total Income" value={money(sums.income || 0)} tone="green" hint="Money received this month" />
                  <Stat icon={<Wallet />} label="Total Spent" value={money(sums.expense || 0)} tone="pink" hint="Your daily expenses" />
                  <Stat
                    icon={<Landmark />}
                    label="Remaining Balance"
                    value={money(summary?.balance ?? user.opening_balance)}
                    tone="purple"
                    hint="Estimated across all records"
                  />
                  <Stat icon={<Target />} label="Savings Rate" value={`${savingsRate}%`} tone="teal" hint="Income left after outflows" />
                </section>
                <section className="dashboard-grid">
                  <div className="left-column">
                    <div className="panel overview-panel">
                      <div className="panel-heading">
                        <div>
                          <span className="heading-icon">
                            <ChartNoAxesCombined />
                          </span>
                          <h2>Money Overview</h2>
                        </div>
                        <div className="segmented">
                          <button type="button" className={isCurrentMonth ? '' : 'selected'}>
                            Selected
                          </button>
                          <button type="button" className={isCurrentMonth ? 'selected' : ''} onClick={() => setMonth(currentMonth())}>
                            Current
                          </button>
                        </div>
                      </div>
                      <div className="overview-content">
                        <div className="chart-wrap">
                          <ResponsiveContainer width="100%" height={210}>
                            <PieChart>
                              <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={3}>
                                {chartData.map((_, i) => (
                                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip formatter={(v: any) => money(Number(v))} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="chart-center">
                            <b>{money(sums.income || 0)}</b>
                            <span>Income</span>
                          </div>
                        </div>
                        <div className="legend-list">
                          {chartData.map((item, i) => (
                            <div className="legend-row" key={item.name}>
                              <span className="legend-dot" style={{ background: COLORS[i % COLORS.length] }} />
                              <span>{item.name}</span>
                              <b>{money(item.value)}</b>
                            </div>
                          ))}
                          {chartData.length === 0 && <p className="empty-small">Add your first transaction to see your money map.</p>}
                        </div>
                        <div className="overview-note">
                          <div className="jar">
                            🫙<span>₹</span>
                          </div>
                          <b>{savingsRate >= 20 ? 'You are on track!' : 'Every little step counts!'}</b>
                          <small>Keep giving your money a purpose 💜</small>
                        </div>
                      </div>
                    </div>
                    <div className="two-panels">
                      <div className="panel mini-panel">
                        <div className="panel-heading">
                          <div>
                            <span className="heading-icon green-text">
                              <TrendingUp />
                            </span>
                            <h2>SIPs & Commitments</h2>
                          </div>
                          <button type="button" className="text-link" onClick={() => setPage('Monthly Commitments')}>
                            View all →
                          </button>
                        </div>
                        <div className="mini-cards">
                          {commitments.slice(0, 2).map((c) => (
                            <div className="mini-card" key={c.id}>
                              <div className="mini-icon">{c.kind === 'SIP' ? '📈' : c.kind === 'Chit' ? '🪙' : '📅'}</div>
                              <span>Next {c.kind} payment</span>
                              <b>{money(c.amount)}</b>
                              <small>
                                Due on {c.due_day}{' '}
                                {new Date(`${month}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'short' })}
                              </small>
                              <button type="button" className={`paid-mini ${c.paid ? 'done' : ''}`} onClick={() => togglePaid(c)}>
                                {c.paid ? 'Paid ✓' : 'Mark paid'}
                              </button>
                            </div>
                          ))}
                          {commitments.length === 0 && <div className="empty-small">Add your monthly SIP or chit payment below.</div>}
                        </div>
                      </div>
                      <div className="panel mini-panel loans-panel">
                        <div className="panel-heading">
                          <div>
                            <span className="heading-icon gold-text">
                              <Handshake />
                            </span>
                            <h2>Loans & Advances</h2>
                          </div>
                          <button type="button" className="text-link" onClick={() => setPage('Loans & Advances')}>
                            View all →
                          </button>
                        </div>
                        <div className="loan-tiles">
                          <div>
                            <span>Money given</span>
                            <b>{money(sums.loan_given || 0)}</b>
                            <small>To others</small>
                          </div>
                          <div>
                            <span>Money taken</span>
                            <b>{money(sums.loan_taken || 0)}</b>
                            <small>From others</small>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="two-panels bottom-panels">
                      <div className="panel mini-panel">
                        <div className="panel-heading">
                          <div>
                            <span className="heading-icon">
                              <ChartPie />
                            </span>
                            <h2>Monthly Expense Tracker</h2>
                          </div>
                          <button type="button" className="text-link" onClick={() => setPage('Transactions')}>
                            Details →
                          </button>
                        </div>
                        <ExpenseBars transactions={transactions} />
                      </div>
                      <div className="panel export-panel">
                        <div className="panel-heading">
                          <div>
                            <span className="heading-icon">
                              <Download />
                            </span>
                            <h2>Download Your Report</h2>
                          </div>
                        </div>
                        <p>Get your complete financial track as an Excel file.</p>
                        <button type="button" className="excel-button" onClick={downloadExcel}>
                          <FileSpreadsheet size={20} /> Download Excel Report <ArrowUpRight size={17} />
                        </button>
                        <div className="export-art">
                          📊 <span> XLS</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <aside className="right-column">
                    <div className="panel add-panel">
                      <div className="add-heading">
                        <Plus size={22} />
                        <h2>Add Transaction</h2>
                        <Sparkles size={18} />
                      </div>
                      <form onSubmit={addTransaction} className="transaction-form">
                        <div className="kind-tabs">
                          {kinds.map((k) => (
                            <button
                              type="button"
                              key={k.value}
                              className={txForm.kind === k.value ? 'chosen' : ''}
                              onClick={() => setTxForm({ ...txForm, kind: k.value, category: categories[k.value][0] })}
                            >
                              {k.tab}
                            </button>
                          ))}
                        </div>
                        <label className="field">
                          <span>₹</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0.01"
                            step="0.01"
                            required
                            placeholder="Amount (₹)"
                            value={txForm.amount}
                            onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          <ReceiptText size={17} />
                          <select value={txForm.category} onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}>
                            {(categories[txForm.kind] || ['Other']).map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        {['loan_given', 'loan_taken', 'loan_repayment_received', 'loan_repayment_paid'].includes(txForm.kind) && (
                          <label className="field">
                            <UserRound size={17} />
                            <input
                              placeholder="Person / lender (optional)"
                              value={txForm.person}
                              onChange={(e) => setTxForm({ ...txForm, person: e.target.value })}
                            />
                          </label>
                        )}
                        <label className="field">
                          <CalendarDays size={17} />
                          <input
                            type="date"
                            required
                            value={txForm.date}
                            onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          <ReceiptText size={17} />
                          <input
                            placeholder="Add a note (optional)"
                            value={txForm.note}
                            onChange={(e) => setTxForm({ ...txForm, note: e.target.value })}
                          />
                        </label>
                        <button type="submit" className="primary full">
                          Add Transaction <ArrowUpRight size={17} />
                        </button>
                      </form>
                    </div>
                    <div className="panel upcoming-panel">
                      <div className="panel-heading">
                        <div>
                          <span className="heading-icon">
                            <CalendarDays />
                          </span>
                          <h2>Upcoming Payments</h2>
                        </div>
                        <button type="button" className="text-link" onClick={() => setPage('Monthly Commitments')}>
                          View all →
                        </button>
                      </div>
                      {commitments.slice(0, 4).map((c) => (
                        <div className="upcoming-row" key={c.id}>
                          <div className={`upcoming-icon ${c.paid ? 'green-bg' : ''}`}>
                            {c.kind === 'SIP' ? '📈' : c.kind === 'Chit' ? '🪙' : '🏠'}
                          </div>
                          <div className="upcoming-name">
                            <b>{c.title}</b>
                            <small>
                              {c.kind} • {c.paid ? 'Paid' : 'Pending'}
                            </small>
                          </div>
                          <strong>{money(c.amount)}</strong>
                          <span className="date-pill">
                            {c.due_day} {new Date(`${month}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'short' })}
                          </span>
                        </div>
                      ))}
                      {commitments.length === 0 && (
                        <div className="empty-small">No payments yet. Add your SIPs and recurring payments.</div>
                      )}
                      <button type="button" className="add-commitment-link" onClick={() => setPage('Monthly Commitments')}>
                        <Plus size={16} /> Add monthly payment
                      </button>
                    </div>
                  </aside>
                </section>
              </>
            ) : null}

            {page === 'Transactions' && (
              <section className="panel page-panel">
                <BackHomeBar onBack={goHome} />
                <div className="panel-heading">
                  <div>
                    <span className="heading-icon">
                      <ReceiptText />
                    </span>
                    <h2>Transactions</h2>
                  </div>
                  <span className="count-pill">{filtered.length} records</span>
                </div>
                <div className="page-search">
                  <Search size={16} />
                  <input
                    placeholder="Search category, note, or person…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button type="button" className="clear-search" onClick={() => setSearch('')} aria-label="Clear search">
                      <X size={15} />
                    </button>
                  )}
                </div>
                <TransactionTable rows={filtered} confirmId={confirmTxId} onDelete={deleteTx} />
              </section>
            )}

            {page === 'Loans & Advances' && (
              <section className="panel page-panel">
                <BackHomeBar onBack={goHome} />
                <div className="panel-heading">
                  <div>
                    <span className="heading-icon">
                      <Handshake />
                    </span>
                    <h2>Loans & Advances</h2>
                  </div>
                </div>
                <div className="loan-summary-grid">
                  <div>
                    <small>Total money given</small>
                    <b>{money(sums.loan_given || 0)}</b>
                  </div>
                  <div>
                    <small>Total money taken</small>
                    <b>{money(sums.loan_taken || 0)}</b>
                  </div>
                  <div>
                    <small>Repayments received</small>
                    <b>{money(sums.loan_repayment_received || 0)}</b>
                  </div>
                  <div>
                    <small>Repayments paid</small>
                    <b>{money(sums.loan_repayment_paid || 0)}</b>
                  </div>
                </div>
                <TransactionTable rows={transactions.filter((t) => t.kind.includes('loan'))} confirmId={confirmTxId} onDelete={deleteTx} />
                <p className="hint">
                  Record repayments as “Repay in” or “Repay out” on the Dashboard to keep balances and bank balance accurate.
                </p>
              </section>
            )}

            {page === 'SIPs & Investments' && (
              <section className="panel page-panel">
                <BackHomeBar onBack={goHome} />
                <div className="panel-heading">
                  <div>
                    <span className="heading-icon green-text">
                      <TrendingUp />
                    </span>
                    <h2>SIPs & Investments</h2>
                  </div>
                </div>
                <div className="loan-summary-grid">
                  <div>
                    <small>Investments this month</small>
                    <b>{money(sums.investment || 0)}</b>
                  </div>
                  <div>
                    <small>Recurring plans</small>
                    <b>{commitments.filter((c) => ['SIP', 'Chit'].includes(c.kind)).length}</b>
                  </div>
                </div>
                <TransactionTable rows={transactions.filter((t) => t.kind === 'investment')} confirmId={confirmTxId} onDelete={deleteTx} />
                <p className="hint">
                  Add your monthly SIP or chit installment in Monthly Commitments to receive a payment checklist.
                </p>
              </section>
            )}

            {page === 'Monthly Commitments' && (
              <section className="commitment-layout">
                <div className="panel page-panel">
                  <BackHomeBar onBack={goHome} />
                  <div className="panel-heading">
                    <div>
                      <span className="heading-icon">
                        <CalendarDays />
                      </span>
                      <h2>Monthly Commitments</h2>
                    </div>
                    <span className="count-pill">{commitments.length} active</span>
                  </div>
                  <p className="muted">Tick off payments as you complete them. Paid status is saved separately for each month.</p>
                  <div className="commitment-list">
                    {commitments.map((c) => (
                      <div className={`commitment-row ${c.paid ? 'is-paid' : ''}`} key={c.id}>
                        <button type="button" className="check-button" onClick={() => togglePaid(c)}>
                          {c.paid ? <CheckCircle2 /> : <Clock3 />}
                        </button>
                        <div className="commitment-info">
                          <b>{c.title}</b>
                          <span>
                            {c.kind} • Due day {c.due_day}
                          </span>
                        </div>
                        <strong>{money(c.amount)}</strong>
                        <button
                          type="button"
                          className={`delete-button ${confirmCommitId === c.id ? 'confirming' : ''}`}
                          onClick={() => deleteCommitment(c.id)}
                          title={confirmCommitId === c.id ? 'Tap again to remove' : 'Remove'}
                        >
                          {confirmCommitId === c.id ? 'Confirm?' : <Trash2 size={16} />}
                        </button>
                      </div>
                    ))}
                    {commitments.length === 0 && (
                      <div className="empty-state">
                        <CalendarDays size={36} />
                        <b>No recurring payments yet</b>
                        <span>Add your first SIP, chit, EMI or monthly bill.</span>
                      </div>
                    )}
                  </div>
                  <div className="commitment-total">
                    <span>Pending this month</span>
                    <b>{money(summary?.commitments?.due || 0)}</b>
                  </div>
                </div>
                <div className="panel commitment-form-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="heading-icon">
                        <Plus />
                      </span>
                      <h2>Add monthly payment</h2>
                    </div>
                  </div>
                  <form className="transaction-form" onSubmit={addCommitment}>
                    <label className="field">
                      <ReceiptText size={17} />
                      <input
                        required
                        placeholder="Payment name (e.g. Index SIP)"
                        value={commitForm.title}
                        onChange={(e) => setCommitForm({ ...commitForm, title: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <ChartNoAxesCombined size={17} />
                      <select value={commitForm.kind} onChange={(e) => setCommitForm({ ...commitForm, kind: e.target.value })}>
                        {['SIP', 'Chit', 'EMI', 'Rent', 'Insurance', 'Subscription', 'Other'].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>₹</span>
                      <input
                        required
                        type="number"
                        inputMode="decimal"
                        min="0.01"
                        step="0.01"
                        placeholder="Monthly amount"
                        value={commitForm.amount}
                        onChange={(e) => setCommitForm({ ...commitForm, amount: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <CalendarDays size={17} />
                      <input
                        required
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="31"
                        placeholder="Due day (1–31)"
                        value={commitForm.dueDay}
                        onChange={(e) => setCommitForm({ ...commitForm, dueDay: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <ReceiptText size={17} />
                      <input
                        placeholder="Note / category (optional)"
                        value={commitForm.category}
                        onChange={(e) => setCommitForm({ ...commitForm, category: e.target.value })}
                      />
                    </label>
                    <button type="submit" className="primary full">
                      Save monthly payment <ArrowUpRight size={17} />
                    </button>
                  </form>
                </div>
              </section>
            )}

            {page === 'Reports & Insights' && (
              <section className="panel page-panel">
                <BackHomeBar onBack={goHome} />
                <div className="panel-heading">
                  <div>
                    <span className="heading-icon">
                      <ChartPie />
                    </span>
                    <h2>Reports & Insights</h2>
                  </div>
                  <button type="button" className="excel-button compact" onClick={downloadExcel}>
                    <FileSpreadsheet size={18} /> Export Excel
                  </button>
                </div>
                <div className="report-grid">
                  <div className="report-card">
                    <small>Income this month</small>
                    <b>{money(sums.income || 0)}</b>
                  </div>
                  <div className="report-card">
                    <small>Expenses this month</small>
                    <b>{money(sums.expense || 0)}</b>
                  </div>
                  <div className="report-card">
                    <small>Investment this month</small>
                    <b>{money(sums.investment || 0)}</b>
                  </div>
                  <div className="report-card">
                    <small>Pending commitments</small>
                    <b>{money(summary?.commitments?.due || 0)}</b>
                  </div>
                </div>
                <div className="report-chart">
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="fillP" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#8a4bd0" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#8a4bd0" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee5fa" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#655d83' }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(v: any) => money(Number(v))} />
                      <Area type="monotone" dataKey="value" stroke="#8246c8" fill="url(#fillP)" strokeWidth={3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <p className="hint">
                  These reports use records you've entered. Your balance is an estimate based on opening balance and recorded cash movements.
                </p>
              </section>
            )}

            <footer className="footer">
              <span>Made with 💜 for your money journey</span>
              <span>Every rupee has a story.</span>
            </footer>
          </main>

          <nav className="mobile-bottom-nav" aria-label="Quick navigation">
            {mobileBottomTabs.map(([targetPage, shortLabel, Icon]) => (
              <button
                type="button"
                key={targetPage}
                className={page === targetPage || (targetPage === 'Dashboard' && page === 'Download Data') ? 'active' : ''}
                onClick={() => {
                  setPage(targetPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <Icon size={18} />
                <span>{shortLabel}</span>
              </button>
            ))}
          </nav>

          {toast && (
            <div className="toast">
              <CheckCircle2 size={18} />
              {toast}
            </div>
          )}
        </div>
      )}
    </ScreenGuard>
  );
}

function BackHomeBar({ onBack }: { onBack: () => void }) {
  return (
    <div className="back-home-row">
      <button type="button" className="back-home-btn" onClick={onBack}>
        <ArrowLeft size={16} /> Back to Home
      </button>
    </div>
  );
}

function Stat({ icon, label, value, tone, hint }: { icon: React.ReactNode; label: string; value: string; tone: string; hint: string }) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-copy">
        <span>{label}</span>
        <b>{value}</b>
        <small>{hint}</small>
      </div>
    </div>
  );
}

function ExpenseBars({ transactions }: { transactions: Tx[] }) {
  const groups = transactions
    .filter((t) => t.kind === 'expense')
    .reduce((a, t) => {
      a[t.category] = (a[t.category] || 0) + t.amount;
      return a;
    }, {} as Record<string, number>);
  const rows = Object.entries(groups)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <div className="expense-bars">
      {rows.map(([name, val]) => (
        <div className="bar-row" key={name}>
          <span>🛍️</span>
          <label>{name}</label>
          <div className="bar-track">
            <i style={{ width: `${(val / max) * 100}%` }} />
          </div>
          <b>{money(val)}</b>
        </div>
      ))}
      {rows.length === 0 && <div className="empty-small">Your category breakdown will appear here.</div>}
    </div>
  );
}

function TransactionTable({
  rows,
  confirmId,
  onDelete,
}: {
  rows: Tx[];
  confirmId: number | null;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Details</th>
            <th>Type</th>
            <th>Amount</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id}>
              <td data-label="Date">
                {new Date(`${t.date}T12:00:00`).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </td>
              <td data-label="Details">
                <b>{t.category}</b>
                <small>{t.note || t.person || '—'}</small>
              </td>
              <td data-label="Type">
                <span className={`type-pill ${t.kind}`}>{kinds.find((k) => k.value === t.kind)?.label || t.kind}</span>
              </td>
              <td
                data-label="Amount"
                className={['income', 'loan_taken', 'loan_repayment_received'].includes(t.kind) ? 'positive' : 'amount'}
              >
                {['income', 'loan_taken', 'loan_repayment_received'].includes(t.kind) ? '+' : '−'}
                {money(t.amount)}
              </td>
              <td data-label="Action" className="tx-action-cell">
                <button
                  type="button"
                  className={`delete-button ${confirmId === t.id ? 'confirming' : ''}`}
                  onClick={() => onDelete(t.id)}
                  title={confirmId === t.id ? 'Tap again to delete' : 'Delete transaction'}
                >
                  {confirmId === t.id ? 'Confirm?' : <Trash2 size={16} />}
                </button>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr className="empty-row">
              <td colSpan={5}>
                <div className="empty-state">
                  <ReceiptText size={32} />
                  <b>No transactions found</b>
                  <span>Add a transaction or change your search/month.</span>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
