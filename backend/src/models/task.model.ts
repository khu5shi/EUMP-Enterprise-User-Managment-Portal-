import mongoose, { Schema, Document } from 'mongoose';

export interface IAttachment {
  url: string;
  publicId: string;
  name: string;
}

export interface ITask extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
  dueDate: Date;
  dueTime: string;
  attachmentUrl?: string;
  attachmentPublicId?: string;
  attachments?: IAttachment[];
  projectId?: mongoose.Types.ObjectId;
  isDeleted?: boolean;
  deletedAt?: Date;
}

const taskSchema = new Schema<ITask>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  priority: { type: String, required: true, enum: ['low', 'medium', 'high'] },
  status: { type: String, required: true, enum: ['pending', 'in_progress', 'completed'] },
  dueDate: { type: Date, required: true },
  dueTime: { type: String, required: true, trim: true },
  attachmentUrl: { type: String, default: '' },
  attachmentPublicId: { type: String, default: '' },
  attachments: {
    type: [{
      url: { type: String, required: true },
      publicId: { type: String, required: true },
      name: { type: String, required: true },
    }],
    default: [],
  },
  projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date }
}, { timestamps: true });

export const Task = mongoose.model<ITask>('Task', taskSchema);
export default Task;
