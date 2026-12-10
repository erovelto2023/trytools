"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';

function CompanySettingsPageContent() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  // Settings states (Tab 1)
  const [settings, setSettings] = useState({
    companyName: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    phone: '',
    website: '',
    logoUrl: ''
  });
  const [loading, setLoading] = useState(true);

  // Tab Control state
  const [activeTab, setActiveTab] = useState<'company' | 'users'>('company');

  // Sync tab active state with URL parameters
  useEffect(() => {
    if (tabParam === 'users') {
      setActiveTab('users');
    } else {
      setActiveTab('company');
    }
  }, [tabParam]);

  // User Management states (Tab 2)
  const [users, setUsers] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    username: '',
    email: '',
    password: ''
  });
  const [userError, setUserError] = useState('');
  const [userSuccess, setUserSuccess] = useState('');

  // Check if current user is admin
  const isAdmin = session?.user?.email === 'admin@example.com' || (session?.user as any)?.username === 'admin';
  const currentUserId = (session?.user as any)?.id;

  // Fetch Company Settings
  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await fetch('/api/company');
        if (res.ok) {
          const data = await res.json();
          setSettings({
            companyName: data.companyName || '',
            address: data.address || '',
            city: data.city || '',
            state: data.state || '',
            zip: data.zip || '',
            phone: data.phone || '',
            website: data.website || '',
            logoUrl: data.logoUrl || ''
          });
        }
      } catch (error) {
        console.error('Failed to fetch settings:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  // Fetch Planner Users (only if admin)
  const fetchUsers = async () => {
    if (!isAdmin) return;
    setUsersLoading(true);
    try {
      const res = await fetch('/api/users');
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab, isAdmin]);

  // Company Settings Save Handler
  const handleCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/company', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(settings)
    });

    if (res.ok) {
      alert('Company settings saved successfully!');
      router.refresh();
    } else {
      alert('Failed to save company settings.');
    }
  };

  // User Save/Update Handler
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    setUserSuccess('');

    const isEdit = !!editingUser;
    const url = '/api/users';
    const method = isEdit ? 'PUT' : 'POST';
    const payload = isEdit 
      ? { id: editingUser._id, ...userForm }
      : userForm;

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (res.ok) {
        setUserSuccess(isEdit ? 'Planner account updated successfully!' : 'Planner account created successfully!');
        setUserForm({ name: '', username: '', email: '', password: '' });
        setEditingUser(null);
        fetchUsers();
      } else {
        setUserError(data.error || 'Failed to save user.');
      }
    } catch (err) {
      setUserError('An unexpected system error occurred.');
    }
  };

  // User Delete Handler
  const handleDeleteUser = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete planner "${name}"? This action is permanent and cannot be undone.`)) {
      return;
    }

    setUserError('');
    setUserSuccess('');
    try {
      const res = await fetch(`/api/users?id=${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok) {
        setUserSuccess('Planner account deleted successfully!');
        fetchUsers();
      } else {
        setUserError(data.error || 'Failed to delete user.');
      }
    } catch (err) {
      setUserError('An unexpected system error occurred.');
    }
  };

  // Load User into Edit Form
  const startEditUser = (user: any) => {
    setEditingUser(user);
    setUserForm({
      name: user.name || '',
      username: user.username || '',
      email: user.email || '',
      password: '' // Kept empty unless resetting
    });
    setUserError('');
    setUserSuccess('');
  };

  // Cancel Editing Mode
  const cancelEditUser = () => {
    setEditingUser(null);
    setUserForm({ name: '', username: '', email: '', password: '' });
    setUserError('');
    setUserSuccess('');
  };

  if (loading) return <div className="container">Loading settings...</div>;

  return (
    <div className="container" style={{ maxWidth: activeTab === 'users' ? '960px' : '650px', transition: 'all 0.3s ease-in-out' }}>
      <h1 style={{ marginBottom: '1.5rem', fontFamily: 'var(--font-serif)', color: 'var(--text-primary)' }}>Settings</h1>
      
      {/* Premium Tab Bar Navigation */}
      {isAdmin && (
        <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--neutral-gray)', marginBottom: '1.75rem', paddingBottom: '0.25rem' }}>
          <button 
            onClick={() => { setActiveTab('company'); cancelEditUser(); }}
            style={{
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'company' ? '2.5px solid var(--accent-primary)' : '2.5px solid transparent',
              color: activeTab === 'company' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              padding: '0.6rem 1.2rem',
              fontWeight: '700',
              cursor: 'pointer',
              fontSize: '0.9rem',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            🏢 Company Profile
          </button>
          <button 
            onClick={() => { setActiveTab('users'); }}
            style={{
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'users' ? '2.5px solid var(--accent-primary)' : '2.5px solid transparent',
              color: activeTab === 'users' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              padding: '0.6rem 1.2rem',
              fontWeight: '700',
              cursor: 'pointer',
              fontSize: '0.9rem',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            👥 Planner Accounts
          </button>
        </div>
      )}

      {/* Tab 1: Company Profile */}
      {activeTab === 'company' && (
        <div className="card" style={{ padding: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-serif)', marginBottom: '1.25rem', color: 'var(--text-primary)' }}>Company Information</h2>
          <form onSubmit={handleCompanySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Company Name</label>
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Address</label>
              <input
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>City</label>
                <input
                  type="text"
                  value={settings.city}
                  onChange={(e) => setSettings({ ...settings, city: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>State</label>
                <input
                  type="text"
                  value={settings.state}
                  onChange={(e) => setSettings({ ...settings, state: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Zip</label>
                <input
                  type="text"
                  value={settings.zip}
                  onChange={(e) => setSettings({ ...settings, zip: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
                />
              </div>
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Phone</label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Website</label>
              <input
                type="text"
                value={settings.website}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Logo URL</label>
              <input
                type="text"
                value={settings.logoUrl}
                onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.9rem' }}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', padding: '0.7rem' }}>
              Save Settings
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: User Accounts (Admin Only) */}
      {activeTab === 'users' && isAdmin && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '2rem' }}>
          
          {/* Create / Edit User Form */}
          <div className="card" style={{ padding: '1.75rem', height: 'fit-content' }}>
            <h2 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-serif)', marginBottom: '1.25rem', color: 'var(--text-primary)' }}>
              {editingUser ? '✏️ Edit Planner' : '➕ Add New Planner'}
            </h2>
            
            {userError && (
              <div style={{ background: '#fdf2f2', borderLeft: '4px solid var(--danger)', padding: '0.75rem', borderRadius: '8px', color: 'var(--danger)', fontSize: '0.8rem', fontWeight: '500', marginBottom: '1rem' }}>
                ⚠️ {userError}
              </div>
            )}

            {userSuccess && (
              <div style={{ background: '#f0fdf4', borderLeft: '4px solid #16a34a', padding: '0.75rem', borderRadius: '8px', color: '#15803d', fontSize: '0.8rem', fontWeight: '500', marginBottom: '1rem' }}>
                ✅ {userSuccess}
              </div>
            )}

            <form onSubmit={handleSaveUser} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Full Name</label>
                <input
                  type="text"
                  placeholder="e.g., Maya Brooks"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.85rem' }}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Username</label>
                <input
                  type="text"
                  placeholder="e.g., mayab"
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.85rem' }}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Email Address</label>
                <input
                  type="email"
                  placeholder="e.g., maya@example.com"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.85rem' }}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>
                  Password {editingUser && <span style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', fontWeight: 'normal' }}>(Optional)</span>}
                </label>
                <input
                  type="password"
                  placeholder={editingUser ? "•••••••• (Leave blank to keep)" : "••••••••"}
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '8px', border: '1px solid var(--neutral-gray)', background: 'var(--bg-primary)', fontSize: '0.85rem' }}
                  required={!editingUser}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1, padding: '0.6rem', fontSize: '0.85rem' }}>
                  {editingUser ? 'Save Changes' : 'Create Planner'}
                </button>
                {editingUser && (
                  <button type="button" onClick={cancelEditUser} className="btn btn-secondary" style={{ padding: '0.6rem 1rem', fontSize: '0.85rem' }}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* User List Table */}
          <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.2rem', fontFamily: 'var(--font-serif)', color: 'var(--text-primary)' }}>Planner Accounts</h2>
              <span style={{ background: 'var(--accent-primary)', color: 'white', fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '12px', fontWeight: 'bold' }}>
                {users.length} active
              </span>
            </div>

            {usersLoading ? (
              <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem', margin: '2rem 0' }}>Loading user registry...</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1.5px solid var(--neutral-gray)', color: 'var(--text-secondary)', textAlign: 'left' }}>
                      <th style={{ padding: '0.75rem 0.5rem', fontWeight: '700' }}>Name</th>
                      <th style={{ padding: '0.75rem 0.5rem', fontWeight: '700' }}>Username</th>
                      <th style={{ padding: '0.75rem 0.5rem', fontWeight: '700' }}>Email</th>
                      <th style={{ padding: '0.75rem 0.5rem', fontWeight: '700', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => {
                      const isSelf = user._id === currentUserId;
                      const isRootAdmin = user.username === 'admin';
                      return (
                        <tr key={user._id} style={{ borderBottom: '1px solid rgba(0,0,0,0.03)', transition: 'background 0.2s ease' }}>
                          <td style={{ padding: '0.75rem 0.5rem', fontWeight: '600' }}>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              <span>{user.name}</span>
                              <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.15rem' }}>
                                {isSelf && (
                                  <span style={{ fontSize: '0.6rem', color: '#1e3a8a', background: '#dbeafe', padding: '0.05rem 0.3rem', borderRadius: '4px', fontWeight: 'bold' }}>
                                    You
                                  </span>
                                )}
                                {isRootAdmin && (
                                  <span style={{ fontSize: '0.6rem', color: '#78350f', background: '#fef3c7', padding: '0.05rem 0.3rem', borderRadius: '4px', fontWeight: 'bold' }}>
                                    Primary Admin
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: '0.75rem 0.5rem', color: 'var(--text-secondary)' }}>@{user.username}</td>
                          <td style={{ padding: '0.75rem 0.5rem', color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{user.email}</td>
                          <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                              <button 
                                onClick={() => startEditUser(user)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  fontSize: '0.85rem',
                                  padding: '0.2rem',
                                  borderRadius: '4px',
                                  transition: 'background 0.2s'
                                }}
                                title="Edit Planner Account"
                              >
                                ✏️
                              </button>
                              
                              {!isSelf && !isRootAdmin ? (
                                <button 
                                  onClick={() => handleDeleteUser(user._id, user.name)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontSize: '0.85rem',
                                    padding: '0.2rem',
                                    borderRadius: '4px',
                                    transition: 'background 0.2s'
                                  }}
                                  title="Delete Planner Account"
                                >
                                  🗑️
                                </button>
                              ) : (
                                <span style={{ width: '18px', display: 'inline-block' }}></span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CompanySettingsPage() {
  return (
    <Suspense fallback={<div className="container">Loading settings...</div>}>
      <CompanySettingsPageContent />
    </Suspense>
  );
}
