import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type BillingType = 'hourly' | 'fixed';
export type ProjectStatus = 'active' | 'on_hold' | 'completed';

export interface ProjectAttrs {
  name: string;
  clientName: string;
  clientEmail?: string;
  billingType: BillingType;
  rateOrBudget: number;
  status: ProjectStatus;
  dueDate?: Date | null;
  description: string;
}

export interface ProjectDocument extends Document, ProjectAttrs {
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<ProjectDocument>(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [120, 'Project name cannot exceed 120 characters'],
    },
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
      minlength: [2, 'Client name must be at least 2 characters'],
      maxlength: [100, 'Client name cannot exceed 100 characters'],
    },
    clientEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Client email cannot exceed 160 characters'],
      default: '',
    },
    billingType: {
      type: String,
      enum: {
        values: ['hourly', 'fixed'],
        message: 'Billing type must be either hourly or fixed',
      },
      required: true,
      default: 'hourly',
    },
    rateOrBudget: {
      type: Number,
      required: [true, 'Rate or budget is required'],
      min: [0, 'Rate or budget cannot be negative'],
      max: [10000000, 'Rate or budget is out of range'],
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'on_hold', 'completed'],
        message: 'Status must be active, on_hold, or completed',
      },
      required: true,
      default: 'active',
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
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

projectSchema.index({ name: 'text', clientName: 'text' });

export const ProjectModel: Model<ProjectDocument> =
  mongoose.models.Project || mongoose.model<ProjectDocument>('Project', projectSchema);
