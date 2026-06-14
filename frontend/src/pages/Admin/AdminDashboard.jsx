import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  getDashboardStats, getAllBookings, getAllDestinations,
  getAllCustomPackages, updateCustomPackage,
  updateBookingStatus, createDestination, updateDestination, deleteDestination,
} from '../../services/api';
import Loading from '../../components/common/Loading';
import {
  LayoutDashboard, Users, BookOpen, Settings, MapPin,
  LogOut, Phone, Mail, MessageCircle, Trash2, Eye,
  X, Search, Menu,
} from 'lucide-react';

const STATUSES = ['submitted', 'confirmed', 'cancelled'];
const STATUS_COLORS = {
  submitted: 'bg-amber-100 text-amber-700 border-amber-200',
  confirmed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-100 text-red-600 border-red-200',
  pending: 'bg-amber-100 text-amber-700 border-amber-200',
  draft: 'bg-surface-100 text-surface-500 border-surface-200',
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, logout, user } = useAuth();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [leads, setLeads] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState(null);
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState('all');
  const [updatingStatus, setUpdatingStatus] = useState(null);

  const [destForm, setDestForm] = useState({
    name: '', country: 'India', isInternational: false, category: 'Beach',
    economyPerNight: 2000, standardPerNight: 5000, luxuryPerNight: 12000,
    transportCharge: 2000, activitiesCharge: 2000, image: '',
  });
  const [editingDestId, setEditingDestId] = useState(null);
  const [destLoading, setDestLoading] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin) { navigate('/admin/login'); return; }
    fetchAll();
  }, [isAuthenticated, isAdmin]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [statsRes, bookingsRes, leadsRes, destRes] = await Promise.all([
        getDashboardStats().catch(() => ({ data: { data: {} } })),
        getAllBookings().catch(() => ({ data: { data: [] } })),
        getAllCustomPackages().catch(() => ({ data: { data: [] } })),
        getAllDestinations().catch(() => ({ data: { data: [] } })),
      ]);
      setStats(statsRes.data.data || {});
      setBookings(bookingsRes.data.data || []);
      setLeads(leadsRes.data.data || []);
      setDestinations(destRes.data.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  /* ── Status update (FIXED: uses updateCustomPackage) ── */
  const handleLeadStatus = async (lead, status) => {
    setUpdatingStatus(lead._id);
    try {
      await updateCustomPackage(lead._id, { status });
      setLeads(prev => prev.map(l => l._id === lead._id ? { ...l, status } : l));
      if (selectedLead?._id === lead._id) setSelectedLead(p => ({ ...p, status }));
    } catch (e) { alert('Failed to update status'); }
    finally { setUpdatingStatus(null); }
  };

  const handleDeleteLead = async (id) => {
    if (!window.confirm('Delete this lead?')) return;
    try {
      const { deleteCustomPackage } = await import('../../services/api');
      await deleteCustomPackage(id);
      setLeads(prev => prev.filter(l => l._id !== id));
      if (selectedLead?._id === id) setSelectedLead(null);
    } catch { }
  };

  /* ── Lead field helpers ── */
  const getLeadName = (l) => l.customerName || l.specialRequests?.match(/Name:\s*([^|]+)/)?.[1]?.trim() || '—';
  const getLeadPhone = (l) => l.customerPhone || l.specialRequests?.match(/Phone:\s*([^|]+)/)?.[1]?.trim() || '—';
  const getLeadEmail = (l) => l.customerEmail || l.specialRequests?.match(/Email:\s*([^|]+)/)?.[1]?.trim() || '—';
  const getLeadWA = (l) => l.specialRequests?.match(/WhatsApp:\s*([^|]+)/)?.[1]?.trim() || getLeadPhone(l);

  const filteredLeads = leads.filter(l => {
    const matchSearch = !leadSearch ||
      getLeadName(l).toLowerCase().includes(leadSearch.toLowerCase()) ||
      getLeadPhone(l).includes(leadSearch) ||
      getLeadEmail(l).toLowerCase().includes(leadSearch.toLowerCase()) ||
      l.destinations?.some(d => d.name?.toLowerCase().includes(leadSearch.toLowerCase()));
    const matchStatus = leadStatusFilter === 'all' || l.status === leadStatusFilter;
    return matchSearch && matchStatus;
  });

  const SIDEBAR = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'leads', icon: Users, label: `Leads${leads.length ? ` (${leads.length})` : ''}` },
    { id: 'bookings', icon: BookOpen, label: 'Bookings' },
    { id: 'destinations', icon: MapPin, label: 'Destinations' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-surface-50"><Loading /></div>;

  return (
    <div className="flex h-screen overflow-hidden bg-surface-50">

      {/* ── Mobile top bar ── */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-primary-900 flex items-center justify-between px-4 h-14 shadow-md">
        <button onClick={() => setMobileNavOpen(true)} className="text-white p-2 -ml-2">
          <Menu className="w-5 h-5" />
        </button>
        <p className="text-white font-bold text-base">TravelHub Admin</p>
        <div className="w-9 h-9 rounded-full bg-primary-700 flex items-center justify-center font-bold text-white text-sm">
          {user?.name?.[0]?.toUpperCase() || 'A'}
        </div>
      </div>

      {/* ── Mobile drawer overlay ── */}
      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 bg-primary-900 flex flex-col h-full shadow-xl">
            <div className="p-5 border-b border-primary-800 flex items-center justify-between">
              <div>
                <p className="text-white font-bold text-lg">TravelHub</p>
                <p className="text-primary-300 text-xs mt-0.5">Admin Panel</p>
              </div>
              <button onClick={() => setMobileNavOpen(false)} className="text-primary-300 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {SIDEBAR.map(({ id, icon: Icon, label }) => (
                <button key={id} onClick={() => { setActiveTab(id); setMobileNavOpen(false); }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === id ? 'bg-white text-primary-900' : 'text-primary-200 hover:bg-primary-800 hover:text-white'
                    }`}>
                  <Icon className="w-4 h-4 shrink-0" />{label}
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-primary-800">
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-8 h-8 rounded-full bg-primary-700 flex items-center justify-center font-bold text-white text-sm">
                  {user?.name?.[0]?.toUpperCase() || 'A'}
                </div>
                <div className="min-w-0">
                  <p className="text-white text-xs font-semibold truncate">{user?.name || 'Admin'}</p>
                  <p className="text-primary-400 text-[10px]">{user?.role || 'admin'}</p>
                </div>
              </div>
              <button onClick={() => { logout(); navigate('/'); }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-primary-300 hover:text-white hover:bg-primary-800 transition-all text-xs font-medium">
                <LogOut className="w-3.5 h-3.5" />Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ── Desktop sidebar — fixed height, no scroll bleed ── */}
      <aside className="hidden md:flex w-56 bg-primary-900 flex-col shrink-0 h-screen overflow-y-auto">
        <div className="p-5 border-b border-primary-800 shrink-0">
          <p className="text-white font-bold text-lg">TravelHub</p>
          <p className="text-primary-300 text-xs mt-0.5">Admin Panel</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {SIDEBAR.map(({ id, icon: Icon, label }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === id ? 'bg-white text-primary-900' : 'text-primary-200 hover:bg-primary-800 hover:text-white'
                }`}>
              <Icon className="w-4 h-4 shrink-0" />{label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-primary-800 shrink-0">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-full bg-primary-700 flex items-center justify-center font-bold text-white text-sm">
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <p className="text-white text-xs font-semibold truncate">{user?.name || 'Admin'}</p>
              <p className="text-primary-400 text-[10px]">{user?.role || 'admin'}</p>
            </div>
          </div>
          <button onClick={() => { logout(); navigate('/'); }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-primary-300 hover:text-white hover:bg-primary-800 transition-all text-xs font-medium">
            <LogOut className="w-3.5 h-3.5" />Logout
          </button>
        </div>
      </aside>

      {/* ── Main content — scrolls independently ── */}
      <main className="flex-1 overflow-y-auto pt-14 md:pt-0">
        <div className="p-4 sm:p-6 max-w-screen-xl mx-auto">

          {/* ════ DASHBOARD ════ */}
          {activeTab === 'dashboard' && (
            <div>
              <h1 className="font-bold text-2xl text-surface-900 mb-6">Dashboard</h1>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {[
                  { label: 'Packages', val: stats?.totalPackages || 0, color: 'bg-blue-50 text-blue-700' },
                  { label: 'Trip Leads', val: stats?.totalCustomPackages || leads.length, color: 'bg-violet-50 text-violet-700' },
                  { label: 'Bookings', val: stats?.totalBookings || 0, color: 'bg-amber-50 text-amber-700' },
                  { label: 'Revenue', val: `₹${((stats?.totalRevenue || 0) / 1000).toFixed(0)}k`, color: 'bg-emerald-50 text-emerald-700' },
                ].map(s => (
                  <div key={s.label} className={`${s.color} rounded-2xl p-5`}>
                    <p className="text-2xl font-extrabold">{s.val}</p>
                    <p className="text-sm opacity-70 mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              <h2 className="font-bold text-lg text-surface-900 mb-3">Recent Leads</h2>
              <div className="bg-white rounded-2xl border border-surface-100 overflow-hidden shadow-card">
                <table className="w-full text-sm">
                  <thead className="bg-surface-50 border-b border-surface-100">
                    <tr>{['Customer', 'Destinations', 'Travelers', 'Status', 'Date'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-bold text-surface-500 uppercase tracking-wide">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody className="divide-y divide-surface-50">
                    {leads.slice(0, 5).map(l => (
                      <tr key={l._id} className="hover:bg-surface-50 cursor-pointer"
                        onClick={() => { setSelectedLead(l); setActiveTab('leads'); }}>
                        <td className="px-4 py-3 font-semibold text-surface-800">{getLeadName(l)}</td>
                        <td className="px-4 py-3 text-surface-500 max-w-xs truncate">{l.destinations?.map(d => d.name).join(', ')}</td>
                        <td className="px-4 py-3">{l.numberOfTravelers}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${STATUS_COLORS[l.status] || STATUS_COLORS.submitted}`}>
                            {l.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-surface-400">{new Date(l.createdAt).toLocaleDateString('en-IN')}</td>
                      </tr>
                    ))}
                    {leads.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-surface-400">No leads yet</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════ LEADS ════ */}
          {activeTab === 'leads' && (
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Lead list */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h1 className="font-bold text-2xl text-surface-900">Trip Leads</h1>
                    <p className="text-surface-400 text-sm mt-0.5">Customers who requested a custom trip quote</p>
                  </div>
                  <span className="text-primary-600 font-bold text-sm">{filteredLeads.length} leads</span>
                </div>

                <div className="flex gap-3 mb-5">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
                    <input value={leadSearch} onChange={e => setLeadSearch(e.target.value)}
                      placeholder="Search by name, phone, email, destination…"
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-300" />
                  </div>
                  <select value={leadStatusFilter} onChange={e => setLeadStatusFilter(e.target.value)}
                    className="px-4 py-2.5 bg-white border border-surface-200 rounded-xl text-sm focus:outline-none font-medium">
                    <option value="all">All Status</option>
                    {STATUSES.map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredLeads.length === 0 ? (
                    <div className="col-span-2 text-center py-16 bg-white rounded-2xl border border-surface-100 text-surface-400">
                      <p className="text-4xl mb-3">📭</p>
                      <p className="font-semibold">No leads found</p>
                    </div>
                  ) : filteredLeads.map(lead => (
                    <div key={lead._id}
                      className={`bg-white rounded-2xl border-2 p-5 cursor-pointer transition-all hover:shadow-md ${selectedLead?._id === lead._id ? 'border-primary-400' : 'border-surface-100'}`}
                      onClick={() => setSelectedLead(lead)}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center font-bold text-primary-700 text-sm">
                            {getLeadName(lead)[0]?.toUpperCase() || '—'}
                          </div>
                          <div>
                            <p className="font-bold text-surface-900 text-sm">{getLeadName(lead)}</p>
                            <p className="text-surface-400 text-xs">{new Date(lead.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_COLORS[lead.status] || STATUS_COLORS.submitted}`}>
                          {lead.status?.[0]?.toUpperCase() + lead.status?.slice(1)}
                        </span>
                      </div>

                      {getLeadPhone(lead) !== '—' && (
                        <p className="flex items-center gap-1.5 text-xs text-surface-500 mb-1"><Phone className="w-3 h-3" />{getLeadPhone(lead)}</p>
                      )}
                      {getLeadEmail(lead) !== '—' && (
                        <p className="flex items-center gap-1.5 text-xs text-surface-500 mb-3"><Mail className="w-3 h-3" />{getLeadEmail(lead)}</p>
                      )}

                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {lead.destinations?.map((d, i) => (
                          <span key={i} className="flex items-center gap-1 bg-surface-50 border border-surface-100 text-surface-600 px-2 py-0.5 rounded-full text-xs">
                            <MapPin className="w-2.5 h-2.5" />{d.name} · {d.days}N
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-surface-400">{lead.numberOfTravelers} travelers · {lead.totalDays} nights</p>

                      <div className="flex gap-2 mt-3" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setSelectedLead(lead)}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 border border-surface-200 rounded-xl text-xs font-semibold text-surface-600 hover:bg-surface-50">
                          <Eye className="w-3.5 h-3.5" />View Details
                        </button>
                        <a href={`https://wa.me/${getLeadPhone(lead).replace(/\D/g, '')}?text=Hi ${getLeadName(lead)}, regarding your trip to ${lead.destinations?.map(d => d.name).join(', ')}`}
                          target="_blank" rel="noreferrer"
                          className="flex items-center justify-center gap-1.5 px-3 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-xs font-bold">
                          <MessageCircle className="w-3.5 h-3.5" />WA
                        </a>
                        <a href={`mailto:${getLeadEmail(lead)}?subject=Your Custom Trip Request`}
                          className="flex items-center justify-center px-3 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-xs font-bold">
                          <Mail className="w-3.5 h-3.5" />
                        </a>
                        <button onClick={() => handleDeleteLead(lead._id)}
                          className="flex items-center justify-center px-3 py-2 bg-red-50 hover:bg-red-100 text-red-500 rounded-xl text-xs">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Lead detail panel ── */}
              {selectedLead && (
                <div className="w-full lg:w-80 shrink-0">
                  <div className="bg-white rounded-2xl border border-surface-200 shadow-card lg:sticky lg:top-4 overflow-hidden">
                    <div className="bg-primary-900 p-5 flex items-start justify-between">
                      <div>
                        <p className="font-bold text-white">{getLeadName(selectedLead)}</p>
                        <p className="text-primary-300 text-xs mt-0.5">{new Date(selectedLead.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                      </div>
                      <button onClick={() => setSelectedLead(null)} className="text-primary-300 hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-5 space-y-4 max-h-[calc(100vh-12rem)] overflow-y-auto">
                      {/* Contact */}
                      {[
                        { icon: Phone, label: 'Phone', val: getLeadPhone(selectedLead) },
                        { icon: MessageCircle, label: 'WhatsApp', val: getLeadWA(selectedLead) },
                        { icon: Mail, label: 'Email', val: getLeadEmail(selectedLead) },
                      ].map(({ icon: Icon, label, val }) => (
                        <div key={label} className="flex items-center gap-3 bg-surface-50 rounded-xl p-3">
                          <Icon className="w-4 h-4 text-primary-500 shrink-0" />
                          <div>
                            <p className="text-[10px] text-surface-400 font-bold uppercase tracking-wide">{label}</p>
                            <p className="text-sm font-semibold text-surface-800">{val}</p>
                          </div>
                        </div>
                      ))}

                      {/* Trip details */}
                      <div>
                        <p className="text-[10px] font-bold text-surface-400 uppercase tracking-wider mb-2">Trip Details</p>
                        <div className="grid grid-cols-3 gap-2 mb-3">
                          {[
                            { val: selectedLead.numberOfTravelers, label: 'Travelers' },
                            { val: selectedLead.totalDays, label: 'Nights' },
                            { val: new Date(selectedLead.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), label: 'Date' },
                          ].map(s => (
                            <div key={s.label} className="bg-primary-50 rounded-xl p-3 text-center">
                              <p className="font-bold text-primary-700 text-sm leading-tight">{s.val}</p>
                              <p className="text-[10px] text-primary-400">{s.label}</p>
                            </div>
                          ))}
                        </div>
                        <div className="space-y-1.5">
                          {selectedLead.destinations?.map((d, i) => (
                            <div key={i} className="flex items-center justify-between bg-surface-50 px-3 py-2 rounded-lg">
                              <span className="flex items-center gap-2 text-sm text-surface-700 font-medium">
                                <MapPin className="w-3.5 h-3.5 text-primary-400" />{d.name}
                              </span>
                              <span className="text-xs text-surface-400">{d.days} nights</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Status update — FIXED */}
                      <div>
                        <p className="text-[10px] font-bold text-surface-400 uppercase tracking-wider mb-2">Update Status</p>
                        <div className="flex gap-2">
                          {STATUSES.map(s => (
                            <button key={s} onClick={() => handleLeadStatus(selectedLead, s)}
                              disabled={updatingStatus === selectedLead._id}
                              className={`flex-1 py-2 rounded-xl text-xs font-bold capitalize border-2 transition-all ${selectedLead.status === s
                                  ? s === 'confirmed' ? 'bg-emerald-500 text-white border-emerald-500'
                                    : s === 'cancelled' ? 'bg-red-500 text-white border-red-500'
                                      : 'bg-amber-500 text-white border-amber-500'
                                  : 'bg-white text-surface-500 border-surface-200 hover:border-primary-300'
                                }`}>
                              {updatingStatus === selectedLead._id ? '…' : s[0].toUpperCase() + s.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <a href={`https://wa.me/${getLeadPhone(selectedLead).replace(/\D/g, '')}?text=Hi ${getLeadName(selectedLead)}, we received your trip request for ${selectedLead.destinations?.map(d => d.name).join(', ')}. Let us prepare your quote!`}
                          target="_blank" rel="noreferrer"
                          className="flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white py-3 rounded-xl font-semibold text-sm">
                          <MessageCircle className="w-4 h-4" />WhatsApp
                        </a>
                        <a href={`mailto:${getLeadEmail(selectedLead)}?subject=Your Trip to ${selectedLead.destinations?.map(d => d.name).join(', ')}`}
                          className="flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 text-white py-3 rounded-xl font-semibold text-sm">
                          <Mail className="w-4 h-4" />Email
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════ BOOKINGS ════ */}
          {activeTab === 'bookings' && (
            <div>
              <h1 className="font-bold text-2xl text-surface-900 mb-6">Bookings</h1>
              <div className="bg-white rounded-2xl border border-surface-100 overflow-x-auto shadow-card">
                <table className="w-full text-sm">
                  <thead className="bg-surface-50 border-b border-surface-100">
                    <tr>{['Customer', 'Package', 'Travelers', 'Date', 'Price', 'Status'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-bold text-surface-400 uppercase tracking-wide">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody className="divide-y divide-surface-50">
                    {bookings.map(b => (
                      <tr key={b._id} className="hover:bg-surface-50">
                        <td className="px-4 py-3"><p className="font-semibold text-surface-800">{b.customerName}</p><p className="text-xs text-surface-400">{b.customerEmail}</p></td>
                        <td className="px-4 py-3 text-surface-600 max-w-xs truncate">{b.packageTitle}</td>
                        <td className="px-4 py-3">{b.numberOfTravelers}</td>
                        <td className="px-4 py-3 text-surface-400">{b.travelDate ? new Date(b.travelDate).toLocaleDateString('en-IN') : '—'}</td>
                        <td className="px-4 py-3 font-bold text-emerald-600">₹{b.totalPrice?.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3">
                          <select value={b.status} onChange={async e => {
                            await updateBookingStatus(b._id, e.target.value);
                            setBookings(prev => prev.map(x => x._id === b._id ? { ...x, status: e.target.value } : x));
                          }} className={`px-2 py-1 rounded-lg text-xs font-bold border cursor-pointer ${STATUS_COLORS[b.status] || ''}`}>
                            {['pending', 'confirmed', 'cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                    {bookings.length === 0 && <tr><td colSpan={6} className="px-4 py-12 text-center text-surface-400">No bookings yet</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════ DESTINATIONS ════ */}
          {activeTab === 'destinations' && (
            <div>
              <h1 className="font-bold text-2xl text-surface-900 mb-6">Manage Destinations</h1>
              <div className="bg-white rounded-2xl border border-surface-100 shadow-card p-6 mb-6">
                <h3 className="font-bold text-lg mb-4 text-surface-800">{editingDestId ? 'Edit Destination' : 'Add New Destination'}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { label: 'Name *', key: 'name', type: 'text', placeholder: 'e.g. Bali' },
                    { label: 'Country', key: 'country', type: 'text', placeholder: 'e.g. Indonesia' },
                    { label: 'Image URL', key: 'image', type: 'text', placeholder: 'https://…' },
                    { label: 'Economy/Night ₹', key: 'economyPerNight', type: 'number', placeholder: '2000' },
                    { label: 'Standard/Night ₹', key: 'standardPerNight', type: 'number', placeholder: '5000' },
                    { label: 'Luxury/Night ₹', key: 'luxuryPerNight', type: 'number', placeholder: '12000' },
                    { label: 'Transport Charge ₹', key: 'transportCharge', type: 'number', placeholder: '2000' },
                    { label: 'Activities Charge ₹', key: 'activitiesCharge', type: 'number', placeholder: '2000' },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="text-xs font-bold text-surface-500 block mb-1">{f.label}</label>
                      <input type={f.type} placeholder={f.placeholder} value={destForm[f.key]}
                        onChange={e => setDestForm(p => ({ ...p, [f.key]: f.type === 'number' ? +e.target.value : e.target.value }))}
                        className="w-full border border-surface-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-300" />
                    </div>
                  ))}
                  <div>
                    <label className="text-xs font-bold text-surface-500 block mb-1">Category</label>
                    <select value={destForm.category} onChange={e => setDestForm(p => ({ ...p, category: e.target.value }))}
                      className="w-full border border-surface-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-300">
                      {['Beach', 'Mountain', 'City', 'Cultural', 'Adventure', 'Honeymoon', 'Family'].map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 px-2 pt-5">
                    <input type="checkbox" id="intl" checked={destForm.isInternational}
                      onChange={e => setDestForm(p => ({ ...p, isInternational: e.target.checked }))} className="w-4 h-4 rounded" />
                    <label htmlFor="intl" className="text-sm text-surface-600 cursor-pointer">International destination</label>
                  </div>
                </div>
                <div className="flex gap-3 mt-4">
                  <button onClick={async () => {
                    if (!destForm.name) return;
                    setDestLoading(true);
                    try {
                      if (editingDestId) {
                        const r = await updateDestination(editingDestId, destForm);
                        setDestinations(p => p.map(d => d._id === editingDestId ? r.data.data : d));
                      } else {
                        const r = await createDestination(destForm);
                        setDestinations(p => [...p, r.data.data]);
                      }
                      setDestForm({ name: '', country: 'India', isInternational: false, category: 'Beach', economyPerNight: 2000, standardPerNight: 5000, luxuryPerNight: 12000, transportCharge: 2000, activitiesCharge: 2000, image: '' });
                      setEditingDestId(null);
                    } catch (e) { alert(e.response?.data?.message || 'Error saving destination'); }
                    finally { setDestLoading(false); }
                  }} className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-xl font-semibold text-sm transition-all">
                    {destLoading ? 'Saving…' : editingDestId ? 'Update' : 'Add Destination'}
                  </button>
                  {editingDestId && (
                    <button onClick={() => { setEditingDestId(null); setDestForm({ name: '', country: 'India', isInternational: false, category: 'Beach', economyPerNight: 2000, standardPerNight: 5000, luxuryPerNight: 12000, transportCharge: 2000, activitiesCharge: 2000, image: '' }); }}
                      className="border border-surface-200 text-surface-600 px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-surface-50">
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-surface-100 shadow-card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-50 border-b border-surface-100">
                    <tr>{['Destination', 'Category', 'Economy/N', 'Standard/N', 'Luxury/N', 'Actions'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-bold text-surface-400 uppercase tracking-wide">{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody className="divide-y divide-surface-50">
                    {destinations.map(d => (
                      <tr key={d._id} className="hover:bg-surface-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-surface-800">{d.name}</p>
                          <p className="text-xs text-surface-400">{d.country} · {d.isInternational ? 'International' : 'India'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-primary-50 text-primary-700 px-2 py-0.5 rounded-full text-xs font-semibold">{d.category}</span>
                        </td>
                        <td className="px-4 py-3 font-medium">₹{d.economyPerNight?.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 font-medium">₹{d.standardPerNight?.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 font-medium">₹{d.luxuryPerNight?.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3">
                          <button onClick={() => { setEditingDestId(d._id); setDestForm({ name: d.name, country: d.country || 'India', isInternational: d.isInternational || false, category: d.category || 'Beach', economyPerNight: d.economyPerNight || 2000, standardPerNight: d.standardPerNight || 5000, luxuryPerNight: d.luxuryPerNight || 12000, transportCharge: d.transportCharge || 2000, activitiesCharge: d.activitiesCharge || 2000, image: d.image || '' }); setActiveTab('destinations'); }}
                            className="text-primary-600 hover:text-primary-800 font-semibold mr-3 text-xs">Edit</button>
                          <button onClick={async () => { if (!window.confirm(`Delete ${d.name}?`)) return; await deleteDestination(d._id); setDestinations(p => p.filter(x => x._id !== d._id)); }}
                            className="text-red-500 hover:text-red-700 font-semibold text-xs">Delete</button>
                        </td>
                      </tr>
                    ))}
                    {destinations.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-surface-400">No destinations. Run seed or add above.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ════ SETTINGS ════ */}
          {activeTab === 'settings' && (
            <div>
              <h1 className="font-bold text-2xl text-surface-900 mb-6">Settings</h1>
              <div className="bg-white rounded-2xl border border-surface-100 shadow-card p-6 max-w-md">
                <p className="text-surface-500 text-sm">Admin: <strong>{user?.name}</strong></p>
                <p className="text-surface-500 text-sm mt-1">Email: <strong>{user?.email}</strong></p>
                <p className="text-surface-500 text-sm mt-1">Role: <strong>{user?.role}</strong></p>
                <button onClick={() => { logout(); navigate('/'); }}
                  className="mt-5 bg-red-500 hover:bg-red-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm transition-all">
                  Logout
                </button>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}