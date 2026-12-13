import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface InvoiceAttrs {
  invoiceNumber: string;
  projectId: Types.ObjectId;
  deliverableIds: Types.ObjectId[];
  lineItems: InvoiceLineItem[];
  totalAmount: number;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date;
  paidAt?: Date | null;
  notes: string;
}

export interface InvoiceDocument extends Document, InvoiceAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const lineItemSchema = new Schema<InvoiceLineItem>(
  {
    description: {
      type: String,
      required: [true, 'Line item description is required'],
      trim: true,
      minlength: [1, 'Line item description cannot be empty'],
      maxlength: [240, 'Line item description cannot exceed 240 characters'],
    },
    quantity: {
      type: Number,
      required: true,
      min: [0.01, 'Quantity must be greater than 0'],
      max: [100000, 'Quantity is out of range'],
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative'],
      max: [10000000, 'Unit price is out of range'],
    },
    amount: {
      type: Number,
      required: true,
      min: [0, 'Line item amount cannot be negative'],
    },
  },
  { _id: false },
);

const invoiceSchema = new Schema<InvoiceDocument>(
  {
    invoiceNumber: {
      type: String,
      required: [true, 'Invoice number is required'],
      unique: true,
      trim: true,
      maxlength: [40, 'Invoice number cannot exceed 40 characters'],
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project reference is required'],
      index: true,
    },
    deliverableIds: {
      type: [Schema.Types.ObjectId],
      ref: 'Deliverable',
      default: [],
    },
    lineItems: {
      type: [lineItemSchema],
      validate: {
        validator: (items: InvoiceLineItem[]) => Array.isArray(items) && items.length > 0,
        message: 'Invoice must contain at least one line item',
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, 'Total amount cannot be negative'],
    },
    status: {
      type: String,
      enum: {
        values: ['draft', 'sent', 'paid', 'overdue'],
        message: 'Status must be draft, sent, paid, or overdue',
      },
      required: true,
      default: 'draft',
      index: true,
    },
    issueDate: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    dueDate: {
      type: Date,
      required: [true, 'Invoice due date is required'],
    },
    paidAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

export const InvoiceModel: Model<InvoiceDocument> =
  mongoose.models.Invoice || mongoose.model<InvoiceDocument>('Invoice', invoiceSchema);
