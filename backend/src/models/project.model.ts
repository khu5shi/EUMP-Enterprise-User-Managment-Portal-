import mongoose, { Schema, Document } from 'mongoose';

export interface IProject extends Document {
  name: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed';
  employees: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
  isDeleted?: boolean;
  deletedAt?: Date;
}

const projectSchema = new Schema<IProject>({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, required: true, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
  employees: [{ type: Schema.Types.ObjectId, ref: 'User', default: [] }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date }
}, { timestamps: true });

export const Project = mongoose.model<IProject>('Project', projectSchema);
export default Project;
