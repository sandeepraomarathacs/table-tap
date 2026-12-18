import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  Plus,
  Search,
  Upload,
  Image as ImageIcon,
  Trash2,
  Edit2,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  Check,
  X,
  Camera,
  Layers,
  Sparkles,
} from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { useToast } from '../../components/ui/Toast'
import Button from '../../components/ui/Button'
import IconButton from '../../components/ui/IconButton'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import Switch from '../../components/ui/Switch'
import Drawer from '../../components/ui/Drawer'
import Modal from '../../components/ui/Modal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { FoodMark } from '../../components/ui/StatusPill'
import Skeleton, { DishCardSkeleton } from '../../components/ui/Skeleton'
import EmptyState from '../../components/ui/EmptyState'

// Helper to resolve image URL with backend host in development
const resolveImageUrl = (imgObj, fallbackUrl) => {
  const url = imgObj?.thumbUrl || imgObj?.url || fallbackUrl
  if (!url) return null
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  // Relative /uploads/ path: prefix with server host if in dev and not absolute
  const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5001' : '')
  return `${apiBase}${url}`
}

export default function AdminMenuPage() {
  const { user } = useAuth()
  const { subscribe } = useSocket()
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast()

  // Data state
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [restaurant, setRestaurant] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Selection & filter
  const [selectedCategoryId, setSelectedCategoryId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Category Modal State
  const [categoryModalOpen, setCategoryModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [categoryFormData, setCategoryFormData] = useState({ name: '', nameHi: '', isActive: true })
  const [categorySubmitting, setCategorySubmitting] = useState(false)
  const [categoryError, setCategoryError] = useState(null)

  // Dish Drawer State
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [itemFormData, setItemFormData] = useState({
    name: '',
    nameHi: '',
    description: '',
    categoryId: '',
    price: '',
    isVeg: true,
    isAvailable: true,
    hasSpiceLevel: false,
    spiceLevels: ['mild', 'medium', 'spicy'],
    extras: [],
  })
  const [isDirty, setIsDirty] = useState(false)
  const [itemSubmitting, setItemSubmitting] = useState(false)
  const [itemError, setItemError] = useState(null)

  // Photo upload state in Drawer
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoError, setPhotoError] = useState(null)
  const fileInputRef = useRef(null)

  // Confirm dialogs
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [unsavedConfirmOpen, setUnsavedConfirmOpen] = useState(false)

  // Fetch all menu data
  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [restRes, catRes, itemsRes] = await Promise.all([
        api.get('/api/restaurant/me'),
        api.get('/api/categories'),
        api.get('/api/menu-items'),
      ])

      setRestaurant(restRes.data?.restaurant || null)
      const fetchedCats = catRes.data?.data || []
      setCategories(fetchedCats)
      setItems(itemsRes.data?.data || [])

      if (fetchedCats.length > 0 && !selectedCategoryId) {
        setSelectedCategoryId(fetchedCats[0]._id)
      }
      setLoading(false)
    } catch (err) {
      console.error('Failed to load menu data:', err)
      setError(err.message || 'Unable to load menu data. Please refresh.')
      setLoading(false)
    }
  }, [selectedCategoryId])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Live socket updates for item availability
  useEffect(() => {
    const unsub = subscribe('menu:availability', (payload) => {
      setItems((prev) =>
        prev.map((it) => (it._id === payload.itemId ? { ...it, isAvailable: payload.isAvailable } : it))
      )
    })
    return () => unsub?.()
  }, [subscribe])

  // Category counts
  const itemCountByCat = useMemo(() => {
    const map = {}
    for (const it of items) {
      const catId = it.categoryId?._id || it.categoryId
      if (catId) {
        map[catId] = (map[catId] || 0) + 1
      }
    }
    return map
  }, [items])

  // Count dishes without photo
  const dishesWithoutPhotoCount = useMemo(() => {
    return items.filter((it) => !it.image?.url && !it.imageUrl).length
  }, [items])

  // Filter items by category and search
  const filteredItems = useMemo(() => {
    let result = items
    if (selectedCategoryId) {
      result = result.filter((it) => {
        const catId = it.categoryId?._id || it.categoryId
        return String(catId) === String(selectedCategoryId)
      })
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      result = result.filter(
        (it) =>
          it.name?.toLowerCase().includes(q) ||
          it.nameHi?.toLowerCase().includes(q) ||
          it.description?.toLowerCase().includes(q)
      )
    }

    return result
  }, [items, selectedCategoryId, searchQuery])

  // ── Category Handlers ──
  const openAddCategory = () => {
    setEditingCategory(null)
    setCategoryFormData({ name: '', nameHi: '', isActive: true })
    setCategoryError(null)
    setCategoryModalOpen(true)
  }

  const openEditCategory = (cat, e) => {
    e.stopPropagation()
    setEditingCategory(cat)
    setCategoryFormData({
      name: cat.name || '',
      nameHi: cat.nameHi || '',
      isActive: cat.isActive !== false,
    })
    setCategoryError(null)
    setCategoryModalOpen(true)
  }

  const handleSaveCategory = async (e) => {
    e.preventDefault()
    if (!categoryFormData.name.trim()) {
      setCategoryError('Category name is required')
      return
    }

    setCategorySubmitting(true)
    setCategoryError(null)

    try {
      if (editingCategory) {
        const res = await api.patch(`/api/categories/${editingCategory._id}`, categoryFormData)
        setCategories((prev) =>
          prev.map((c) => (c._id === editingCategory._id ? res.data?.category || c : c))
        )
        toastSuccess(`Category "${categoryFormData.name}" updated`)
      } else {
        const res = await api.post('/api/categories', categoryFormData)
        const newCat = res.data?.category
        setCategories((prev) => [...prev, newCat])
        if (!selectedCategoryId) setSelectedCategoryId(newCat._id)
        toastSuccess(`Category "${categoryFormData.name}" created`)
      }
      setCategoryModalOpen(false)
    } catch (err) {
      setCategoryError(err.message || 'Failed to save category')
    } finally {
      setCategorySubmitting(false)
    }
  }

  const handleDeleteCategory = (cat, e) => {
    e.stopPropagation()
    const count = itemCountByCat[cat._id] || 0
    if (count > 0) {
      toastError(`Cannot delete category with ${count} dishes. Move or delete dishes first.`)
      return
    }

    setConfirmDialog({
      title: 'Delete Category',
      message: `Are you sure you want to delete category "${cat.name}"? This cannot be undone.`,
      onConfirm: async () => {
        try {
          await api.delete(`/api/categories/${cat._id}`)
          setCategories((prev) => prev.filter((c) => c._id !== cat._id))
          if (selectedCategoryId === cat._id) {
            const remaining = categories.filter((c) => c._id !== cat._id)
            setSelectedCategoryId(remaining.length > 0 ? remaining[0]._id : null)
          }
          toastSuccess(`Category "${cat.name}" deleted`)
          setConfirmDialog(null)
        } catch (err) {
          toastError(err.message || 'Failed to delete category')
          setConfirmDialog(null)
        }
      },
    })
  }

  // ── Dish Item Handlers ──
  const openAddItem = () => {
    setEditingItem(null)
    setItemFormData({
      name: '',
      nameHi: '',
      description: '',
      categoryId: selectedCategoryId || (categories[0]?._id || ''),
      price: '',
      isVeg: true,
      isAvailable: true,
      hasSpiceLevel: false,
      spiceLevels: ['mild', 'medium', 'spicy'],
      extras: [],
    })
    setPhotoFile(null)
    setPhotoPreview(null)
    setPhotoError(null)
    setItemError(null)
    setIsDirty(false)
    setItemDrawerOpen(true)
  }

  const openEditItem = (item) => {
    setEditingItem(item)
    const catId = item.categoryId?._id || item.categoryId
    setItemFormData({
      name: item.name || '',
      nameHi: item.nameHi || '',
      description: item.description || '',
      categoryId: catId || '',
      price: item.price !== undefined ? String(item.price) : '',
      isVeg: item.isVeg !== false,
      isAvailable: item.isAvailable !== false,
      hasSpiceLevel: Boolean(item.hasSpiceLevel),
      spiceLevels: item.spiceLevels?.length ? item.spiceLevels : ['mild', 'medium', 'spicy'],
      extras: (item.extras || []).map((ex) => ({ name: ex.name, price: String(ex.price) })),
    })
    setPhotoFile(null)
    setPhotoPreview(resolveImageUrl(item.image, item.imageUrl))
    setPhotoError(null)
    setItemError(null)
    setIsDirty(false)
    setItemDrawerOpen(true)
  }

  const handleCloseDrawer = () => {
    if (isDirty) {
      setUnsavedConfirmOpen(true)
    } else {
      setItemDrawerOpen(false)
    }
  }

  // File selection & Dropzone validation
  const handleFileSelect = (file) => {
    if (!file) return
    setPhotoError(null)

    // Size check (max 5 MB)
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image must be under 5 MB')
      return
    }

    // Type check (JPEG, PNG, WebP)
    const validTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!validTypes.includes(file.type)) {
      setPhotoError('Only JPEG, PNG, and WebP images are allowed')
      return
    }

    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    setIsDirty(true)
  }

  const handleRemovePhoto = async () => {
    if (editingItem && editingItem.image?.url) {
      try {
        setPhotoUploading(true)
        await api.delete(`/api/menu-items/${editingItem._id}/image`)
        setEditingItem((prev) => ({ ...prev, image: null, imageUrl: '' }))
        setItems((prev) =>
          prev.map((it) => (it._id === editingItem._id ? { ...it, image: null, imageUrl: '' } : it))
        )
        setPhotoFile(null)
        setPhotoPreview(null)
        toastSuccess('Dish photo removed')
      } catch (err) {
        setPhotoError(err.message || 'Failed to remove image')
      } finally {
        setPhotoUploading(false)
      }
    } else {
      setPhotoFile(null)
      setPhotoPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSaveItem = async (e) => {
    e.preventDefault()

    // Form Validation
    if (!itemFormData.name.trim()) {
      setItemError('Dish name is required')
      return
    }
    const parsedPrice = parseFloat(itemFormData.price)
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      setItemError('Please enter a valid price')
      return
    }
    if (!itemFormData.categoryId) {
      setItemError('Please select a category')
      return
    }

    setItemSubmitting(true)
    setItemError(null)

    try {
      const payload = {
        name: itemFormData.name.trim(),
        nameHi: itemFormData.nameHi.trim(),
        description: itemFormData.description.trim(),
        categoryId: itemFormData.categoryId,
        price: parsedPrice,
        isVeg: itemFormData.isVeg,
        isAvailable: itemFormData.isAvailable,
        hasSpiceLevel: itemFormData.hasSpiceLevel,
        spiceLevels: itemFormData.hasSpiceLevel ? itemFormData.spiceLevels : [],
        extras: itemFormData.extras
          .filter((ex) => ex.name?.trim() && !isNaN(parseFloat(ex.price)))
          .map((ex) => ({ name: ex.name.trim(), price: parseFloat(ex.price) })),
      }

      let savedItem
      if (editingItem) {
        const res = await api.patch(`/api/menu-items/${editingItem._id}`, payload)
        savedItem = res.data?.menuItem || res.data?.data
        setItems((prev) => prev.map((it) => (it._id === editingItem._id ? { ...it, ...savedItem } : it)))
        toastSuccess(`Dish "${payload.name}" updated`)
      } else {
        const res = await api.post('/api/menu-items', payload)
        savedItem = res.data?.menuItem || res.data?.data
        setItems((prev) => [...prev, savedItem])
        toastSuccess(`Dish "${payload.name}" created`)
      }

      // If a new photo file was picked, upload it now
      if (photoFile && savedItem?._id) {
        try {
          setPhotoUploading(true)
          const formData = new FormData()
          formData.append('image', photoFile)
          const uploadRes = await api.post(`/api/menu-items/${savedItem._id}/image`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          })
          const updatedImage = uploadRes.data?.image
          setItems((prev) =>
            prev.map((it) => (it._id === savedItem._id ? { ...it, image: updatedImage } : it))
          )
          toastSuccess('Photo uploaded successfully')
        } catch (uploadErr) {
          toastError(uploadErr.message || 'Dish saved, but photo upload failed.')
        } finally {
          setPhotoUploading(false)
        }
      }

      setIsDirty(false)
      setItemDrawerOpen(false)
    } catch (err) {
      setItemError(err.message || 'Failed to save dish')
    } finally {
      setItemSubmitting(false)
    }
  }

  const handleToggleAvailability = async (item) => {
    const nextState = !item.isAvailable
    setItems((prev) =>
      prev.map((it) => (it._id === item._id ? { ...it, isAvailable: nextState } : it))
    )

    try {
      await api.patch(`/api/menu-items/${item._id}/availability`, { isAvailable: nextState })
      toastSuccess(`${item.name} is now ${nextState ? 'Available' : 'Unavailable'}`)
    } catch (err) {
      setItems((prev) =>
        prev.map((it) => (it._id === item._id ? { ...it, isAvailable: !nextState } : it))
      )
      toastError(err.message || 'Failed to toggle availability')
    }
  }

  const handleMoveItem = async (index, direction) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= filteredItems.length) return

    const newFiltered = [...filteredItems]
    const temp = newFiltered[index]
    newFiltered[index] = newFiltered[targetIndex]
    newFiltered[targetIndex] = temp

    const reorderedIds = new Set(newFiltered.map((it) => it._id))
    const unchanged = items.filter((it) => !reorderedIds.has(it._id))
    setItems([...unchanged, ...newFiltered])

    try {
      const payload = newFiltered.map((it, idx) => ({ id: it._id, sortOrder: idx }))
      await api.patch('/api/menu-items/reorder', { items: payload })
    } catch (err) {
      toastError('Could not save item order')
      fetchData()
    }
  }

  const handleDeleteItem = (item) => {
    setConfirmDialog({
      title: 'Delete Dish',
      message: `Are you sure you want to delete "${item.name}"? This cannot be undone.`,
      onConfirm: async () => {
        try {
          await api.delete(`/api/menu-items/${item._id}`)
          setItems((prev) => prev.filter((it) => it._id !== item._id))
          toastSuccess(`Dish "${item.name}" deleted`)
          setConfirmDialog(null)
        } catch (err) {
          toastError(err.message || 'Failed to delete dish')
          setConfirmDialog(null)
        }
      },
    })
  }

  return (
    <div className="space-y-6 pb-12">
      {/* ── Banner: Dishes without photo ── */}
      {dishesWithoutPhotoCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs shadow-card">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-amber-900">
                {dishesWithoutPhotoCount} {dishesWithoutPhotoCount === 1 ? 'dish has' : 'dishes have'} no photo
              </p>
              <p className="text-amber-700 mt-0.5">
                Adding appetizing photos increases guest reorders by up to 35%.
              </p>
            </div>
          </div>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => {
              // Open first dish missing photo
              const missing = items.find((it) => !it.image?.url && !it.imageUrl)
              if (missing) openEditItem(missing)
            }}
          >
            Add Photo
          </Button>
        </div>
      )}

      {/* ── Controls Strip: Search & New Actions ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card">
        <div className="relative flex-1 max-w-md">
          <Input
            id="dish-search"
            placeholder="Search dishes by name or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={Search}
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button variant="secondary" size="md" icon={Plus} onClick={openAddCategory}>
            Category
          </Button>
          <Button variant="primary" size="md" icon={Plus} onClick={openAddItem}>
            Add Dish
          </Button>
        </div>
      </div>

      {/* ── Category Pill Filter Strip ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          type="button"
          onClick={() => setSelectedCategoryId(null)}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 border select-none ${
            selectedCategoryId === null
              ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
          }`}
        >
          All Dishes ({items.length})
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat._id
          const count = itemCountByCat[cat._id] || 0

          return (
            <div
              key={cat._id}
              onClick={() => setSelectedCategoryId(cat._id)}
              className={`group flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 border cursor-pointer select-none ${
                isSelected
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <span>{cat.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isSelected ? 'bg-orange-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
              <button
                type="button"
                onClick={(e) => openEditCategory(cat, e)}
                className={`p-1 rounded-md opacity-60 group-hover:opacity-100 hover:bg-black/10 transition ${
                  isSelected ? 'text-white' : 'text-slate-400'
                }`}
                title="Edit category"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            </div>
          )
        })}
      </div>

      {/* ── Dish Catalog Grid ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => (
            <DishCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-card">
          <EmptyState
            icon={Layers}
            title={searchQuery ? 'No dishes match your search' : 'No dishes in this category'}
            description="Create delicious menu items with photos, descriptions and customizable spice levels."
            actionLabel="Add First Dish"
            onAction={openAddItem}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((dish, idx) => {
            const resolvedImg = resolveImageUrl(dish.image, dish.imageUrl)

            return (
              <div
                key={dish._id}
                className={`bg-white rounded-2xl border p-4 shadow-card hover:shadow-card-hover transition-all flex flex-col justify-between gap-3 ${
                  dish.isAvailable ? 'border-slate-200/80' : 'border-slate-200 opacity-60 bg-slate-50/50'
                }`}
              >
                <div className="flex gap-4 items-start">
                  {/* Photo Thumbnail */}
                  <div className="relative w-24 h-20 rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200/80">
                    {resolvedImg ? (
                      <img
                        src={resolvedImg}
                        alt={dish.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                        onError={(e) => {
                          e.target.style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-50 gap-1">
                        <ImageIcon className="w-5 h-5 opacity-40" />
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          No photo
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Dish Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <FoodMark isVeg={dish.isVeg} size="sm" />
                      <h4 className="text-sm font-bold text-slate-900 truncate">{dish.name}</h4>
                    </div>
                    {dish.nameHi && (
                      <p className="text-[11px] text-slate-500 font-medium truncate">{dish.nameHi}</p>
                    )}
                    {dish.description && (
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                        {dish.description}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        ₹{dish.price}
                      </span>
                      {dish.hasSpiceLevel && (
                        <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                          Spicy
                        </span>
                      )}
                      {dish.extras?.length > 0 && (
                        <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                          +{dish.extras.length} add-ons
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Controls: Availability Switch, Reorder, Edit, Delete */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={dish.isAvailable}
                      onChange={() => handleToggleAvailability(dish)}
                      label={dish.isAvailable ? 'In stock' : '86’d'}
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Up / Down reorder */}
                    <IconButton
                      icon={ChevronUp}
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => handleMoveItem(idx, -1)}
                      title="Move up"
                      aria-label="Move dish up"
                    />
                    <IconButton
                      icon={ChevronDown}
                      size="sm"
                      disabled={idx === filteredItems.length - 1}
                      onClick={() => handleMoveItem(idx, 1)}
                      title="Move down"
                      aria-label="Move dish down"
                    />
                    <IconButton
                      icon={Edit2}
                      size="sm"
                      onClick={() => openEditItem(dish)}
                      title="Edit dish"
                      aria-label="Edit dish"
                    />
                    <IconButton
                      icon={Trash2}
                      size="sm"
                      variant="danger"
                      onClick={() => handleDeleteItem(dish)}
                      title="Delete dish"
                      aria-label="Delete dish"
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Dish Drawer (Add / Edit) with Sections ── */}
      <Drawer
        isOpen={itemDrawerOpen}
        onClose={handleCloseDrawer}
        title={editingItem ? `Edit "${editingItem.name}"` : 'Create New Dish'}
        subtitle="Manage dish details, high-res photo, pricing and options"
        width="lg"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={handleCloseDrawer} disabled={itemSubmitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={itemSubmitting || photoUploading}
              onClick={handleSaveItem}
            >
              {editingItem ? 'Save Changes' : 'Create Dish'}
            </Button>
          </div>
        }
      >
        <form onSubmit={handleSaveItem} className="space-y-6">
          {itemError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{itemError}</span>
            </div>
          )}

          {/* Section 1: Basic Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              1. Basic Information
            </h3>
            <Input
              label="Dish Name (English)"
              required
              value={itemFormData.name}
              onChange={(e) => {
                setItemFormData({ ...itemFormData, name: e.target.value })
                setIsDirty(true)
              }}
              placeholder="e.g. Paneer Butter Masala"
            />
            <Input
              label="Dish Name (Hindi / Regional)"
              value={itemFormData.nameHi}
              onChange={(e) => {
                setItemFormData({ ...itemFormData, nameHi: e.target.value })
                setIsDirty(true)
              }}
              placeholder="e.g. पनीर बटर मसाला"
            />
            <Select
              label="Category"
              required
              value={itemFormData.categoryId}
              onChange={(e) => {
                setItemFormData({ ...itemFormData, categoryId: e.target.value })
                setIsDirty(true)
              }}
              options={categories.map((c) => ({ label: c.name, value: c._id }))}
            />
            <Textarea
              label="Description"
              rows={3}
              value={itemFormData.description}
              onChange={(e) => {
                setItemFormData({ ...itemFormData, description: e.target.value })
                setIsDirty(true)
              }}
              placeholder="e.g. Fresh cottage cheese cubes simmered in a rich tomato and butter gravy."
            />
          </div>

          {/* Section 2: Pricing and Type */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              2. Pricing & Diet
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Price (₹)"
                type="number"
                step="0.01"
                min="0"
                required
                value={itemFormData.price}
                onChange={(e) => {
                  setItemFormData({ ...itemFormData, price: e.target.value })
                  setIsDirty(true)
                }}
                placeholder="240"
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Dietary Classification
                </label>
                <div className="flex items-center gap-3 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="isVeg"
                      checked={itemFormData.isVeg}
                      onChange={() => {
                        setItemFormData({ ...itemFormData, isVeg: true })
                        setIsDirty(true)
                      }}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <FoodMark isVeg={true} size="sm" />
                    <span>Veg</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="isVeg"
                      checked={!itemFormData.isVeg}
                      onChange={() => {
                        setItemFormData({ ...itemFormData, isVeg: false })
                        setIsDirty(true)
                      }}
                      className="text-orange-600 focus:ring-orange-500"
                    />
                    <FoodMark isVeg={false} size="sm" />
                    <span>Non-Veg</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Dish Photo Dropzone */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                3. Dish Photo
              </h3>
              <span className="text-[11px] text-slate-400">JPEG, PNG or WebP • Max 5 MB</span>
            </div>

            {photoError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}

            {/* Photo Preview or Dropzone */}
            {photoPreview ? (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex flex-col items-center p-4">
                <img
                  src={photoPreview}
                  alt="Dish preview"
                  className="w-full max-h-56 object-cover rounded-xl shadow-xs"
                />
                <div className="flex items-center gap-3 mt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Upload}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace Photo
                  </Button>
                  <Button
                    variant="dangerGhost"
                    size="sm"
                    icon={Trash2}
                    onClick={handleRemovePhoto}
                    disabled={photoUploading}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (e.dataTransfer.files?.[0]) {
                    handleFileSelect(e.dataTransfer.files[0])
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 hover:border-orange-400 rounded-2xl p-6 text-center cursor-pointer transition bg-slate-50/50 hover:bg-orange-50/20"
              >
                <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto mb-3">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-slate-800">
                  Click or drag photo here to upload
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Photos are cropped to 800x600 WebP with high-speed thumbnails
                </p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  handleFileSelect(e.target.files[0])
                }
              }}
            />
          </div>

          {/* Section 4: Options & Add-ons */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              4. Customization & Extras
            </h3>

            {/* Spice levels toggle */}
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">Spice Level Choices</span>
                <span className="text-[11px] text-slate-400 block">Allow guest to choose Mild, Medium or Spicy</span>
              </div>
              <Switch
                checked={itemFormData.hasSpiceLevel}
                onChange={(checked) => {
                  setItemFormData({ ...itemFormData, hasSpiceLevel: checked })
                  setIsDirty(true)
                }}
              />
            </div>

            {/* Extras table */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Paid Add-ons & Extras</span>
                <button
                  type="button"
                  onClick={() => {
                    setItemFormData({
                      ...itemFormData,
                      extras: [...itemFormData.extras, { name: '', price: '' }],
                    })
                    setIsDirty(true)
                  }}
                  className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add extra
                </button>
              </div>

              {itemFormData.extras.map((ex, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="Extra Cheese, Gravy, etc."
                    value={ex.name}
                    onChange={(e) => {
                      const copy = [...itemFormData.extras]
                      copy[idx].name = e.target.value
                      setItemFormData({ ...itemFormData, extras: copy })
                      setIsDirty(true)
                    }}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="Price"
                    value={ex.price}
                    onChange={(e) => {
                      const copy = [...itemFormData.extras]
                      copy[idx].price = e.target.value
                      setItemFormData({ ...itemFormData, extras: copy })
                      setIsDirty(true)
                    }}
                    className="w-28"
                  />
                  <IconButton
                    icon={Trash2}
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setItemFormData({
                        ...itemFormData,
                        extras: itemFormData.extras.filter((_, i) => i !== idx),
                      })
                      setIsDirty(true)
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </form>
      </Drawer>

      {/* ── Category Modal ── */}
      <Modal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? 'Edit Category' : 'Create Category'}
        size="sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          {categoryError && (
            <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">
              {categoryError}
            </div>
          )}
          <Input
            label="Category Name (English)"
            required
            value={categoryFormData.name}
            onChange={(e) => setCategoryFormData({ ...categoryFormData, name: e.target.value })}
            placeholder="e.g. Starters & Snacks"
          />
          <Input
            label="Category Name (Hindi)"
            value={categoryFormData.nameHi}
            onChange={(e) => setCategoryFormData({ ...categoryFormData, nameHi: e.target.value })}
            placeholder="e.g. नाश्ता और ऐपेटाइज़र"
          />
          <Switch
            label="Category Active"
            description="Active categories appear on customer menu"
            checked={categoryFormData.isActive}
            onChange={(val) => setCategoryFormData({ ...categoryFormData, isActive: val })}
          />

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setCategoryModalOpen(false)}
              disabled={categorySubmitting}
            >
              Cancel
            </Button>
            <Button variant="primary" size="md" loading={categorySubmitting} type="submit">
              {editingCategory ? 'Save Category' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Unsaved Changes Warning Modal ── */}
      <ConfirmDialog
        isOpen={unsavedConfirmOpen}
        onClose={() => setUnsavedConfirmOpen(false)}
        onConfirm={() => {
          setUnsavedConfirmOpen(false)
          setIsDirty(false)
          setItemDrawerOpen(false)
        }}
        title="Discard Unsaved Changes?"
        message="You have unsaved changes in this dish. If you leave now, your edits will be discarded."
        confirmLabel="Discard Changes"
        variant="warning"
      />

      {/* ── Delete Confirm Dialog ── */}
      {confirmDialog && (
        <ConfirmDialog
          isOpen={Boolean(confirmDialog)}
          onClose={() => setConfirmDialog(null)}
          onConfirm={confirmDialog.onConfirm}
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel="Delete"
          variant="danger"
        />
      )}
    </div>
  )
}
