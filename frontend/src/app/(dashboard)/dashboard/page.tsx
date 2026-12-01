'use client';

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, Trash2, Paperclip, X, Clock, FileText, Calendar,
  Users, Settings, Key, AlertTriangle, CheckCircle, ShieldAlert,
  FolderOpen, FolderPlus, Kanban, LineChart, Shield, Download, Trash, ClipboardCheck,
  Eye, Pencil, BrainCircuit, RefreshCw
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from '@/lib/toast';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import { createTaskSchema } from '@/lib/zodSchemas';
import ImageUpload from '@/components/shared/ImageUpload';
import ConfirmModal from '@/components/shared/ConfirmModal';
import ProfileModal from '@/components/shared/ProfileModal';
import { CustomPieChart, CustomBarChart, CustomLineChart } from '@/components/shared/DashboardCharts';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useRouter } from 'next/navigation';
import { ROUTES } from '@/constants/routes';

interface AuditMonitorFlag {
  ruleName: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: string;
  actorId: string;
  actionType: string;
  count: number;
}

interface AuditMonitorResponse {
  windowHours: number;
  riskLevel: 'low' | 'medium' | 'high';
  summary: string;
  recommendedActions: string[];
  flags: AuditMonitorFlag[];
  aiAvailable: boolean;
  failureReason?: string;
  cached: boolean;
}

// Helper: reads a text file and displays its contents
function TxtPreviewPane({ file }: { file: File }) {
  const [content, setContent] = React.useState<string | null>(null);
  React.useEffect(() => {
    const reader = new FileReader();
    reader.onload = (e) => setContent(e.target?.result as string);
    reader.readAsText(file);
  }, [file]);
  if (content === null) {
    return <p className="text-xs text-slate-400 font-semibold text-center py-8">Loading...</p>;
  }
  return (
    <pre className="text-xs text-slate-700 font-mono whitespace-pre-wrap break-words leading-relaxed bg-white rounded-lg p-4 border border-slate-100 overflow-auto">
      {content}
    </pre>
  );
}

