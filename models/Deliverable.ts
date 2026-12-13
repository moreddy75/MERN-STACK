import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type DeliverableStatus = 'backlog' | 'in_progress' | 'in_review' | 'done';
export type DeliverablePriority = 'low' | 'medium' | 'high';

export interface DeliverableAttrs {
  projectId: Types.ObjectId;
  title: string;
  description: string;
  status: DeliverableStatus;
  priority: DeliverablePriority;
  estimatedHours: number;
  loggedHours: number;
  billable: boolean;
  invoiced: boolean;
  dueDate?: Date | null;
}

export interface DeliverableDocument extends Document, DeliverableAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const deliverableSchema = new Schema<DeliverableDocument>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Deliverable title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['backlog', 'in_progress', 'in_review', 'done'],
        message: 'Status must be backlog, in_progress, in_review, or done',
      },
      required: true,
      default: 'backlog',
      index: true,
    },
    priority: {
      type: String,
      enum: {
        values: ['low', 'medium', 'high'],
        message: 'Priority must be low, medium, or high',
      },
      required: true,
      default: 'medium',
    },
    estimatedHours: {
      type: Number,
      required: true,
      min: [0, 'Estimated hours cannot be negative'],
      max: [5000, 'Estimated hours cannot exceed 5000'],
      default: 0,
    },
    loggedHours: {
      type: Number,
      required: true,
      min: [0, 'Logged hours cannot be negative'],
      max: [5000, 'Logged hours cannot exceed 5000'],
      default: 0,
    },
    billable: {
      type: Boolean,
      required: true,
      default: true,
    },
    invoiced: {
      type: Boolean,
      required: true,
      default: false,
    },
    dueDate: {
      type: Date,
      default: null,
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

export const DeliverableModel: Model<DeliverableDocument> =
  mongoose.models.Deliverable ||
  mongoose.model<DeliverableDocument>('Deliverable', deliverableSchema);
