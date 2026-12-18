import { Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { registerAccount, signInAsDemoUser, signInWithEmail } from '../engine/authStore.js';

export function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState('SIGNIN'); // 'SIGNIN' | 'SIGNUP'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regId, setRegId] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Beginner');
  const [riskTolerance, setRiskTolerance] = useState('Moderate');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'SIGNIN') {
      const res = signInWithEmail({ email, password });
      if (res.ok) onAuthenticated(res.user);
      else setError(res.error);
    } else {
      const res = registerAccount({
        name,
        email,
        password,
        regId,
        experienceLevel,
        riskTolerance,
      });
      if (res.ok) onAuthenticated(res.user);
      else setError(res.error);
    }
  };

  const handleDemo = () => {
    const res = signInAsDemoUser();
    if (res.ok) onAuthenticated(res.user);
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark" aria-hidden="true">VS</div>
          <div>
            <div className="brand-name">VirtuStock</div>
            <div className="brand-sub">Real-Market Virtual Stock Trading &amp; Analytics</div>
          </div>
        </div>

        <h1 className="serif-editorial" style={{ margin: '18px 0 6px', fontSize: 26, lineHeight: 1.2 }}>
          {mode === 'SIGNIN' ? 'Sign in to your trading desk' : 'Create your virtual investor profile'}
        </h1>
        <p className="helper-note" style={{ margin: '0 0 18px' }}>
          Practice with real-market prices, pre-trade risk checks, what-if stress tests, and $100,000.00 in risk-free virtual capital.
        </p>

        <div className="side-switch" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`tf-btn ${mode === 'SIGNIN' ? 'active' : ''}`}
            onClick={() => {
              setMode('SIGNIN');
              setError('');
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`tf-btn ${mode === 'SIGNUP' ? 'active' : ''}`}
            onClick={() => {
              setMode('SIGNUP');
              setError('');
            }}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
          {mode === 'SIGNUP' && (
            <>
              <div className="field-group">
                <label htmlFor="auth-name" style={{ fontSize: 12.5, fontWeight: 600 }}>Full name</label>
                <input
                  id="auth-name"
                  type="text"
                  className="input-control"
                  placeholder="e.g. Dharani M"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field-group">
                  <label htmlFor="auth-exp" style={{ fontSize: 12.5, fontWeight: 600 }}>Experience</label>
                  <select
                    id="auth-exp"
                    className="input-control"
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Active Learner">Active Learner</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="auth-risk" style={{ fontSize: 12.5, fontWeight: 600 }}>Risk tolerance</label>
                  <select
                    id="auth-risk"
                    className="input-control"
                    value={riskTolerance}
                    onChange={(e) => setRiskTolerance(e.target.value)}
                  >
                    <option value="Conservative">Conservative</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Aggressive">Aggressive</option>
                  </select>
                </div>
              </div>
              <div className="field-group">
                <label htmlFor="auth-reg" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Student / Trader ID (optional)
                </label>
                <input
                  id="auth-reg"
                  type="text"
                  className="input-control"
                  placeholder="e.g. 25MID0110"
                  value={regId}
                  onChange={(e) => setRegId(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="field-group">
            <label htmlFor="auth-email" style={{ fontSize: 12.5, fontWeight: 600 }}>Email address</label>
            <input
              id="auth-email"
              type="email"
              className="input-control"
              placeholder="you@virtustock.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-pass" style={{ fontSize: 12.5, fontWeight: 600 }}>Password</label>
            <input
              id="auth-pass"
              type="password"
              className="input-control"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className="feedback-banner err">{error}</div>}

          <button type="submit" className="btn-primary" style={{ justifyContent: 'center', padding: '10px 14px' }}>
            {mode === 'SIGNIN' ? <Lock size={14} /> : <UserPlus size={14} />}
            {mode === 'SIGNIN' ? 'Sign in to VirtuStock' : 'Create virtual account'}
          </button>
        </form>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="btn-ghost"
          style={{ width: '100%', justifyContent: 'center', padding: '10px 14px' }}
          onClick={handleDemo}
        >
          <ShieldCheck size={15} color="var(--signal-gain)" />
          Continue with Demo Trader (demo@virtustock.edu)
        </button>
      </div>
    </div>
  );
}