// File Preview Modal
function FilePreviewModal({ file, onClose }: { file: File; onClose: () => void }) {
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf';
  const isTxt = file.type === 'text/plain';
  const objectUrl = React.useMemo(() => URL.createObjectURL(file), [file]);
  React.useEffect(() => () => URL.revokeObjectURL(objectUrl), [objectUrl]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl z-10 flex flex-col"
        style={{ maxHeight: '88vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-xs font-bold text-slate-800 truncate">{file.name}</span>
            <span className="text-[9px] font-semibold text-slate-400 shrink-0">
              ({(file.size / 1024).toFixed(1)} KB)
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={objectUrl}
              download={file.name}
              className="flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-blue-600 border border-slate-200 hover:border-blue-400 rounded-lg px-2.5 py-1.5 transition-colors"
            >
              <Download className="w-3 h-3" />
              Download
            </a>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors outline-none"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="flex-1 overflow-auto p-4 bg-slate-50 rounded-b-2xl">
          {isImage && (
            <img
              src={objectUrl}
              alt={file.name}
              className="max-w-full mx-auto rounded-lg shadow-sm object-contain"
            />
          )}
          {isPdf && (
            <iframe
              src={objectUrl}
              className="w-full rounded-lg bg-white border-0"
              style={{ height: '65vh' }}
              title={file.name}
            />
          )}
          {isTxt && <TxtPreviewPane file={file} />}
          {!isImage && !isPdf && !isTxt && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <FileText className="w-12 h-12 text-blue-200" />
              <p className="text-sm font-bold text-slate-700">Preview not available for this file type</p>
              <p className="text-xs text-slate-400 font-semibold">Use the Download button above to open it locally.</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentTab = searchParams?.get('tab') || 'dashboard';
  const { user, searchQuery } = useAuthStore();
  const { t } = useTranslation();

  // Grid Controls States
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const itemsPerPage = 5;

  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);
  const [auditWindowHours, setAuditWindowHours] = useState(24);

  // Task Registry Table Pagination and Actions
  const [tasksPage, setTasksPage] = useState(1);
  const tasksPerPage = 5;
  const [viewingTask, setViewingTask] = useState<any | null>(null);
  const [editingTask, setEditingTask] = useState<any | null>(null);
  const [editAttachments, setEditAttachments] = useState<File[]>([]);

  // Edit Task Form States
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editProjectId, setEditProjectId] = useState('');
  const [editUserId, setEditUserId] = useState('');
  const [editStatus, setEditStatus] = useState<'pending' | 'in_progress' | 'completed'>('pending');
  const [editPriority, setEditPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [editDueDate, setEditDueDate] = useState('');
  const [editDueTime, setEditDueTime] = useState('');
  const [editFormError, setEditFormError] = useState<string | null>(null);

  const openEditModal = (task: any) => {
    setEditingTask(task);
    setEditTitle(task.title || '');
    setEditDesc(task.description || '');
    setEditProjectId(task.projectId?._id || task.projectId || '');
    setEditUserId(task.userId?._id || task.userId || '');
    setEditStatus(task.status || 'pending');
    setEditPriority(task.priority || 'medium');
    setEditDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
    setEditDueTime(task.dueTime || '');
    setEditFormError(null);
    setEditAttachments([]);
  };

  // Add Task Modal State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskAttachments, setTaskAttachments] = useState<File[]>([]);
  const [taskFormError, setTaskFormError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);

  // Invite Employee Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteFormError, setInviteFormError] = useState<string | null>(null);

  // Deletion/Block Targets States
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [deletingEmployeeId, setDeletingEmployeeId] = useState<string | null>(null);
  const [selectedEmployeeForReset, setSelectedEmployeeForReset] = useState<string | null>(null);

  // New Project State
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [projectEmployees, setProjectEmployees] = useState<string[]>([]);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);

  const todayString = new Date().toISOString().split('T')[0];

  const ensurePeriod = (msg: string) => {
    if (!msg) return '';
    const trimmed = msg.trim();
    return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
  };

  // --- Queries ---

  // Tasks Query
  const { data: tasksResponse, isLoading: isTasksLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await apiClient.get('/tasks');
      return res.data;
    },
  });

  // Projects Query
  const { data: projectsResponse } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await apiClient.get('/projects');
      return res.data;
    },
  });
  const projects = projectsResponse?.data || [];

  const tasks = (tasksResponse?.data || [])
    .filter((t: any) => {
      if (user?.role === 'employee') {
        const assignedId = t.userId?._id || t.userId;
        return assignedId === user._id;
      }
      return true;
    });

  // Admin Dashboard Stats Query
  const { data: statsResponse } = useQuery({
    queryKey: ['dashboardStats'],
    queryFn: async () => {
      const res = await apiClient.get('/employees/dashboard/stats');
      return res.data;
    },
    enabled: user?.role === 'admin',
  });
  const stats = statsResponse?.data;

  // Security Audit Logs Query
  const { data: logsResponse, isLoading: isLogsLoading } = useQuery({
    queryKey: ['auditLogs', currentPage, statusFilter, searchQuery],
    queryFn: async () => {
      const res = await apiClient.get('/employees/dashboard/audit-logs', {
        params: {
          search: searchQuery,
          action: statusFilter,
          page: currentPage,
          limit: itemsPerPage,
        },
      });
      return res.data;
    },
    enabled: user?.role === 'admin' && currentTab === 'dashboard',
  });
  const logs = logsResponse?.data?.logs || [];
  const totalLogs = logsResponse?.data?.total || 0;
  const totalPages = Math.ceil(totalLogs / itemsPerPage);

  // AI Audit Monitor Query
  const {
    data: auditMonitorResponse,
    isLoading: isAuditMonitorLoading,
    isError: isAuditMonitorError,
    refetch: refetchAuditMonitor,
  } = useQuery({
    queryKey: ['auditMonitor', auditWindowHours],
    queryFn: async () => {
      const res = await apiClient.get('/employees/dashboard/audit-monitor', {
        params: { windowHours: auditWindowHours },
      });
      return res.data as { data: AuditMonitorResponse };
    },
    enabled: user?.role === 'admin' && currentTab === 'dashboard',
  });
  const auditMonitor = auditMonitorResponse?.data;

  // Employees Directory Query
  const { data: employeesResponse, isLoading: isEmployeesLoading } = useQuery({
    queryKey: ['employees', currentPage, searchQuery],
    queryFn: async () => {
      const res = await apiClient.get('/employees', {
        params: {
          search: searchQuery,
          page: currentPage,
          limit: itemsPerPage,
        },
      });
      return res.data;
    },
    enabled: user?.role === 'admin' && (currentTab === 'dashboard' || currentTab === 'add-employee' || currentTab === 'add-project' || currentTab === 'task-management'),
  });
  const employees = employeesResponse?.data?.employees || [];
  const totalEmployeesCount = employeesResponse?.data?.total || 0;
  const totalEmployeePages = Math.ceil(totalEmployeesCount / itemsPerPage);

  const calculatedStats = useMemo(() => {
    if (!employees.length) {
      return {
        totalEmployees: 0,
        activeEmployees: 0,
        pendingVerification: 0,
        blockedEmployees: 0,
        avgProfileCompletion: 0
      };
    }

    const total = employees.length;
    const active = employees.filter((e: any) => e.employeeStatus === 'active').length;
    const pending = employees.filter((e: any) => e.employeeStatus === 'pending_verification' || e.employeeStatus === 'pending_profile').length;
    const blocked = employees.filter((e: any) => e.employeeStatus === 'temporary_blocked' || e.employeeStatus === 'permanent_blocked').length;

    const fields = ['firstName', 'lastName', 'phone', 'countryCode', 'gender', 'dateOfBirth', 'preferredContactTime', 'country', 'state', 'city', 'profilePicture'];
    let totalComp = 0;
    employees.forEach((emp: any) => {
      let filled = 0;
      fields.forEach(f => {
        if (emp[f]) filled++;
      });
      totalComp += (filled / fields.length) * 100;
    });

    return {
      totalEmployees: total,
      activeEmployees: active,
      pendingVerification: pending,
      blockedEmployees: blocked,
      avgProfileCompletion: Math.round(totalComp / total)
    };
  }, [employees]);

  const filteredMetricEmployees = useMemo(() => {
    if (!selectedMetric) return [];
    switch (selectedMetric) {
      case 'active':
        return employees.filter((e: any) => e.employeeStatus === 'active');
      case 'pending':
        return employees.filter((e: any) => e.employeeStatus === 'pending_verification' || e.employeeStatus === 'pending_profile');
      case 'blocked':
        return employees.filter((e: any) => e.employeeStatus === 'temporary_blocked' || e.employeeStatus === 'permanent_blocked');
      case 'total':
      case 'avgComplete':
      default:
        return employees;
    }
  }, [selectedMetric, employees]);

  // --- Mutations ---

  // Add Task
  const addTaskMutation = useMutation({
    mutationFn: async (taskData: any) => {
      const formData = new FormData();
      Object.keys(taskData).forEach((key) => {
        formData.append(key, taskData[key]);
      });
      if (taskAttachments.length > 0) {
        taskAttachments.forEach((file) => {
          formData.append('attachments', file);
        });
      }
      const res = await apiClient.post('/tasks', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Task created successfully."));
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setTaskModalOpen(false);
      setTaskAttachments([]);
      setTaskFormError(null);
      resetTaskForm();
    },
    onError: (error: any) => {
      setTaskFormError(ensurePeriod(error.response?.data?.message || "Failed to create task."));
    },
  });

  // Update Task Status (for Employee) or full fields
  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      const res = await apiClient.put(`/tasks/${id}`, payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Task updated successfully."));
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error: any) => {
      toast.error(ensurePeriod(error.response?.data?.message || "Failed to update task."));
    }
  });

  // Delete Task
  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/tasks/${id}`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Task deleted successfully."));
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setDeletingTaskId(null);
    },
    onError: (error: any) => {
      toast.error(ensurePeriod(error.response?.data?.message || "Failed to delete task."));
      setDeletingTaskId(null);
    },
  });

  // Add Project
  const addProjectMutation = useMutation({
    mutationFn: async (projectData: any) => {
      const res = await apiClient.post('/projects', projectData);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Project created successfully."));
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setProjectName('');
      setProjectDesc('');
      setProjectEmployees([]);
    },
    onError: (error: any) => {
      toast.error(ensurePeriod(error.response?.data?.message || "Failed to create project."));
    }
  });

  // Delete Project
  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/projects/${id}`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Project deleted successfully."));
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setDeletingProjectId(null);
    },
    onError: (error: any) => {
      toast.error(ensurePeriod(error.response?.data?.message || "Failed to delete project."));
      setDeletingProjectId(null);
    }
  });

  // Invite Employee
  const inviteEmployeeMutation = useMutation({
    mutationFn: async (emailVal: string) => {
      const res = await apiClient.post('/employees', { email: emailVal });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Employee invited successfully."));
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      setInviteModalOpen(false);
      setInviteEmail('');
      setInviteFormError(null);
    },
    onError: (error: any) => {
      setInviteFormError(error.response?.data?.message || "Failed to invite employee.");
    },
  });

  // Toggle/Update Employee Block Status
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await apiClient.put(`/employees/${id}/status`, { status });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Employee status updated."));
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update employee status.");
    },
  });

  // Delete Employee (Soft Delete)
  const deleteEmployeeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/employees/${id}`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Employee record removed."));
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      setDeletingEmployeeId(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to delete employee.");
      setDeletingEmployeeId(null);
    },
  });

  // Admin Force Reset Password
  const resetPasswordMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post(`/employees/${id}/reset-password`);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(ensurePeriod(data.message || "Password reset link sent to employee."));
      setSelectedEmployeeForReset(null);
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to trigger password recovery.");
      setSelectedEmployeeForReset(null);
    },
  });

  // --- react-hook-form setup for creating task ---
  const {
    register: registerTask,
    handleSubmit: handleTaskSubmit,
    reset: resetTaskForm,
    formState: { errors: taskErrors },
  } = useForm({
    resolver: zodResolver(createTaskSchema),
    mode: 'onChange',
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium' as 'low' | 'medium' | 'high',
      status: 'pending' as 'pending' | 'in_progress' | 'completed',
      dueDate: '',
      dueTime: '',
      userId: '',
      projectId: '',
    },
  });

  const onSubmitTask = (data: any) => {
    setTaskFormError(null);
    addTaskMutation.mutate(data);
  };

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteFormError(null);
    if (!inviteEmail) {
      setInviteFormError("Please enter an email address.");
      return;
    }
    inviteEmployeeMutation.mutate(inviteEmail);
  };

  const handleCreateProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) {
      toast.error("Please enter a project name.");
      return;
    }
    addProjectMutation.mutate({
      name: projectName,
      description: projectDesc,
      employees: projectEmployees
    });
  };

  const handleEditTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditFormError(null);
    if (!editTitle.trim()) {
      setEditFormError("Please note title is required.");
      return;
    }
    if (!editDesc.trim()) {
      setEditFormError("Please note description is required.");
      return;
    }
    if (!editUserId) {
      setEditFormError("Please note assigned employee is required.");
      return;
    }

    updateTaskMutation.mutate({
      id: editingTask._id,
      payload: {
        title: editTitle,
        description: editDesc,
        projectId: editProjectId || null,
        userId: editUserId,
        status: editStatus,
        priority: editPriority,
        dueDate: editDueDate,
        dueTime: editDueTime
      }
    }, {
      onSuccess: () => {
        setEditingTask(null);
      },
      onError: (error: any) => {
        setEditFormError(error.response?.data?.message || "Failed to update task.");
      }
    });
  };

  const handleProjectEmployeeToggle = (eId: string) => {
    setProjectEmployees(prev =>
      prev.includes(eId) ? prev.filter(id => id !== eId) : [...prev, eId]
    );
  };

  // --- Render Tabs / Views ---

  const formatTaskId = (objectId: string) => {
    if (!objectId) return 'TSK-0000';
    return `TSK-${objectId.slice(-4).toUpperCase()}`;
  };

  const renderDashboardTab = () => {
    if (user?.role === 'admin') {
      const adminPendingCount = tasks.filter((t: any) => t.status === 'pending').length;
      const adminInProgressCount = tasks.filter((t: any) => t.status === 'in_progress').length;
      const adminCompletedCount = tasks.filter((t: any) => t.status === 'completed').length;

      const adminPieData = [
        { label: t('tasks.pending'), value: adminPendingCount, color: '#f59e0b' },
        { label: t('tasks.in_progress'), value: adminInProgressCount, color: '#3b82f6' },
        { label: t('tasks.completed'), value: adminCompletedCount, color: '#10b981' }
      ];

      const adminLowCount = tasks.filter((t: any) => t.priority === 'low').length;
      const adminMediumCount = tasks.filter((t: any) => t.priority === 'medium').length;
      const adminHighCount = tasks.filter((t: any) => t.priority === 'high').length;

      const adminPriorityData = [
        { label: t('tasks.low'), value: adminLowCount },
        { label: t('tasks.medium'), value: adminMediumCount },
        { label: t('tasks.high'), value: adminHighCount }
      ];

      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d;
      });

      const adminProgressData = last7Days.map(date => {
        const dateStr = date.toDateString();
        const count = tasks.filter((t: any) => {
          if (t.status !== 'completed') return false;
          const tDate = new Date(t.updatedAt || t.createdAt);
          return tDate.toDateString() === dateStr;
        }).length;
        const label = date.toLocaleDateString('en-US', { weekday: 'short' });
        return { label, value: count };
      });

      const totalAdminTaskPages = Math.ceil(tasks.length / tasksPerPage);
      const paginatedAdminTasks = tasks.slice((tasksPage - 1) * tasksPerPage, tasksPage * tasksPerPage);

      return (
        <div className="space-y-6 text-left">
          {/* Stats Grid */}
          {stats && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div
                onClick={() => setSelectedMetric('total')}
                className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer"
              >
                <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.totalEmployees')}</span>
                <h3 className="text-xl font-black text-slate-800 mt-1">{calculatedStats.totalEmployees}</h3>
              </div>
              <div
                onClick={() => setSelectedMetric('active')}
                className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer"
              >
                <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.activeStaff')}</span>
                <h3 className="text-xl font-black text-emerald-600 mt-1">{calculatedStats.activeEmployees}</h3>
              </div>
              <div
                onClick={() => setSelectedMetric('pending')}
                className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer"
              >
                <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.pendingActions')}</span>
                <h3 className="text-xl font-black text-amber-600 mt-1">{calculatedStats.pendingVerification}</h3>
              </div>
              <div
                onClick={() => setSelectedMetric('blocked')}
                className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer"
              >
                <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.blockedStaff')}</span>
                <h3 className="text-xl font-black text-red-600 mt-1">{calculatedStats.blockedEmployees}</h3>
              </div>
              <div
                onClick={() => setSelectedMetric('avgComplete')}
                className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer"
              >
                <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.avgProfileComplete')}</span>
                <h3 className="text-xl font-black text-indigo-600 mt-1">{calculatedStats.avgProfileCompletion}%</h3>
              </div>
            </div>
          )}

          {/* Analytics Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <CustomPieChart
              title={t('dashboard.taskStatusDist')}
              data={adminPieData}
              totalLabel={t('auth.male') === 'पुरुष' ? 'कुल' : 'Total'}
              noDataLabel={t('dashboard.noTasksFound')}
            />
            <CustomBarChart
              title={t('dashboard.priorityDistribution')}
              data={adminPriorityData}
              noDataLabel={t('dashboard.noTasksFound')}
            />
            <CustomLineChart
              title={t('dashboard.taskCompletionTrend')}
              data={adminProgressData}
              noDataLabel={t('dashboard.noTasksFound')}
            />
          </div>

          {/* Task Registry Table */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="pb-4 mb-4 border-b border-slate-150 flex justify-between items-center">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Kanban className="w-4 h-4 text-blue-600" />
                {t('dashboard.taskRegistry')}
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                    <th className="px-6 py-4">{t('tasks.taskId')}</th>
                    <th className="px-6 py-4">{t('tasks.taskTitle')}</th>
                    <th className="px-6 py-4">{t('tasks.project')}</th>
                    <th className="px-6 py-4">{t('tasks.assignedTo')}</th>
                    <th className="px-6 py-4">{t('tasks.status')}</th>
                    <th className="px-6 py-4">{t('tasks.priority')}</th>
                    <th className="px-6 py-4 text-right">{t('tasks.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {paginatedAdminTasks.length > 0 ? (
                    paginatedAdminTasks.map((task: any) => {
                      const taskIdStr = formatTaskId(task._id);
                      const projName = task.projectId?.name || 'Unassigned';
                      const assignedName = task.userId ? `${task.userId.firstName || ''} ${task.userId.lastName || ''}`.trim() || task.userId.email : 'Unassigned';

                      return (
                        <tr key={task._id} className="hover:bg-slate-50/40">
                          <td className="px-6 py-4 font-mono font-bold text-blue-600">{taskIdStr}</td>
                          <td className="px-6 py-4 font-semibold text-slate-800">{task.title}</td>
                          <td className="px-6 py-4 text-slate-600">{projName}</td>
                          <td className="px-6 py-4 text-slate-655">{assignedName}</td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${task.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                task.status === 'in_progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                  'bg-amber-50 text-amber-700 border-amber-200'
                              }`}>
                              {t(`tasks.${task.status}`)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${task.priority === 'high' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                task.priority === 'medium' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                  'bg-slate-50 text-slate-700 border-slate-200'
                              }`}>
                              {t(`tasks.${task.priority}`)}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setViewingTask(task)}
                                className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-lg transition-all outline-none"
                                title={t('tasks.view')}
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openEditModal(task)}
                                className="text-blue-600 hover:bg-blue-50 p-1.5 rounded-lg transition-all outline-none"
                                title={t('tasks.edit')}
                              >
                                <Settings className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeletingTaskId(task._id)}
                                className="text-red-500 hover:bg-red-55 p-1.5 rounded-lg transition-all outline-none"
                                title={t('tasks.delete')}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-semibold">{t('dashboard.noTasksFound')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalAdminTaskPages > 1 && (
              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between mt-4 bg-slate-50 rounded-xl">
                <span className="text-xs text-slate-900 font-bold uppercase">Page {tasksPage} of {totalAdminTaskPages}</span>
                <div className="flex gap-2">
                  <button disabled={tasksPage === 1} onClick={() => setTasksPage(p => p - 1)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded disabled:opacity-40 text-xs font-semibold">Prev</button>
                  <button disabled={tasksPage === totalAdminTaskPages} onClick={() => setTasksPage(p => p + 1)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded disabled:opacity-40 text-xs font-semibold">Next</button>
                </div>
              </div>
            )}
          </div>

          {/* AI Audit Monitor */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pb-4 mb-4 border-b border-slate-150">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-blue-600" />
                AI Audit Monitor
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={auditWindowHours}
                  onChange={(e) => setAuditWindowHours(Number(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 text-xs outline-none focus:ring-2 focus:ring-blue-500/20"
                  aria-label="Audit monitor time window"
                >
                  <option value={24}>Last 24 hours</option>
                  <option value={48}>Last 48 hours</option>
                  <option value={72}>Last 72 hours</option>
                  <option value={96}>Last 96 hours</option>
                </select>
                <button
                  type="button"
                  onClick={() => void refetchAuditMonitor()}
                  disabled={isAuditMonitorLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:text-blue-600 hover:border-blue-300 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAuditMonitorLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            {isAuditMonitorLoading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-4 bg-slate-100 rounded w-32" />
                <div className="h-12 bg-slate-50 rounded" />
                <div className="h-8 bg-slate-50 rounded w-2/3" />
              </div>
            ) : isAuditMonitorError ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded-xl p-4">
                <AlertTriangle className="w-4 h-4" />
                Audit monitor analysis could not be loaded.
              </div>
            ) : auditMonitor ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                    auditMonitor.riskLevel === 'high'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : auditMonitor.riskLevel === 'medium'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {auditMonitor.riskLevel} risk
                  </span>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                    auditMonitor.aiAvailable
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}>
                    {auditMonitor.aiAvailable ? 'AI analysis' : 'Rule-based fallback'}
                  </span>
                  {auditMonitor.cached && (
                    <span className="text-[10px] font-semibold text-slate-400">Cached result</span>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-slate-700">{auditMonitor.summary}</p>

                {auditMonitor.recommendedActions.length > 0 && (
                  <div>
                    <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">
                      Recommended actions
                    </h3>
                    <ul className="space-y-1.5">
                      {auditMonitor.recommendedActions.map((action, index) => (
                        <li key={`${action}-${index}`} className="flex items-start gap-2 text-xs text-slate-600">
                          <CheckCircle className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {auditMonitor.flags.length > 0 && (
                  <div className="pt-2">
                    <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-500 mb-2">
                      Flagged events ({auditMonitor.flags.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {auditMonitor.flags.slice(0, 6).map((flag, index) => (
                        <div key={`${flag.ruleName}-${flag.actorId}-${index}`} className="border border-slate-150 bg-slate-50 rounded-xl p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase text-slate-800">{flag.ruleName.replaceAll('-', ' ')}</span>
                            <span className="text-[9px] font-bold uppercase text-slate-500">{flag.severity}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            {flag.actionType} · count {flag.count}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {new Date(flag.timestamp).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Audit Logs Grid */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex justify-between items-center pb-4 mb-4 border-b border-slate-150">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                {t('dashboard.securityAuditLogs')}
              </h2>
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 text-xs outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="all">{t('dashboard.allEvents')}</option>
                <option value="LOGIN">Logins</option>
                <option value="LOGOUT">Logouts</option>
                <option value="EMPLOYEE_CREATED">Staff Invitation</option>
                <option value="EMPLOYEE_BLOCKED">Staff Blocks</option>
                <option value="EMPLOYEE_UNBLOCKED">Staff Unblocks</option>
                <option value="EMPLOYEE_DELETED">Staff Deletions</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                    <th className="px-6 py-4">{t('dashboard.actor')}</th>
                    <th className="px-6 py-4">{t('dashboard.action')}</th>
                    <th className="px-6 py-4">{t('dashboard.targetAccount')}</th>
                    <th className="px-6 py-4">{t('dashboard.eventDetails')}</th>
                    <th className="px-6 py-4">{t('dashboard.timestamp')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {isLogsLoading ? (
                    [1, 2, 3].map(i => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={5} className="h-10 bg-slate-50/50"></td>
                      </tr>
                    ))
                  ) : logs.length > 0 ? (
                    logs.map((log: any) => (
                      <tr key={log._id} className="hover:bg-slate-50/40">
                        <td className="px-6 py-4 font-bold text-slate-800">{log.actorEmail}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex px-2 py-0.5 rounded font-mono text-[9px] uppercase font-bold border ${log.action.includes('ADMIN') || log.action.includes('PROFILE') ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-blue-50 text-blue-700 border-blue-150'}`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{log.targetEmail || '—'}</td>
                        <td className="px-6 py-4 text-slate-600 font-sans text-xs max-w-[280px]">
                          {(() => {
                            if (!log.metadata || Object.keys(log.metadata).length === 0) {
                              return <span className="text-slate-400 font-mono text-[10px]">—</span>;
                            }
                            if (log.metadata.fieldsUpdated && Array.isArray(log.metadata.fieldsUpdated)) {
                              if (log.metadata.fieldsUpdated.length === 0) {
                                return <span className="text-slate-400 font-mono text-[10px]">—</span>;
                              }
                              const rawList = log.metadata.fieldsUpdated.map((f: string) => {
                                if (f === 'profilePicture' || f === 'profilePicturePublicId') return 'Profile Picture';
                                return f.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
                              });
                              const fullText = `Updated: ${rawList.join(', ')}`;
                              const truncatedText = rawList.length > 3 
                                ? `Updated: ${rawList.slice(0, 3).join(', ')}...` 
                                : fullText;
                              return (
                                <span className="font-semibold text-slate-700 truncate block cursor-help" title={fullText}>
                                  {truncatedText}
                                </span>
                              );
                            }
                            if (log.metadata.oldStatus && log.metadata.newStatus) {
                              return (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 truncate max-w-full block">
                                  Status: <span className="capitalize">{log.metadata.oldStatus.replace('_', ' ')}</span>
                                  <span className="text-slate-400">➔</span>
                                  <span className="capitalize text-blue-600 font-bold">{log.metadata.newStatus.replace('_', ' ')}</span>
                                </span>
                              );
                            }
                            if (log.metadata.dpdpCompliantErasure) {
                              return <span className="font-bold text-emerald-600">DPDP Erasure & Anonymized</span>;
                            }
                            const readableSummary = Object.entries(log.metadata).map(([k, v]) => `${k}: ${v}`).join(' | ');
                            return <span className="text-slate-600 truncate max-w-[260px] block font-medium cursor-help" title={readableSummary}>{readableSummary}</span>;
                          })()}
                        </td>
                        <td className="px-6 py-4 text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-semibold">{t('dashboard.noAuditLogs')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between mt-4 bg-slate-50 rounded-xl">
                <span className="text-xs text-slate-900 font-bold uppercase">Page {currentPage} of {totalPages}</span>
                <div className="flex gap-2">
                  <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded disabled:opacity-40 text-xs font-semibold">Prev</button>
                  <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded disabled:opacity-40 text-xs font-semibold">Next</button>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    } else {
      // Employee Dashboard overview
      const activeTasks = tasks.filter((t: any) => t.status !== 'completed');
      const completedTasks = tasks.filter((t: any) => t.status === 'completed');

      const empPendingCount = tasks.filter((t: any) => t.status === 'pending').length;
      const empInProgressCount = tasks.filter((t: any) => t.status === 'in_progress').length;
      const empCompletedCount = tasks.filter((t: any) => t.status === 'completed').length;

      const empPieData = [
        { label: t('tasks.pending'), value: empPendingCount, color: '#f59e0b' },
        { label: t('tasks.in_progress'), value: empInProgressCount, color: '#3b82f6' },
        { label: t('tasks.completed'), value: empCompletedCount, color: '#10b981' }
      ];

      const empLowCount = tasks.filter((t: any) => t.priority === 'low').length;
      const empMediumCount = tasks.filter((t: any) => t.priority === 'medium').length;
      const empHighCount = tasks.filter((t: any) => t.priority === 'high').length;

      const empPriorityData = [
        { label: t('tasks.low'), value: empLowCount },
        { label: t('tasks.medium'), value: empMediumCount },
        { label: t('tasks.high'), value: empHighCount }
      ];

      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d;
      });

      const empProgressData = last7Days.map(date => {
        const dateStr = date.toDateString();
        const count = tasks.filter((t: any) => {
          if (t.status !== 'completed') return false;
          const tDate = new Date(t.updatedAt || t.createdAt);
          return tDate.toDateString() === dateStr;
        }).length;
        const label = date.toLocaleDateString('en-US', { weekday: 'short' });
        return { label, value: count };
      });

      const totalEmpTaskPages = Math.ceil(tasks.length / tasksPerPage);
      const paginatedEmpTasks = tasks.slice((tasksPage - 1) * tasksPerPage, tasksPage * tasksPerPage);

      return (
        <div className="space-y-6 text-left">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <span className="text-xs font-bold text-slate-900 uppercase block tracking-wider">{t('dashboard.myAssignedTasks')}</span>
              <h3 className="text-2xl font-black text-slate-800 mt-1">{tasks.length}</h3>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <span className="text-xs font-bold text-slate-900 uppercase block tracking-wider">{t('dashboard.pendingInProgress')}</span>
              <h3 className="text-2xl font-black text-blue-600 mt-1">{activeTasks.length}</h3>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <span className="text-xs font-bold text-slate-900 uppercase block tracking-wider">{t('dashboard.completedTasks')}</span>
              <h3 className="text-2xl font-black text-emerald-600 mt-1">{completedTasks.length}</h3>
            </div>
          </div>

          {/* Analytics Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <CustomPieChart
              title={t('dashboard.taskStatusDist')}
              data={empPieData}
              totalLabel={t('auth.male') === 'पुरुष' ? 'कुल' : 'Total'}
              noDataLabel={t('dashboard.noTasksFound')}
            />
            <CustomBarChart
              title={t('dashboard.priorityDistribution')}
              data={empPriorityData}
              noDataLabel={t('dashboard.noTasksFound')}
            />
            <CustomLineChart
              title={t('dashboard.taskCompletionTrend')}
              data={empProgressData}
              noDataLabel={t('dashboard.noTasksFound')}
            />
          </div>

          {/* Task Registry Table for Employee */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="pb-4 mb-4 border-b border-slate-150 flex justify-between items-center">
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Kanban className="w-4 h-4 text-blue-500" />
                {t('dashboard.taskRegistry')}
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                    <th className="px-6 py-4">{t('tasks.taskId')}</th>
                    <th className="px-6 py-4">{t('tasks.taskTitle')}</th>
                    <th className="px-6 py-4">{t('tasks.project')}</th>
                    <th className="px-6 py-4">{t('tasks.assignedTo')}</th>
                    <th className="px-6 py-4">{t('tasks.status')}</th>
                    <th className="px-6 py-4">{t('tasks.priority')}</th>
                    <th className="px-6 py-4 text-right">{t('tasks.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {paginatedEmpTasks.length > 0 ? (
                    paginatedEmpTasks.map((task: any) => {
                      const taskIdStr = formatTaskId(task._id);
                      const projName = task.projectId?.name || 'Unassigned';
                      const assignedName = task.userId ? `${task.userId.firstName || ''} ${task.userId.lastName || ''}`.trim() || task.userId.email : 'Unassigned';

                      return (
                        <tr key={task._id} className="hover:bg-slate-50/40">
                          <td className="px-6 py-4 font-mono font-bold text-blue-600">{taskIdStr}</td>
                          <td className="px-6 py-4 font-semibold text-slate-800">{task.title}</td>
                          <td className="px-6 py-4 text-slate-600">{projName}</td>
                          <td className="px-6 py-4 text-slate-655">{assignedName}</td>
                          <td className="px-6 py-4">
                            {/* Employee Inline Status update */}
                            <select
                              value={task.status}
                              onChange={(e) => {
                                updateTaskMutation.mutate({
                                  id: task._id,
                                  payload: { status: e.target.value }
                                });
                              }}
                              className="bg-slate-50 border border-slate-250 rounded-lg px-2.5 py-1 text-slate-800 text-[10px] font-bold outline-none cursor-pointer"
                            >
                              <option value="pending">{t('tasks.pending')}</option>
                              <option value="in_progress">{t('tasks.in_progress')}</option>
                              <option value="completed">{t('tasks.completed')}</option>
                            </select>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${task.priority === 'high' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                task.priority === 'medium' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                  'bg-slate-50 text-slate-700 border-slate-200'
                              }`}>
                              {t(`tasks.${task.priority}`)}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end">
                              <button
                                onClick={() => setViewingTask(task)}
                                className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-lg transition-all outline-none"
                                title={t('tasks.view')}
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-semibold">{t('dashboard.noTasksFound')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalEmpTaskPages > 1 && (
              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between mt-4 bg-slate-50 rounded-xl">
                <span className="text-xs text-slate-900 font-bold uppercase">Page {tasksPage} of {totalEmpTaskPages}</span>
                <div className="flex gap-2">
                  <button disabled={tasksPage === 1} onClick={() => setTasksPage(p => p - 1)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded disabled:opacity-40 text-xs font-semibold">Prev</button>
                  <button disabled={tasksPage === totalEmpTaskPages} onClick={() => setTasksPage(p => p + 1)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded disabled:opacity-40 text-xs font-semibold">Next</button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-blue-500" />
              {t('dashboard.myOrganizationProjects')}
            </h2>
            {projects.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map((proj: any) => (
                  <div key={proj._id} className="border border-slate-200 rounded-md p-4 bg-slate-50/50 hover:bg-slate-50 transition-colors">
                    <p className="font-bold text-xs text-slate-800">{proj.name}</p>
                    <p className="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">{proj.description || 'No description provided.'}</p>
                    <span className="inline-flex px-2 py-0.5 rounded text-[8px] uppercase font-bold bg-slate-100 text-slate-600 border border-slate-200 mt-3">{proj.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 text-center py-6 font-semibold">{t('dashboard.noProjectsAssigned')}</p>
            )}
          </div>
        </div>
      );
    }
  }; const renderAddEmployeeTab = () => {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm h-fit">
          <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            {t('modals.inviteEmployee')}
          </h2>
          <form onSubmit={handleInviteSubmit} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.staffEmail')}</label>
              <input
                type="email"
                placeholder={t('auth.emailPlaceholder')}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all"
              />
            </div>
            {inviteFormError && <span className="text-xs text-red-500 block leading-normal font-semibold">{t(inviteFormError)}</span>}
            <button
              type="submit"
              disabled={inviteEmployeeMutation.isPending}
              className="w-full bg-slate-900 hover:bg-slate-850 text-white font-bold py-2.5 rounded-xl text-xs shadow transition-all outline-none"
            >
              {inviteEmployeeMutation.isPending ? t('modals.sendingInvite') : t('modals.sendInvite')}
            </button>
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm lg:col-span-2">
          <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            {t('dashboard.staffDirectory')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                  <th className="px-4 py-3">{t('dashboard.employeeId')}</th>
                  <th className="px-4 py-3">{t('dashboard.name')}</th>
                  <th className="px-4 py-3">{t('modals.status')}</th>
                  <th className="px-4 py-3 text-right">{t('dashboard.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                {isEmployeesLoading ? (
                  <tr className="animate-pulse"><td colSpan={4} className="h-10 bg-slate-50"></td></tr>
                ) : employees.length > 0 ? (
                  employees.map((emp: any) => (
                    <tr key={emp._id} className="hover:bg-slate-50/40">
                      <td className="px-4 py-3 font-mono font-bold text-blue-600">{emp.employeeId || 'EUMP-EMP'}</td>
                      <td className="px-4 py-3">
                        <span className="font-bold text-slate-800 block">{emp.firstName ? `${emp.firstName} ${emp.lastName}` : 'Setup Pending'}</span>
                        <span className="text-[10px] text-slate-440 select-all">{emp.email}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[9px] uppercase border ${emp.employeeStatus === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                          {emp.employeeStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {emp.employeeStatus?.includes('blocked') ? (
                            <button
                              onClick={() => updateStatusMutation.mutate({ id: emp._id, status: 'active' })}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[9px] font-black uppercase tracking-wider outline-none transition-all shadow-sm flex items-center gap-1 shrink-0"
                              title="Unblock Employee"
                            >
                              <CheckCircle className="w-3 h-3" />
                              Activate
                            </button>
                          ) : (
                            <button
                              onClick={() => updateStatusMutation.mutate({ id: emp._id, status: 'temporary_blocked' })}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded text-[9px] font-black uppercase tracking-wider outline-none transition-all shadow-sm flex items-center gap-1 shrink-0"
                              title="Suspend Employee"
                            >
                              <ShieldAlert className="w-3 h-3" />
                              Suspend
                            </button>
                          )}
                          <button
                            onClick={() => setDeletingEmployeeId(emp._id)}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[9px] font-black uppercase tracking-wider outline-none transition-all shadow-sm flex items-center gap-1 shrink-0"
                            title="Delete Employee"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="text-center py-6 text-slate-400 font-semibold">{t('dashboard.noEmployees')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderEmployeeAnalyticsTab = () => {
    const isHindi = t('auth.male') === 'पुरुष';

    // Pie: Employee Status counts
    const activeEmpCount = employees.filter((e: any) => e.employeeStatus === 'active').length;
    const pendingEmpCount = employees.filter((e: any) =>
      ['pending_verification', 'pending_profile', 'invited'].includes(e.employeeStatus)
    ).length;
    const blockedEmpCount = employees.filter((e: any) =>
      ['temporary_blocked', 'permanent_blocked'].includes(e.employeeStatus)
    ).length;
    const empStatusPieData = [
      { label: isHindi ? 'सक्रिय' : 'Active', value: activeEmpCount, color: '#10b981' },
      { label: isHindi ? 'लंबित' : 'Pending', value: pendingEmpCount, color: '#f59e0b' },
      { label: isHindi ? 'अवरुद्ध' : 'Blocked', value: blockedEmpCount, color: '#ef4444' },
    ];

    // Bar: Avg Profile Completion by Gender
    const profileFields = ['firstName','lastName','phone','countryCode','gender','dateOfBirth','preferredContactTime','country','state','city','profilePicture'];
    const empCompletion = (emp: any) => Math.round(profileFields.filter(f => emp[f]).length / profileFields.length * 100);
    const avgOf = (arr: any[]) => arr.length > 0 ? Math.round(arr.reduce((s, e) => s + empCompletion(e), 0) / arr.length) : 0;
    const genderBarData = [
      { label: t('auth.male'), value: avgOf(employees.filter((e: any) => e.gender === 'male')) },
      { label: t('auth.female'), value: avgOf(employees.filter((e: any) => e.gender === 'female')) },
      { label: t('auth.other'), value: avgOf(employees.filter((e: any) => e.gender && e.gender !== 'male' && e.gender !== 'female')) },
    ];

    // Line: New joinees registered per day (last 7 days)
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const joineeTrendData = last7Days.map(date => ({
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      value: employees.filter((e: any) => e.createdAt && new Date(e.createdAt).toDateString() === date.toDateString()).length,
    }));

    return (
      <div className="space-y-6 text-left">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <LineChart className="w-4 h-4 text-blue-500" />
            {t('sidebar.employeeAnalytics')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div onClick={() => setSelectedMetric('total')} className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer">
            <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.totalEmployees')}</span>
            <h3 className="text-xl font-black text-slate-800 mt-1">{calculatedStats.totalEmployees}</h3>
          </div>
          <div onClick={() => setSelectedMetric('active')} className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer">
            <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.activeStaff')}</span>
            <h3 className="text-xl font-black text-emerald-600 mt-1">{calculatedStats.activeEmployees}</h3>
          </div>
          <div onClick={() => setSelectedMetric('pending')} className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer">
            <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.pendingActions')}</span>
            <h3 className="text-xl font-black text-amber-600 mt-1">{calculatedStats.pendingVerification}</h3>
          </div>
          <div onClick={() => setSelectedMetric('blocked')} className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer">
            <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.blockedStaff')}</span>
            <h3 className="text-xl font-black text-red-600 mt-1">{calculatedStats.blockedEmployees}</h3>
          </div>
          <div onClick={() => setSelectedMetric('avgComplete')} className="bg-white border border-slate-200 rounded-lg p-4 hover:border-blue-600 hover:shadow-sm transition-all duration-200 cursor-pointer">
            <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('dashboard.avgProfileComplete')}</span>
            <h3 className="text-xl font-black text-indigo-600 mt-1">{calculatedStats.avgProfileCompletion}%</h3>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <CustomPieChart
            title={t('dashboard.empStatusDist')}
            data={empStatusPieData}
            totalLabel={isHindi ? 'कुल' : 'Total'}
            noDataLabel={t('dashboard.noEmployees')}
          />
          <CustomBarChart
            title={t('dashboard.empProfileCompletionByGender')}
            data={genderBarData}
            noDataLabel={t('dashboard.noEmployees')}
          />
          <CustomLineChart
            title={t('dashboard.empJoineeTrend')}
            data={joineeTrendData}
            noDataLabel={t('dashboard.noEmployees')}
          />
        </div>
      </div>
    );
  };

  const renderAddProjectTab = () => {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
        {/* Project Form */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm h-fit">
          <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-blue-600" />
            {t('modals.createProject')}
          </h2>
          <form onSubmit={handleCreateProjectSubmit} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.projectName')}</label>
              <input
                type="text"
                placeholder={t('modals.projectNamePlaceholder')}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.description')}</label>
              <textarea
                rows={3}
                placeholder={t('modals.descriptionPlaceholder')}
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
                className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all resize-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.assignEmployees')}</label>
              <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                {employees.map((emp: any) => (
                  <label key={emp._id} className="flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projectEmployees.includes(emp._id)}
                      onChange={() => handleProjectEmployeeToggle(emp._id)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    {emp.firstName ? `${emp.firstName} ${emp.lastName}` : emp.email}
                  </label>
                ))}
              </div>
            </div>
            <button
              type="submit"
              disabled={addProjectMutation.isPending}
              className="w-full bg-slate-900 hover:bg-slate-855 text-white font-bold py-2.5 rounded-xl text-xs shadow transition-all outline-none"
            >
              {addProjectMutation.isPending ? t('modals.savingProject') : t('modals.saveProject')}
            </button>
          </form>
        </div>

        {/* Projects list */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm lg:col-span-2">
          <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-blue-600" />
            {t('dashboard.activeProjects')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                  <th className="px-4 py-3">{t('modals.projectName')}</th>
                  <th className="px-4 py-3">{t('modals.status')}</th>
                  <th className="px-4 py-3">{t('dashboard.assignedTeam')}</th>
                  <th className="px-4 py-3 text-right">{t('dashboard.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                {projects.length > 0 ? (
                  projects.map((proj: any) => (
                    <tr key={proj._id} className="hover:bg-slate-50/40">
                      <td className="px-4 py-3">
                        <span className="font-bold text-slate-800 block">{proj.name}</span>
                        <span className="text-[10px] text-slate-455 line-clamp-1 mt-0.5">{proj.description || 'No description provided.'}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[9px] uppercase border ${proj.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                          {proj.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-500">{proj.employees?.length || 0} assigned</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setDeletingProjectId(proj._id)}
                          className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition-colors outline-none"
                          title="Delete Project"
                        >
                          <Trash className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="text-center py-6 text-slate-400 font-semibold">{t('dashboard.noProjects')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderTaskManagementTab = () => {
    return (
      <div className="space-y-6 text-left">
        <div className="flex justify-between items-center bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-slate-800">{t('dashboard.taskLogRegistry')}</h2>
            <p className="text-[10px] text-slate-400 mt-1 font-semibold">{t('dashboard.taskLogDesc')}</p>
          </div>
          <button
            onClick={() => { setTaskModalOpen(true); setTaskFormError(null); }}
            className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow transition-all outline-none"
          >
            <Plus className="w-4.5 h-4.5" />
            {t('dashboard.addLoggedTask')}
          </button>
        </div>

        {/* Task listings */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                  <th className="px-6 py-4">{t('dashboard.taskName')}</th>
                  <th className="px-6 py-4">{t('dashboard.assignedTo')}</th>
                  <th className="px-6 py-4">{t('modals.projectPortfolio')}</th>
                  <th className="px-6 py-4">{t('modals.priority')}</th>
                  <th className="px-6 py-4">{t('modals.status')}</th>
                  <th className="px-6 py-4 text-right">{t('dashboard.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                {isTasksLoading ? (
                  <tr className="animate-pulse"><td colSpan={6} className="h-10 bg-slate-50"></td></tr>
                ) : tasks.length > 0 ? (
                  tasks.map((task: any) => (
                    <tr key={task._id} className="hover:bg-slate-50/40">
                      <td className="px-6 py-4">
                        <span className="font-bold text-slate-800 block">{task.title}</span>
                        <span className="text-[10px] text-slate-455 line-clamp-1 mt-0.5">{task.description}</span>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-650">
                        {task.userId ? `${task.userId.firstName} ${task.userId.lastName}` : 'Unassigned'}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-600">{task.projectId?.name || 'Global Event'}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded font-bold text-[9px] uppercase border ${task.priority === 'high' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[9px] uppercase border ${task.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setViewingTask(task)}
                            className="text-blue-500 hover:bg-blue-50 p-1.5 rounded-lg transition-colors outline-none"
                            title={t('tasks.view')}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(task)}
                            className="text-amber-500 hover:bg-amber-50 p-1.5 rounded-lg transition-colors outline-none"
                            title={t('tasks.edit')}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeletingTaskId(task._id)}
                            className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition-colors outline-none"
                            title={t('tasks.delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={6} className="text-center py-6 text-slate-400 font-semibold">{t('dashboard.noTasks')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderAnalyticsTab = () => {
    const pendingCount = tasks.filter((t: any) => t.status === 'pending').length;
    const inProgressCount = tasks.filter((t: any) => t.status === 'in_progress').length;
    const completedCount = tasks.filter((t: any) => t.status === 'completed').length;

    const pieData = [
      { label: t('tasks.pending'), value: pendingCount, color: '#f59e0b' },
      { label: t('tasks.in_progress'), value: inProgressCount, color: '#3b82f6' },
      { label: t('tasks.completed'), value: completedCount, color: '#10b981' }
    ];

    const lowCount = tasks.filter((t: any) => t.priority === 'low').length;
    const mediumCount = tasks.filter((t: any) => t.priority === 'medium').length;
    const highCount = tasks.filter((t: any) => t.priority === 'high').length;

    const priorityData = [
      { label: t('tasks.low'), value: lowCount },
      { label: t('tasks.medium'), value: mediumCount },
      { label: t('tasks.high'), value: highCount }
    ];

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });

    const progressData = last7Days.map(date => {
      const dateStr = date.toDateString();
      const count = tasks.filter((t: any) => {
        if (t.status !== 'completed') return false;
        const tDate = new Date(t.updatedAt || t.createdAt);
        return tDate.toDateString() === dateStr;
      }).length;
      const label = date.toLocaleDateString('en-US', { weekday: 'short' });
      return { label, value: count };
    });

    const activeProjects = user?.role === 'employee'
      ? projects.filter((p: any) => p.employees?.some((eId: any) => (typeof eId === 'string' ? eId === user?._id : eId?._id === user?._id)))
      : projects;

    return (
      <div className="space-y-6 text-left">
        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <CustomPieChart
            title={t('dashboard.taskStatusDist')}
            data={pieData}
            totalLabel={t('auth.male') === 'पुरुष' ? 'कुल' : 'Total'}
            noDataLabel={t('dashboard.noTasksFound')}
          />
          <CustomBarChart
            title={t('dashboard.priorityDistribution')}
            data={priorityData}
            noDataLabel={t('dashboard.noTasksFound')}
          />
          <CustomLineChart
            title={t('dashboard.taskCompletionTrend')}
            data={progressData}
            noDataLabel={t('dashboard.noTasksFound')}
          />
        </div>

        {/* Project performance summaries - Tabular Format */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
            <LineChart className="w-4 h-4 text-blue-500" />
            {t('dashboard.projectPerformance')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900 uppercase">
                  <th className="px-6 py-4">{t('dashboard.projectName')}</th>
                  <th className="px-6 py-4">{t('dashboard.totalTasks')}</th>
                  <th className="px-6 py-4">{t('dashboard.completedTasksCol')}</th>
                  <th className="px-6 py-4">{t('dashboard.completionProgress')}</th>
                  <th className="px-6 py-4 text-right">{t('modals.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {activeProjects.length > 0 ? (
                  activeProjects.map((proj: any) => {
                    const projectTasks = tasks.filter((t: any) => (t.projectId?._id || t.projectId) === proj._id);
                    const completedTasksCount = projectTasks.filter((t: any) => t.status === 'completed').length;
                    const completionPercent = projectTasks.length > 0 ? Math.round((completedTasksCount / projectTasks.length) * 100) : 0;

                    return (
                      <tr key={proj._id} className="hover:bg-slate-50/40">
                        <td className="px-6 py-4 font-bold text-slate-800">{proj.name}</td>
                        <td className="px-6 py-4 text-slate-655 font-semibold">{projectTasks.length}</td>
                        <td className="px-6 py-4 text-emerald-600 font-bold">{completedTasksCount}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-28 bg-slate-200 h-2 rounded-full overflow-hidden shrink-0">
                              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${completionPercent}%` }} />
                            </div>
                            <span className="font-bold text-slate-700 text-[10px]">{completionPercent}%</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${proj.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              proj.status === 'in_progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                            {proj.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-semibold">{t('dashboard.noProjects')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderMyTasksTab = () => {
    // For Employee: shows their assigned tasks and simple status updating dropdown selectors
    return (
      <div className="space-y-6 text-left">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-800">{t('dashboard.myWorkspaceTasks')}</h2>
          <p className="text-[10px] text-slate-400 mt-1 font-semibold">{t('dashboard.workspaceTasksDesc')}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900 uppercase border-b border-slate-200">
                  <th className="px-6 py-4">{t('dashboard.taskName')}</th>
                  <th className="px-6 py-4">{t('modals.projectPortfolio')}</th>
                  <th className="px-6 py-4">{t('modals.priority')}</th>
                  <th className="px-6 py-4">{t('modals.status')}</th>
                  <th className="px-6 py-4 text-right">{t('dashboard.updateStatus')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                {isTasksLoading ? (
                  <tr className="animate-pulse"><td colSpan={5} className="h-10 bg-slate-50"></td></tr>
                ) : tasks.length > 0 ? (
                  tasks.map((task: any) => (
                    <tr key={task._id} className="hover:bg-slate-50/40">
                      <td className="px-6 py-4">
                        <span className="font-bold text-slate-800 block">{task.title}</span>
                        <span className="text-[10px] text-slate-455 line-clamp-1 mt-0.5">{task.description}</span>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-600">{task.projectId?.name || 'Global Event'}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded font-bold text-[9px] uppercase border ${task.priority === 'high' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${task.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-yellow-50 text-yellow-750 border-yellow-200'
                          }`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <select
                          value={task.status}
                          onChange={(e) => updateTaskMutation.mutate({ id: task._id, payload: { status: e.target.value } })}
                          className="bg-slate-55 border border-slate-250 focus:border-blue-600 rounded-lg px-2.5 py-1 text-slate-800 text-[10px] outline-none font-bold"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={5} className="text-center py-6 text-slate-400 font-semibold">{t('dashboard.noTasksAssigned')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderSettingsTab = () => {
    return (
      <div className="max-w-xl mx-auto space-y-6 text-left">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-500" />
            {t('sidebar.settings')}
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {t('dashboard.settingsDesc')}
          </p>

          <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col gap-3">
            <button
              onClick={() => router.push(`${ROUTES.DASHBOARD}?openProfile=true`)}
              className="w-full text-center bg-slate-900 hover:bg-slate-850 text-white font-bold py-2.5 rounded-xl text-xs shadow outline-none"
            >
              {t('dashboard.openProfileSettings')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return renderDashboardTab();
      case 'add-employee':
        return renderAddEmployeeTab();
      case 'employee-analytics':
        return renderEmployeeAnalyticsTab();
      case 'add-project':
        return renderAddProjectTab();
      case 'task-management':
        return renderTaskManagementTab();
      case 'analytics':
        return renderAnalyticsTab();
      case 'my-tasks':
        return renderMyTasksTab();
      case 'settings':
        return renderSettingsTab();
      default:
        return renderDashboardTab();
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {renderContent()}

      {/* Add Task Modal */}
      <AnimatePresence>
        {taskModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTaskModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl overflow-hidden z-10 text-left max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800">{t('modals.logTask')}</h3>
                <button onClick={() => setTaskModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleTaskSubmit(onSubmitTask)} className="space-y-4 mt-6">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.taskTitle')}</label>
                  <input
                    type="text"
                    placeholder={t('modals.taskTitlePlaceholder')}
                    className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all"
                    {...registerTask('title')}
                  />
                  {taskErrors.title && <span className="text-xs text-red-500 font-semibold">{t(taskErrors.title.message || '')}</span>}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.taskDesc')}</label>
                  <textarea
                    rows={3}
                    placeholder={t('modals.taskDescPlaceholder')}
                    className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all resize-none"
                    {...registerTask('description')}
                  />
                  {taskErrors.description && <span className="text-xs text-red-500 font-semibold">{t(taskErrors.description.message || '')}</span>}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.priority')}</label>
                    <select
                      className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 font-semibold"
                      {...registerTask('priority')}
                    >
                      <option value="low">{t('auth.male') === 'पुरुष' ? 'कम' : 'Low'}</option>
                      <option value="medium">{t('auth.male') === 'पुरुष' ? 'मध्यम' : 'Medium'}</option>
                      <option value="high">{t('auth.male') === 'पुरुष' ? 'उच्च' : 'High'}</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.status')}</label>
                    <select
                      className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 font-semibold"
                      {...registerTask('status')}
                    >
                      <option value="pending">{t('auth.male') === 'पुरुष' ? 'लंबित' : 'Pending'}</option>
                      <option value="in_progress">{t('auth.male') === 'पुरुष' ? 'प्रगति पर' : 'In Progress'}</option>
                      <option value="completed">{t('auth.male') === 'पुरुष' ? 'पूरा हुआ' : 'Completed'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.dueDate')}</label>
                    <input
                      type="date"
                      min={todayString}
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-slate-55 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none"
                      {...registerTask('dueDate')}
                    />
                    {taskErrors.dueDate && <span className="text-xs text-red-500 font-semibold">{t(taskErrors.dueDate.message || '')}</span>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.dueTime')}</label>
                    <input
                      type="time"
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-slate-55 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-805 text-xs outline-none"
                      {...registerTask('dueTime')}
                    />
                    {taskErrors.dueTime && <span className="text-xs text-red-500 font-semibold">{t(taskErrors.dueTime.message || '')}</span>}
                  </div>
                </div>

                {/* Assignment Dropdown */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.assignEmployee')}</label>
                  <select
                    className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 font-semibold"
                    {...registerTask('userId')}
                  >
                    <option value="">{t('auth.male') === 'पुरुष' ? 'कर्मचारी चुनें' : 'Select Employee'}</option>
                    {employees.map((emp: any) => (
                      <option key={emp._id} value={emp._id}>{emp.firstName ? `${emp.firstName} ${emp.lastName}` : emp.email}</option>
                    ))}
                  </select>
                </div>

                {/* Project Dropdown */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('modals.projectPortfolio')}</label>
                  <select
                    className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 font-semibold"
                    {...registerTask('projectId')}
                  >
                    <option value="">{t('auth.male') === 'पुरुष' ? 'परियोजना चुनें' : 'Select Project'}</option>
                    {projects.map((proj: any) => (
                      <option key={proj._id} value={proj._id}>{proj.name}</option>
                    ))}
                  </select>
                </div>

                {/* File Attachments */}
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-3 h-3" />
                    {t('auth.male') === 'पुरुष' ? 'अटैचमेंट (वैकल्पिक)' : 'Attachments (Optional)'}
                  </label>

                  {/* Drop zone */}
                  <label
                    htmlFor="task-file-input"
                    className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl py-4 px-3 cursor-pointer transition-colors group bg-slate-50 hover:bg-blue-50/40"
                  >
                    <Paperclip className="w-5 h-5 text-slate-350 group-hover:text-blue-500 transition-colors" />
                    <p className="text-[10px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors text-center">
                      {t('auth.male') === 'पुरुष'
                        ? 'फ़ाइलें चुनने के लिए क्लिक करें'
                        : 'Click to select files'}
                    </p>
                    <p className="text-[9px] text-slate-350 font-semibold text-center">
                      PDF, TXT, JPEG, PNG, DOC, DOCX &nbsp;·&nbsp; Max 10 MB total
                    </p>
                    <input
                      id="task-file-input"
                      type="file"
                      multiple
                      accept=".pdf,.txt,.jpeg,.jpg,.png,.doc,.docx,image/jpeg,image/png,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      onChange={(e) => {
                        const selected = Array.from(e.target.files || []);
                        const combined = [...taskAttachments, ...selected];
                        const totalSize = combined.reduce((s, f) => s + f.size, 0);
                        if (totalSize > 10 * 1024 * 1024) {
                          setTaskFormError(t('auth.male') === 'पुरुष'
                            ? 'कुल फ़ाइल आकार 10 MB से अधिक नहीं हो सकता।'
                            : 'Total attachment size cannot exceed 10 MB.');
                          e.target.value = '';
                          return;
                        }
                        setTaskAttachments(combined);
                        setTaskFormError(null);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {/* File Chips */}
                  {taskAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {taskAttachments.map((file, idx) => {
                        const isImage = file.type.startsWith('image/');
                        const isPdf = file.type === 'application/pdf';
                        const isTxt = file.type === 'text/plain';
                        const canPreview = isImage || isPdf || isTxt;
                        return (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg px-2 py-1 text-[10px] font-semibold max-w-[200px] group"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <button
                              type="button"
                              title={canPreview ? 'Click to preview' : 'Preview not available for this file type'}
                              onClick={() => canPreview && setPreviewFile(file)}
                              className={`truncate text-left ${canPreview ? 'hover:underline cursor-pointer' : 'cursor-default'}`}
                            >
                              {file.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTaskAttachments(prev => prev.filter((_, i) => i !== idx))}
                              className="ml-0.5 text-blue-400 hover:text-red-500 transition-colors outline-none"
                              title="Remove file"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Total size indicator */}
                  {taskAttachments.length > 0 && (
                    <p className="text-[9px] font-semibold text-slate-400">
                      {taskAttachments.length} {taskAttachments.length === 1 ? 'file' : 'files'} &nbsp;·&nbsp;
                      {(taskAttachments.reduce((s, f) => s + f.size, 0) / (1024 * 1024)).toFixed(2)} MB / 10 MB
                    </p>
                  )}
                </div>

                {taskFormError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
                    {taskFormError}
                  </div>
                )}

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 mt-6">
                  <button
                    type="button"
                    onClick={() => { setTaskModalOpen(false); setTaskAttachments([]); setTaskFormError(null); }}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-850 hover:bg-slate-50 text-xs font-semibold transition-all outline-none"
                  >
                    {t('modals.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={addTaskMutation.isPending}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow outline-none"
                  >
                    {addTaskMutation.isPending ? t('modals.savingTask') : t('modals.saveTask')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* File Preview Modal */}
      <AnimatePresence>
        {previewFile && <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />}
      </AnimatePresence>

      {/* View Task Modal */}
      <AnimatePresence>
        {viewingTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewingTask(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl overflow-hidden z-10 text-left"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  {t('tasks.viewTask')}
                </h3>
                <button onClick={() => setViewingTask(null)} className="text-slate-400 hover:text-slate-600 p-1 outline-none">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 mt-6 text-xs">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.taskId')}</span>
                    <p className="font-mono font-bold text-blue-600 mt-1">{formatTaskId(viewingTask._id)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.project')}</span>
                    <p className="font-semibold text-slate-800 mt-1">{viewingTask.projectId?.name || 'Unassigned'}</p>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.taskTitle')}</span>
                  <p className="font-bold text-slate-800 mt-1 text-sm">{viewingTask.title}</p>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.taskDesc')}</span>
                  <p className="text-slate-600 mt-1 whitespace-pre-line leading-relaxed">{viewingTask.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.assignedTo')}</span>
                    <p className="font-semibold text-slate-800 mt-1">
                      {viewingTask.userId ? `${viewingTask.userId.firstName || ''} ${viewingTask.userId.lastName || ''}`.trim() || viewingTask.userId.email : 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.createdDate')}</span>
                    <p className="text-slate-600 mt-1">{new Date(viewingTask.createdAt).toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.dueDate')}</span>
                    <p className="text-slate-800 mt-1 font-semibold">
                      {viewingTask.dueDate ? viewingTask.dueDate.split('T')[0] : '—'} @ {viewingTask.dueTime || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider block">{t('tasks.priority')}</span>
                    <div>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border mt-1.5 ${viewingTask.priority === 'high' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                          viewingTask.priority === 'medium' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                            'bg-slate-50 text-slate-700 border-slate-200'
                        }`}>
                        {t(`tasks.${viewingTask.priority}`)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.status')}</span>
                    {user?.role === 'employee' ? (
                      <select
                        value={viewingTask.status}
                        onChange={(e) => {
                          const newStatus = e.target.value;
                          updateTaskMutation.mutate({
                            id: viewingTask._id,
                            payload: { status: newStatus }
                          }, {
                            onSuccess: () => {
                              setViewingTask({ ...viewingTask, status: newStatus });
                            }
                          });
                        }}
                        className="bg-slate-55 border border-slate-250 rounded-xl px-3 py-1.5 text-slate-805 text-xs font-bold outline-none cursor-pointer"
                      >
                        <option value="pending">{t('tasks.pending')}</option>
                        <option value="in_progress">{t('tasks.in_progress')}</option>
                        <option value="completed">{t('tasks.completed')}</option>
                      </select>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${viewingTask.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          viewingTask.status === 'in_progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                        {t(`tasks.${viewingTask.status}`)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewingTask(null)}
                    className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow outline-none"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Task Modal */}
      <AnimatePresence>
        {editingTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingTask(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl overflow-hidden z-10 text-left max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Settings className="w-4 h-4 text-blue-600" />
                  {t('tasks.editTask')}
                </h3>
                <button onClick={() => setEditingTask(null)} className="text-slate-400 hover:text-slate-600 p-1 outline-none">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditTaskSubmit} className="space-y-4 mt-6">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.taskTitle')}</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.taskDesc')}</label>
                  <textarea
                    rows={3}
                    required
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="bg-slate-50 focus:bg-white border border-slate-250 focus:border-blue-600 focus:ring-4 focus:ring-blue-500/10 rounded-xl px-4 py-2.5 text-slate-855 text-xs outline-none transition-all resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.priority')}</label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as any)}
                      className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-805 text-xs outline-none focus:border-blue-600 font-semibold"
                    >
                      <option value="low">{t('tasks.low')}</option>
                      <option value="medium">{t('tasks.medium')}</option>
                      <option value="high">{t('tasks.high')}</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.status')}</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as any)}
                      className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-805 text-xs outline-none focus:border-blue-600 font-semibold"
                    >
                      <option value="pending">{t('tasks.pending')}</option>
                      <option value="in_progress">{t('tasks.in_progress')}</option>
                      <option value="completed">{t('tasks.completed')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.dueDate')}</label>
                    <input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-slate-55 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.dueTime')}</label>
                    <input
                      type="time"
                      value={editDueTime}
                      onChange={(e) => setEditDueTime(e.target.value)}
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-slate-55 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-805 text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Assignment Dropdown */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.assignedTo')}</label>
                  <select
                    value={editUserId}
                    onChange={(e) => setEditUserId(e.target.value)}
                    className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 font-semibold"
                  >
                    <option value="">Select Employee</option>
                    {employees.map((emp: any) => (
                      <option key={emp._id} value={emp._id}>{emp.firstName ? `${emp.firstName} ${emp.lastName}` : emp.email}</option>
                    ))}
                  </select>
                </div>

                {/* Project Dropdown */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">{t('tasks.project')}</label>
                  <select
                    value={editProjectId}
                    onChange={(e) => setEditProjectId(e.target.value)}
                    className="bg-slate-50 border border-slate-250 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 font-semibold"
                  >
                    <option value="">Select Project</option>
                    {projects.map((proj: any) => (
                      <option key={proj._id} value={proj._id}>{proj.name}</option>
                    ))}
                  </select>
                </div>

                {/* File Attachments */}
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-3 h-3" />
                    {t('auth.male') === 'पुरुष' ? 'अटैचमेंट (वैकल्पिक)' : 'Attachments (Optional)'}
                  </label>

                  {/* Drop zone */}
                  <label
                    htmlFor="edit-task-file-input"
                    className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-xl py-4 px-3 cursor-pointer transition-colors group bg-slate-50 hover:bg-blue-50/40"
                  >
                    <Paperclip className="w-5 h-5 text-slate-350 group-hover:text-blue-500 transition-colors" />
                    <p className="text-[10px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors text-center">
                      {t('auth.male') === 'पुरुष'
                        ? 'फ़ाइलें चुनने के लिए क्लिक करें'
                        : 'Click to select files'}
                    </p>
                    <p className="text-[9px] text-slate-350 font-semibold text-center">
                      PDF, TXT, JPEG, PNG, DOC, DOCX &nbsp;·&nbsp; Max 10 MB total
                    </p>
                    <input
                      id="edit-task-file-input"
                      type="file"
                      multiple
                      accept=".pdf,.txt,.jpeg,.jpg,.png,.doc,.docx,image/jpeg,image/png,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      onChange={(e) => {
                        const selected = Array.from(e.target.files || []);
                        const combined = [...editAttachments, ...selected];
                        const totalSize = combined.reduce((s, f) => s + f.size, 0);
                        if (totalSize > 10 * 1024 * 1024) {
                          setEditFormError(t('auth.male') === 'पुरुष'
                            ? 'कुल फ़ाइल आकार 10 MB से अधिक नहीं हो सकता।'
                            : 'Total attachment size cannot exceed 10 MB.');
                          e.target.value = '';
                          return;
                        }
                        setEditAttachments(combined);
                        setEditFormError(null);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {/* File Chips */}
                  {editAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {editAttachments.map((file, idx) => {
                        const isImage = file.type.startsWith('image/');
                        const isPdf = file.type === 'application/pdf';
                        const isTxt = file.type === 'text/plain';
                        const canPreview = isImage || isPdf || isTxt;
                        return (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg px-2 py-1 text-[10px] font-semibold max-w-[200px] group"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <button
                              type="button"
                              title={canPreview ? 'Click to preview' : 'Preview not available for this file type'}
                              onClick={() => canPreview && setPreviewFile(file)}
                              className={`truncate text-left ${canPreview ? 'hover:underline cursor-pointer' : 'cursor-default'}`}
                            >
                              {file.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditAttachments(prev => prev.filter((_, i) => i !== idx))}
                              className="ml-0.5 text-blue-400 hover:text-red-500 transition-colors outline-none"
                              title="Remove file"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Total size indicator */}
                  {editAttachments.length > 0 && (
                    <p className="text-[9px] font-semibold text-slate-400">
                      {editAttachments.length} {editAttachments.length === 1 ? 'file' : 'files'} &nbsp;·&nbsp;
                      {(editAttachments.reduce((s, f) => s + f.size, 0) / (1024 * 1024)).toFixed(2)} MB / 10 MB
                    </p>
                  )}
                </div>

                {editFormError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
                    {editFormError}
                  </div>
                )}

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 mt-6">
                  <button
                    type="button"
                    onClick={() => setEditingTask(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-850 hover:bg-slate-50 text-xs font-semibold transition-all outline-none"
                  >
                    {t('profile.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={updateTaskMutation.isPending}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow outline-none"
                  >
                    {updateTaskMutation.isPending ? t('tasks.updating') : t('tasks.saveChanges')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Metric Details Modal */}
      <AnimatePresence>
        {selectedMetric && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMetric(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-4xl bg-white border border-slate-200 rounded-lg p-6 sm:p-8 shadow-xl overflow-hidden z-10 text-left"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  {selectedMetric === 'total' && 'Total Employees Registry'}
                  {selectedMetric === 'active' && 'Active Staff Directory'}
                  {selectedMetric === 'pending' && 'Pending Actions Queue'}
                  {selectedMetric === 'blocked' && 'Suspended / Blocked Staff'}
                  {selectedMetric === 'avgComplete' && 'Staff Profile Completeness Audit'}
                </h3>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      const headers = ['Employee ID', 'Name', 'Email', 'Status', 'Profile Completion %'];
                      const rows = filteredMetricEmployees.map((emp: any) => {
                        const fields = ['firstName', 'lastName', 'phone', 'countryCode', 'gender', 'dateOfBirth', 'preferredContactTime', 'country', 'state', 'city', 'profilePicture'];
                        let filled = 0;
                        fields.forEach(f => {
                          if ((emp as any)[f]) filled++;
                        });
                        const completion = Math.round((filled / fields.length) * 100);
                        const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Setup Pending';
                        return [
                          emp.employeeId || 'EUMP-EMP',
                          `"${fullName.replace(/"/g, '""')}"`,
                          emp.email,
                          emp.employeeStatus,
                          `${completion}%`
                        ];
                      });

                      const csvContent = [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
                      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.setAttribute('download', `${selectedMetric}_staff_registry_${new Date().toISOString().split('T')[0]}.csv`);
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-[10px] font-black uppercase tracking-wider transition-all outline-none"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download CSV
                  </button>
                  <button onClick={() => setSelectedMetric(null)} className="text-slate-400 hover:text-slate-600 p-1 outline-none">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="max-h-[60vh] overflow-y-auto mt-6">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-900 uppercase">
                      <th className="px-6 py-3">{t('dashboard.employeeId')}</th>
                      <th className="px-6 py-3">{t('dashboard.name')}</th>
                      <th className="px-6 py-3">{t('auth.emailAddress')}</th>
                      <th className="px-6 py-3">{t('modals.status')}</th>
                      <th className="px-6 py-3 text-right">{t('dashboard.completion')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredMetricEmployees.length > 0 ? (
                      filteredMetricEmployees.map((emp: any) => {
                        const fields = ['firstName', 'lastName', 'phone', 'countryCode', 'gender', 'dateOfBirth', 'preferredContactTime', 'country', 'state', 'city', 'profilePicture'];
                        let filled = 0;
                        fields.forEach(f => {
                          if (emp[f]) filled++;
                        });
                        const completion = Math.round((filled / fields.length) * 100);
                        const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Setup Pending';

                        return (
                          <tr key={emp._id} className="hover:bg-slate-50/40">
                            <td className="px-6 py-4 font-mono font-bold text-blue-600">{emp.employeeId || 'EUMP-EMP'}</td>
                            <td className="px-6 py-4 font-bold text-slate-800">{fullName}</td>
                            <td className="px-6 py-4 text-slate-600 select-all">{emp.email}</td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${emp.employeeStatus === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  emp.employeeStatus === 'temporary_blocked' || emp.employeeStatus === 'permanent_blocked' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                    'bg-amber-50 text-amber-700 border-amber-200'
                                }`}>
                                {emp.employeeStatus}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <div className="w-16 bg-slate-200 h-1.5 rounded-full overflow-hidden shrink-0">
                                  <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${completion}%` }} />
                                </div>
                                <span className="font-bold text-slate-700 text-[10px]">{completion}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-semibold">{t('dashboard.noEmployees')}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Project Confirmation */}
      <ConfirmModal
        isOpen={!!deletingProjectId}
        onClose={() => setDeletingProjectId(null)}
        onConfirm={() => { if (deletingProjectId) deleteProjectMutation.mutate(deletingProjectId); }}
        title={t('modals.deleteProjectTitle')}
        message={t('modals.deleteProjectMessage')}
        confirmText={t('modals.deleteProjectConfirm')}
        isDangerous
      />

      {/* Delete Task Confirmation */}
      <ConfirmModal
        isOpen={!!deletingTaskId}
        onClose={() => setDeletingTaskId(null)}
        onConfirm={() => { if (deletingTaskId) deleteTaskMutation.mutate(deletingTaskId); }}
        title={t('modals.deleteTaskTitle')}
        message={t('modals.deleteTaskMessage')}
        confirmText={t('modals.deleteTaskConfirm')}
        isDangerous
      />

      {/* Delete Employee Confirmation */}
      <ConfirmModal
        isOpen={!!deletingEmployeeId}
        onClose={() => setDeletingEmployeeId(null)}
        onConfirm={() => { if (deletingEmployeeId) deleteEmployeeMutation.mutate(deletingEmployeeId); }}
        title={t('modals.deleteEmployeeTitle')}
        message={t('modals.deleteEmployeeMessage')}
        confirmText={t('modals.deleteEmployeeConfirm')}
        isDangerous
      />

      {/* Force Reset Password Confirmation */}
      <ConfirmModal
        isOpen={!!selectedEmployeeForReset}
        onClose={() => setSelectedEmployeeForReset(null)}
        onConfirm={() => { if (selectedEmployeeForReset) resetPasswordMutation.mutate(selectedEmployeeForReset); }}
        title={t('modals.forceResetTitle')}
        message={t('modals.forceResetMessage')}
        confirmText={t('modals.forceResetConfirm')}
      />
    </div>
  );
}
