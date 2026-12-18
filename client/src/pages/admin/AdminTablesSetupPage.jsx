import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'

export default function AdminTablesSetupPage() {
  const { user } = useAuth()
  const isOwnerOrManager = ['owner', 'manager'].includes(user?.role)

  const [tables, setTables] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [toast, setToast] = useState(null)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [addFormData, setAddFormData] = useState({ number: '', label: '', section: 'Main Dining Hall' })
  const [addSubmitting, setAddSubmitting] = useState(false)
  const [addError, setAddError] = useState(null)

  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkFormData, setBulkFormData] = useState({ count: '5', startNumber: '1', section: 'Main Dining Hall' })
  const [bulkSubmitting, setBulkSubmitting] = useState(false)
  const [bulkError, setBulkError] = useState(null)

  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingTable, setEditingTable] = useState(null)
  const [editFormData, setEditFormData] = useState({ label: '', section: '' })
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editError, setEditError] = useState(null)

  const [confirmDialog, setConfirmDialog] = useState(null)

  const fetchTables = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.get('/api/tables')
      setTables(res.data?.data || [])
      setLoading(false)
    } catch (err) {
      console.error('Failed to load tables:', err)
      setError(err.message || 'Unable to load tables')
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTables()
  }, [fetchTables])

  // Single Add
  const handleAddTable = async (e) => {
    e.preventDefault()
    if (!addFormData.number.trim()) {
      setAddError('Table number is required')
      return
    }
    try {
      setAddSubmitting(true)
      setAddError(null)
      await api.post('/api/tables', {
        number: addFormData.number.trim(),
        label: addFormData.label.trim() || `Table ${addFormData.number.trim()}`,
        section: addFormData.section.trim(),
      })
      showToast(`Table ${addFormData.number.trim()} created successfully`)
      setAddModalOpen(false)
      setAddFormData({ number: '', label: '', section: 'Main Dining Hall' })
      fetchTables()
    } catch (err) {
      setAddError(err.message || 'Failed to create table')
    } finally {
      setAddSubmitting(false)
    }
  }

  // Bulk Add
  const handleBulkAdd = async (e) => {
    e.preventDefault()
    const countNum = parseInt(bulkFormData.count, 10)
    if (isNaN(countNum) || countNum < 1 || countNum > 100) {
      setBulkError('Count must be between 1 and 100')
      return
    }
    try {
      setBulkSubmitting(true)
      setBulkError(null)
      const res = await api.post('/api/tables/bulk', {
        count: countNum,
        startNumber: parseInt(bulkFormData.startNumber, 10) || 1,
        section: bulkFormData.section.trim(),
      })
      showToast(res.data?.message || 'Bulk tables created')
      setBulkModalOpen(false)
      fetchTables()
    } catch (err) {
      setBulkError(err.message || 'Failed to bulk create tables')
    } finally {
      setBulkSubmitting(false)
    }
  }

  // Edit Table
  const openEdit = (table) => {
    setEditingTable(table)
    setEditFormData({ label: table.label || '', section: table.section || '' })
    setEditError(null)
    setEditModalOpen(true)
  }

  const handleEditTable = async (e) => {
    e.preventDefault()
    try {
      setEditSubmitting(true)
      setEditError(null)
      await api.patch(`/api/tables/${editingTable.id || editingTable._id}`, {
        label: editFormData.label.trim(),
        section: editFormData.section.trim(),
      })
      showToast(`Table ${editingTable.number} updated`)
      setEditModalOpen(false)
      fetchTables()
    } catch (err) {
      setEditError(err.message || 'Failed to update table')
    } finally {
      setEditSubmitting(false)
    }
  }

  // Toggle Active
  const handleToggleActive = async (table) => {
    try {
      const nextActive = !table.isActive
      await api.patch(`/api/tables/${table.id || table._id}`, { isActive: nextActive })
      setTables((prev) =>
        prev.map((t) => ((t.id || t._id) === (table.id || table._id) ? { ...t, isActive: nextActive } : t))
      )
      showToast(`Table ${table.number} ${nextActive ? 'activated' : 'deactivated'}`)
    } catch (err) {
      showToast(err.message || 'Failed to update table status', 'error')
    }
  }

  // Delete Table
  const handleDeleteTable = (table) => {
    setConfirmDialog({
      title: `Delete Table ${table.number}`,
      message: `Are you sure you want to delete Table ${table.number}? This will permanently remove its record. If it has active sessions, deactivate it instead.`,
      confirmText: 'Delete Table',
      onConfirm: async () => {
        try {
          await api.delete(`/api/tables/${table.id || table._id}`)
          showToast(`Table ${table.number} deleted`)
          setTables((prev) => prev.filter((t) => (t.id || t._id) !== (table.id || table._id)))
          setConfirmDialog(null)
        } catch (err) {
          const msg = err.message || ''
          if (msg.includes('open') || msg.includes('session') || msg.includes('customer session')) {
            showToast('Cannot delete table with open session. Deactivate it instead.', 'error')
          } else {
            showToast(msg || 'Failed to delete table', 'error')
          }
          setConfirmDialog(null)
        }
      },
    })
  }

  // Regenerate Single QR
  const handleRotateQR = (table) => {
    setConfirmDialog({
      title: `Regenerate QR for Table ${table.number}?`,
      message: 'Printed QR codes for this table will stop working for ordering. Real guests scanning old printed codes will be blocked.',
      confirmText: 'Regenerate QR',
      onConfirm: async () => {
        try {
          const res = await api.post(`/api/tables/${table.id || table._id}/qr/rotate`)
          showToast(`QR rotated for Table ${table.number}`)
          fetchTables()
          setConfirmDialog(null)
        } catch (err) {
          showToast(err.message || 'Failed to regenerate QR code', 'error')
          setConfirmDialog(null)
        }
      },
    })
  }

  // Regenerate ALL QRs
  const handleRotateAll = () => {
    setConfirmDialog({
      title: '⚠️ REGENERATE ALL QR CODES?',
      message: 'Printed QR codes for ALL tables in your restaurant will stop working immediately for placing orders. You will need to print and replace every physical QR card.',
      confirmText: 'Yes, Regenerate ALL',
      onConfirm: async () => {
        try {
          await api.post('/api/tables/qr/rotate-all')
          showToast('All QR codes regenerated successfully!')
          fetchTables()
          setConfirmDialog(null)
        } catch (err) {
          showToast(err.message || 'Failed to rotate all QR codes', 'error')
          setConfirmDialog(null)
        }
      },
    })
  }

  return (
    <div className="flex-1 flex flex-col p-4 md:p-6 bg-slate-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>🪑</span>
            <span>Tables Setup & QR Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Configure floor tables, sections, and manage secure ordering QR codes
          </p>
        </div>

        {isOwnerOrManager && (
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to="/admin/setup/qr-print"
              className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <span>🖨️</span>
              <span>Print QR Cards</span>
            </Link>

            <button
              type="button"
              onClick={handleRotateAll}
              className="min-h-[42px] px-3 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              title="Regenerate QR security tokens for all tables"
            >
              <span>🔄</span>
              <span>Regenerate All</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBulkError(null)
                setBulkModalOpen(true)
              }}
              className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-orange-50 text-orange-600 border border-orange-200 font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>➕</span>
              <span>Bulk Add</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAddError(null)
                setAddModalOpen(true)
              }}
              className="min-h-[42px] px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <span>➕</span>
              <span>Add Table</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-500">Loading tables...</p>
          </div>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-center">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            onClick={fetchTables}
            className="mt-3 px-4 py-2 bg-rose-600 text-white font-bold text-xs rounded-xl"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Total Tables: {tables.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-extrabold border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-4">Table</th>
                  <th className="py-3 px-4">Label</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">QR Rotated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tables.map((tbl) => (
                  <tr key={tbl.id || tbl._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-black text-slate-900 text-sm">
                      #{tbl.number}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700">
                      {tbl.label || `Table ${tbl.number}`}
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-medium">
                      {tbl.section || 'hall'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          tbl.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${tbl.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        <span>{tbl.isActive ? 'Active' : 'Deactivated'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {tbl.qrTokenRotatedAt
                        ? new Date(tbl.qrTokenRotatedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                        : 'Initial'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {/* Customer page with ?k= */}
                      {tbl.qrUrl && (
                        <a
                          href={tbl.qrUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 font-bold text-[11px] transition-colors"
                          title="Open customer menu page with QR security token"
                        >
                          <span>📱</span>
                          <span>Open</span>
                        </a>
                      )}

                      {isOwnerOrManager && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRotateQR(tbl)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                            title="Regenerate QR security token for this table"
                          >
                            <span>🔄</span>
                            <span>QR</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEdit(tbl)}
                            className="inline-flex items-center px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                            title="Edit Table Label & Section"
                          >
                            ✏️
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleActive(tbl)}
                            className={`inline-flex items-center px-2 py-1.5 rounded-lg font-bold text-[11px] transition-colors cursor-pointer ${
                              tbl.isActive
                                ? 'bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            }`}
                            title={tbl.isActive ? 'Deactivate Table' : 'Activate Table'}
                          >
                            {tbl.isActive ? 'Deactivate' : 'Activate'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteTable(tbl)}
                            className="inline-flex items-center px-2 py-1.5 bg-slate-100 hover:bg-rose-100 text-rose-600 rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                            title="Delete Table"
                          >
                            🗑️
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── ADD TABLE MODAL ── */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-extrabold text-slate-900 mb-4">Add Single Table</h3>
            {addError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                {addError}
              </div>
            )}
            <form onSubmit={handleAddTable} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Table Number *
                </label>
                <input
                  type="text"
                  required
                  value={addFormData.number}
                  onChange={(e) => setAddFormData({ ...addFormData, number: e.target.value })}
                  placeholder="e.g. 11, T1"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Label (Optional)
                </label>
                <input
                  type="text"
                  value={addFormData.label}
                  onChange={(e) => setAddFormData({ ...addFormData, label: e.target.value })}
                  placeholder="e.g. Window Corner Table"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  value={addFormData.section}
                  onChange={(e) => setAddFormData({ ...addFormData, section: e.target.value })}
                  placeholder="e.g. Main Dining Hall, Terrace"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="min-h-[42px] px-5 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-2"
                >
                  {addSubmitting && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Create Table</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── BULK ADD MODAL ── */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-extrabold text-slate-900 mb-4">Bulk Create Tables</h3>
            {bulkError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                {bulkError}
              </div>
            )}
            <form onSubmit={handleBulkAdd} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Count (1-100) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={bulkFormData.count}
                    onChange={(e) => setBulkFormData({ ...bulkFormData, count: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Start Number
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={bulkFormData.startNumber}
                    onChange={(e) => setBulkFormData({ ...bulkFormData, startNumber: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  value={bulkFormData.section}
                  onChange={(e) => setBulkFormData({ ...bulkFormData, section: e.target.value })}
                  placeholder="e.g. Main Dining Hall"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkSubmitting}
                  className="min-h-[42px] px-5 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-2"
                >
                  {bulkSubmitting && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Generate Tables</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT MODAL ── */}
      {editModalOpen && editingTable && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-extrabold text-slate-900 mb-4">Edit Table #{editingTable.number}</h3>
            {editError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                {editError}
              </div>
            )}
            <form onSubmit={handleEditTable} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Label
                </label>
                <input
                  type="text"
                  value={editFormData.label}
                  onChange={(e) => setEditFormData({ ...editFormData, label: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Section
                </label>
                <input
                  type="text"
                  value={editFormData.section}
                  onChange={(e) => setEditFormData({ ...editFormData, section: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="min-h-[42px] px-5 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-2"
                >
                  {editSubmitting && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Save</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CONFIRM DIALOG ── */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200">
            <h3 className="text-sm font-extrabold text-slate-900 mb-2">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-600 mb-5 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="min-h-[40px] px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className="min-h-[40px] px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-colors"
              >
                {confirmDialog.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
