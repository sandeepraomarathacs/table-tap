import mongoose from 'mongoose'

const extraItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Extra name is required'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Extra price is required'],
      min: [0, 'Price cannot be negative'],
    },
  },
  { _id: false }
)

const menuItemSchema = new mongoose.Schema(
  {
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Restaurant ID is required'],
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: [120, 'Item name cannot exceed 120 characters'],
    },
    nameHi: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Hindi item name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    isVeg: {
      type: Boolean,
      default: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      url: { type: String, default: null },
      thumbUrl: { type: String, default: null },
    },
    isAvailable: {
      type: Boolean,
      default: true, // Live availability toggle
      index: true,
    },
    hasSpiceLevel: {
      type: Boolean,
      default: false,
    },
    spiceLevels: {
      type: [String],
      default: ['mild', 'medium', 'spicy'],
    },
    extras: {
      type: [extraItemSchema],
      default: [],
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
)

menuItemSchema.index({ restaurantId: 1, categoryId: 1, isAvailable: 1 })
menuItemSchema.index({ restaurantId: 1, sortOrder: 1 })

export const MenuItem = mongoose.model('MenuItem', menuItemSchema)
