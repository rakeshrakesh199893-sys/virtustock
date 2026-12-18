import { LogOut, Save, User, X } from 'lucide-react';
import { useState } from 'react';
import { updateUserProfile } from '../engine/authStore.js';

export function ProfileModal({ open, user, onClose, onProfileUpdated, onSignOut }) {
  const [name, setName] = useState(user?.name || '');
  const [regId, setRegId] = useState(user?.regId || '');
  const [experienceLevel, setExperienceLevel] = useState(user?.experienceLevel || 'Beginner');
  const [riskTolerance, setRiskTolerance] = useState(user?.riskTolerance || 'Moderate');
  const [defaultOrderQty, setDefaultOrderQty] = useState(String(user?.defaultOrderQty || 5));
  const [newPassword, setNewPassword] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  if (!open || !user) return null;

  const handleSave = (e) => {
    e.preventDefault();
    const updated = updateUserProfile(user.id, {
      name,
      regId,
      experienceLevel,
      riskTolerance,
      defaultOrderQty: Number(defaultOrderQty),
      newPassword: newPassword.trim().length >= 6 ? newPassword.trim() : undefined,
    });
    if (updated) {
      onProfileUpdated(updated);
      setNewPassword('');
      setSavedMsg('Profile saved. Pre-Trade Risk Intelligence now uses your updated risk profile.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
      <div className="modal-card" style={{ maxWidth: 540 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark" style={{ width: 32, height: 32 }}>
              <User size={16} />
            </div>
            <div>
              <h2 id="profile-modal-title" style={{ margin: 0, fontSize: 17 }}>
                Trader Profile &amp; Preferences
              </h2>
              <div className="helper-note">{user.email}</div>
            </div>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close profile dialog">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field-group">
              <label htmlFor="prof-name" style={{ fontSize: 12.5, fontWeight: 600 }}>Full name</label>
              <input
                id="prof-name"
                type="text"
                className="input-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="prof-reg" style={{ fontSize: 12.5, fontWeight: 600 }}>Trader / Register ID</label>
              <input
                id="prof-reg"
                type="text"
                className="input-control"
                value={regId}
                onChange={(e) => setRegId(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field-group">
              <label htmlFor="prof-exp" style={{ fontSize: 12.5, fontWeight: 600 }}>Experience level</label>
              <select
                id="prof-exp"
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
              <label htmlFor="prof-risk" style={{ fontSize: 12.5, fontWeight: 600 }}>Risk tolerance</label>
              <select
                id="prof-risk"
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field-group">
              <label htmlFor="prof-qty" style={{ fontSize: 12.5, fontWeight: 600 }}>Default order shares</label>
              <input
                id="prof-qty"
                type="number"
                min="1"
                className="input-control tabular"
                value={defaultOrderQty}
                onChange={(e) => setDefaultOrderQty(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="prof-pass" style={{ fontSize: 12.5, fontWeight: 600 }}>New password (optional)</label>
              <input
                id="prof-pass"
                type="password"
                className="input-control"
                placeholder="Min 6 chars to change"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

          {savedMsg && <div className="feedback-banner ok">{savedMsg}</div>}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ color: 'var(--signal-loss)' }}
              onClick={onSignOut}
            >
              <LogOut size={14} />
              Sign out
            </button>

            <button type="submit" className="btn-primary">
              <Save size={14} />
              Save profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
