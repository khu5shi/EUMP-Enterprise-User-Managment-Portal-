'use client';

import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, ArrowUpDown, Trash2, Paperclip,
  X, Clock, FileText, Calendar, Shield, Users, 
  Settings, Key, AlertTriangle, CheckCircle, ShieldAlert
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import apiClient from '@/lib/axios';
import { createTaskSchema } from '@/lib/zodSchemas';
import ImageUpload from '@/components/shared/ImageUpload';
import ConfirmModal from '@/components/shared/ConfirmModal';

interface AuditLog {
  _id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetId?: string;
  targetEmail?: string;
  ipAddress?: string;
  metadata?: any;
  timestamp: string;
}

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const { user, searchQuery } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'logs' | 'employees'>('logs');

  // Grid Controls States
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('all'); // maps to action filter for logs
  const itemsPerPage = 5;

  // Add Task Modal State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskAttachments, setTaskAttachments] = useState<File[]>([]);
  const [taskFormError, setTaskFormError] = useState<string | null>(null);

  // Invite Employee Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteFormError, setInviteFormError] = useState<string | null>(null);

  // Deletion/Block Targets States
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [deletingEmployeeId, setDeletingEmployeeId] = useState<string | null>(null);
  const [selectedEmployeeForReset, setSelectedEmployeeForReset] = useState<string | null>(null);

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
  const tasks = tasksResponse?.data || [];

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
    enabled: user?.role === 'admin' && activeTab === 'logs',
  });
  const logs = logsResponse?.data?.logs || [];
  const totalLogs = logsResponse?.data?.total || 0;
  const totalPages = Math.ceil(totalLogs / itemsPerPage);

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
    enabled: user?.role === 'admin' && activeTab === 'employees',
  });
  const employees = employeesResponse?.data?.employees || [];
  const totalEmployeesCount = employeesResponse?.data?.total || 0;
  const totalEmployeePages = Math.ceil(totalEmployeesCount / itemsPerPage);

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

  const renderAttachmentPreview = () => {
    if (taskAttachments.length === 0) return null;

    return (
      <div className="mt-3 space-y-2">
        {taskAttachments.map((file, index) => {
          const isImage = file.type.startsWith('image/');
          const sizeKB = Math.round(file.size / 1024);
          return (
            <div key={index} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={URL.createObjectURL(file)}
                    alt="Attachment Preview"
                    className="w-10 h-10 object-cover rounded-lg"
                  />
                ) : (
                  <div className="bg-slate-100 p-2.5 rounded-lg text-slate-500">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="text-left">
                  <p className="text-xs font-bold text-slate-800 truncate max-w-[180px]">{file.name}</p>
                  <p className="text-[10px] text-slate-400 font-semibold">{sizeKB} KB</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTaskAttachments(prev => prev.filter((_, idx) => idx !== index))}
                className="text-slate-400 hover:text-red-600 p-1 transition-colors outline-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="text-left">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {user?.role === 'admin' ? 'Portal Control Dashboard' : 'Employee Task Portal'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {user?.role === 'admin' 
              ? 'Audit security logs, registry stats, and manage employees directories.'
              : 'View and track your assigned task schedules.'
            }
          </p>
        </div>

        {user?.role === 'admin' && (
          <div className="flex gap-2">
            <button
              onClick={() => { setInviteModalOpen(true); setInviteFormError(null); }}
              className="flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-5 py-3 rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all outline-none"
            >
              <Plus className="w-4 h-4" />
              Invite Employee
            </button>
            <button
              onClick={() => { setTaskModalOpen(true); setTaskFormError(null); }}
              className="flex items-center justify-center gap-2 bg-white border border-slate-200 hover:bg-slate-55 text-slate-700 px-5 py-3 rounded-xl text-xs font-bold shadow-md transition-all outline-none"
            >
              <Plus className="w-4 h-4" />
              Add Logged Task
            </button>
          </div>
        )}
      </div>

      {/* Admin Stats Row */}
      {user?.role === 'admin' && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-left flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Total Employees</span>
              <Users className="w-4 h-4 text-blue-500" />
            </div>
            <h3 className="text-2xl font-extrabold text-slate-800 mt-4">{stats.totalEmployees}</h3>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-left flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Active Staff</span>
              <CheckCircle className="w-4 h-4 text-emerald-500" />
            </div>
            <h3 className="text-2xl font-extrabold text-emerald-600 mt-4">{stats.activeEmployees}</h3>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-left flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Pending Action</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <h3 className="text-2xl font-extrabold text-amber-600 mt-4">{stats.pendingVerification}</h3>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-left flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Blocked Staff</span>
              <AlertTriangle className="w-4 h-4 text-red-500" />
            </div>
            <h3 className="text-2xl font-extrabold text-red-600 mt-4">{stats.blockedEmployees}</h3>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-left flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Completion Rate</span>
              <Settings className="w-4 h-4 text-indigo-500" />
            </div>
            <h3 className="text-2xl font-extrabold text-indigo-600 mt-4">{stats.avgProfileCompletion}%</h3>
          </div>
        </div>
      )}

      {/* Admin Tab Control Block */}
      {user?.role === 'admin' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between bg-slate-50/50">
            <div className="flex gap-2">
              <button
                onClick={() => { setActiveTab('logs'); setCurrentPage(1); }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all outline-none ${
                  activeTab === 'logs'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Security Audit Logs
              </button>
              <button
                onClick={() => { setActiveTab('employees'); setCurrentPage(1); }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all outline-none ${
                  activeTab === 'employees'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Employee Registry Directory
              </button>
            </div>

            {/* Filter controls */}
            {activeTab === 'logs' && (
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-slate-700 text-xs outline-none focus:border-blue-600"
              >
                <option value="all">All Logs</option>
                <option value="LOGIN">Logins</option>
                <option value="LOGOUT">Logouts</option>
                <option value="EMPLOYEE_CREATED">Staff Creations</option>
                <option value="EMPLOYEE_BLOCKED">Staff Blocks</option>
                <option value="EMPLOYEE_UNBLOCKED">Staff Unblocks</option>
                <option value="EMPLOYEE_DELETED">Staff Deletes</option>
                <option value="PASSWORD_RESET_ADMIN">Forced Pass Resets</option>
              </select>
            )}
          </div>

          {/* Tab Content 1: Security Audit Logs Grid */}
          {activeTab === 'logs' && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 G uppercase tracking-wider border-b border-slate-200">
                      <th className="px-6 py-4">Actor</th>
                      <th className="px-6 py-4">Action Event</th>
                      <th className="px-6 py-4">Target Account</th>
                      <th className="px-6 py-4">Details/Metadata</th>
                      <th className="px-6 py-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                    {isLogsLoading ? (
                      [1, 2, 3].map((i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-24" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-28" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-24" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-40" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-20" /></td>
                        </tr>
                      ))
                    ) : logs.length > 0 ? (
                      logs.map((log: any) => (
                        <tr key={log._id} className="hover:bg-slate-50/40 transition-colors">
                          <td className="px-6 py-4">
                            <span className="font-bold text-slate-800 block">{log.actorEmail}</span>
                            <span className="text-[10px] font-mono text-slate-400">{log.actorId}</span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[9px] uppercase font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {log.targetEmail ? (
                              <>
                                <span className="font-semibold text-slate-700 block">{log.targetEmail}</span>
                                <span className="text-[10px] font-mono text-slate-400">{log.targetId}</span>
                              </>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-slate-500 font-mono text-[10px] max-w-xs truncate">
                            {log.metadata ? JSON.stringify(log.metadata) : '{}'}
                          </td>
                          <td className="px-6 py-4 font-semibold text-slate-500">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-semibold">
                          No matching security logs found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Logs Pagination */}
              {totalPages > 1 && (
                <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => p - 1)}
                      className="px-3 py-1.5 text-[10px] font-bold border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 rounded-lg transition-all"
                    >
                      Previous
                    </button>
                    <button
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => p + 1)}
                      className="px-3 py-1.5 text-[10px] font-bold border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 rounded-lg transition-all"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab Content 2: Employee Registry Directory */}
          {activeTab === 'employees' && (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <th className="px-6 py-4">Employee ID</th>
                      <th className="px-6 py-4">Name / Details</th>
                      <th className="px-6 py-4">Email Address</th>
                      <th className="px-6 py-4">Phone Number</th>
                      <th className="px-6 py-4">Account Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                    {isEmployeesLoading ? (
                      [1, 2].map((i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-12" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-24" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-32" /></td>
                          <td className="px-6 py-4"><div className="h-3 bg-slate-100 rounded-full w-24" /></td>
                          <td className="px-6 py-4"><div className="h-5 bg-slate-100 rounded-full w-16" /></td>
                          <td className="px-6 py-4 text-right"><div className="h-5 bg-slate-100 rounded-full w-20 ml-auto" /></td>
                        </tr>
                      ))
                    ) : employees.length > 0 ? (
                      employees.map((emp: any) => {
                        let statusColor = 'bg-slate-100 text-slate-600 border-slate-200';
                        if (emp.employeeStatus === 'active') {
                          statusColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                        } else if (emp.employeeStatus === 'pending_profile' || emp.employeeStatus === 'pending_verification') {
                          statusColor = 'bg-amber-50 text-amber-700 border-amber-200';
                        } else if (emp.employeeStatus?.includes('blocked')) {
                          statusColor = 'bg-red-50 text-red-700 border-red-200';
                        }

                        const nameStr = emp.firstName ? `${emp.firstName} ${emp.lastName}` : 'Profile Pending Setup';

                        return (
                          <tr key={emp._id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-6 py-4 font-mono font-bold text-blue-600">{emp.employeeId || 'EUMP-EMP-XXXX'}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                {emp.profilePicture ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={emp.profilePicture}
                                    alt="Profile"
                                    className="w-6 h-6 rounded-full object-cover border border-slate-200 shadow-sm"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center font-bold text-[9px] text-slate-500 border border-slate-200 shadow-sm">
                                    {(emp.firstName?.charAt(0) || 'E').toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <span className="font-bold text-slate-800 block">{nameStr}</span>
                                  <span className="text-[10px] text-slate-400 font-semibold">{emp.gender || 'Not Set'} · {emp.country || 'Not Set'}</span>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-slate-600 font-medium select-all">{emp.email}</td>
                            <td className="px-6 py-4 text-slate-500 font-semibold">
                              {emp.phone ? `${emp.countryCode || '+91'} ${emp.phone}` : '—'}
                            </td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[9px] uppercase border ${statusColor}`}>
                                {emp.employeeStatus?.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {/* Reset Password recovery link trigger */}
                                <button
                                  type="button"
                                  onClick={() => setSelectedEmployeeForReset(emp._id)}
                                  className="text-slate-400 hover:text-blue-600 hover:bg-slate-50 p-1.5 rounded-lg transition-colors outline-none"
                                  title="Send reset link"
                                >
                                  <Key className="w-4 h-4" />
                                </button>
                                
                                {/* Status Block Trigger Toggle */}
                                {emp.employeeStatus?.includes('blocked') ? (
                                  <button
                                    type="button"
                                    onClick={() => updateStatusMutation.mutate({ id: emp._id, status: 'active' })}
                                    className="text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 p-1.5 rounded-lg transition-colors outline-none"
                                    title="Unblock account"
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => updateStatusMutation.mutate({ id: emp._id, status: 'temporary_blocked' })}
                                    className="text-slate-400 hover:text-amber-600 hover:bg-amber-50 p-1.5 rounded-lg transition-colors outline-none"
                                    title="Block account"
                                  >
                                    <ShieldAlert className="w-4 h-4" />
                                  </button>
                                )}

                                {/* Delete employee */}
                                <button
                                  type="button"
                                  onClick={() => setDeletingEmployeeId(emp._id)}
                                  className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors outline-none"
                                  title="Delete Employee"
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
                        <td colSpan={6} className="px-6 py-12 text-center text-slate-400 font-semibold">
                          No employees directory records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Employee Directory Pagination */}
              {totalEmployeePages > 1 && (
                <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    Page {currentPage} of {totalEmployeePages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => p - 1)}
                      className="px-3 py-1.5 text-[10px] font-bold border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 rounded-lg transition-all"
                    >
                      Previous
                    </button>
                    <button
                      disabled={currentPage === totalEmployeePages}
                      onClick={() => setCurrentPage((p) => p + 1)}
                      className="px-3 py-1.5 text-[10px] font-bold border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 rounded-lg transition-all"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Task List Header */}
      <div className="flex items-center justify-between">
        <div className="text-left">
          <h2 className="text-lg font-bold text-slate-800">
            {user?.role === 'admin' ? 'Real-Time Registry Tasks' : 'My Assigned Tasks'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Tasks synchronized with the Cloudinary storage backend.</p>
        </div>

        {user?.role === 'employee' && (
          <button
            onClick={() => { setTaskModalOpen(true); setTaskFormError(null); }}
            className="flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-5 py-3 rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all outline-none"
          >
            <Plus className="w-4 h-4" />
            Add Logged Task
          </button>
        )}
      </div>

      {/* Task Lists Section */}
      <div>
        {isTasksLoading ? (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto animate-pulse">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                    <th className="px-6 py-4">Task ID</th>
                    <th className="px-6 py-4">Task Name</th>
                    <th className="px-6 py-4">Assigned To</th>
                    <th className="px-6 py-4">Priority</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Due Date</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[1, 2].map((i) => (
                    <tr key={i}>
                      <td className="px-6 py-5"><div className="h-3 bg-slate-100 rounded-full w-12" /></td>
                      <td className="px-6 py-5">
                        <div className="h-3 bg-slate-100 rounded-full w-24 mb-1.5" />
                        <div className="h-2 bg-slate-100 rounded-full w-40" />
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-100" />
                          <div className="h-3 bg-slate-100 rounded-full w-16" />
                        </div>
                      </td>
                      <td className="px-6 py-5"><div className="h-5 bg-slate-100 rounded-full w-14" /></td>
                      <td className="px-6 py-5"><div className="h-5 bg-slate-100 rounded-full w-16" /></td>
                      <td className="px-6 py-5"><div className="h-3 bg-slate-100 rounded-full w-20" /></td>
                      <td className="px-6 py-5 text-right"><div className="h-6 bg-slate-100 rounded-full w-12 ml-auto" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tasks.length > 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="px-6 py-4">Task ID</th>
                    <th className="px-6 py-4">Task Name</th>
                    <th className="px-6 py-4">Assigned To</th>
                    <th className="px-6 py-4">Priority</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Due Date</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                  {tasks.map((task: any) => {
                    const taskId = `TSK-${task._id.slice(-6).toUpperCase()}`;

                    let priorityLabel = 'Medium';
                    let priorityClass = 'bg-blue-50 text-blue-700 border-blue-200';
                    if (task.priority === 'high') {
                      priorityLabel = 'Critical';
                      priorityClass = 'bg-red-50 text-red-700 border-red-200';
                    } else if (task.priority === 'medium') {
                      priorityLabel = 'High';
                      priorityClass = 'bg-orange-50 text-orange-700 border-orange-200';
                    } else if (task.priority === 'low') {
                      priorityLabel = 'Medium';
                      priorityClass = 'bg-indigo-50 text-indigo-700 border-indigo-200';
                    }

                    let statusLabel = 'Pending';
                    let statusBullet = 'bg-yellow-500';
                    let statusClass = 'bg-yellow-50 text-yellow-700 border-yellow-200';
                    if (task.status === 'completed') {
                      statusLabel = 'Completed';
                      statusBullet = 'bg-emerald-500';
                      statusClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    } else if (task.status === 'in_progress') {
                      statusLabel = 'In Progress';
                      statusBullet = 'bg-blue-500';
                      statusClass = 'bg-blue-50 text-blue-700 border-blue-200';
                    }

                    const taskUser = task.userId || user;
                    const initials = (((taskUser?.firstName?.charAt(0) || '') + (taskUser?.lastName?.charAt(0) || ''))).toUpperCase() || 'U';

                    return (
                      <tr key={task._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-4 font-mono font-bold text-blue-600 whitespace-nowrap">
                          {taskId}
                        </td>
                        <td className="px-6 py-4 max-w-xs">
                          <div>
                            <p className="font-bold text-slate-800 line-clamp-1">{task.title}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">{task.description}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            {taskUser?.profilePicture ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={taskUser.profilePicture}
                                alt="Profile"
                                className="w-6 h-6 rounded-full object-cover border border-slate-200 shadow-sm"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 font-bold text-[9px] flex items-center justify-center border border-slate-200 shadow-sm">
                                {initials}
                              </div>
                            )}
                            <span className="font-semibold text-slate-700">{taskUser?.firstName} {taskUser?.lastName}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${priorityClass}`}>
                            {priorityLabel}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-[9px] uppercase border ${statusClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${statusBullet}`} />
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span className="font-semibold">{new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {task.attachments && task.attachments.length > 0 ? (
                              <div className="flex items-center gap-1">
                                {task.attachments.map((att: any, idx: number) => (
                                  <a
                                    key={idx}
                                    href={att.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-slate-400 hover:text-blue-600 hover:bg-slate-50 p-1.5 rounded-lg transition-colors"
                                    title={`View ${att.name || 'attachment'}`}
                                  >
                                    <Paperclip className="w-4 h-4" />
                                  </a>
                                ))}
                              </div>
                            ) : task.attachmentUrl ? (
                              <a
                                href={task.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-slate-400 hover:text-blue-600 hover:bg-slate-50 p-1.5 rounded-lg transition-colors"
                                title="View attachment"
                              >
                                <Paperclip className="w-4 h-4" />
                              </a>
                            ) : null}
                            <button
                              onClick={() => setDeletingTaskId(task._id)}
                              className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors outline-none"
                              title="Delete task"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 border-dashed rounded-2xl py-12 px-6 text-center max-w-xl mx-auto flex flex-col items-center shadow-sm">
            <div className="p-4 bg-slate-50 rounded-2xl text-slate-400 border border-slate-100">
              <Clock className="w-10 h-10" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mt-4">No logged tasks yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Operational tasks logged inside the system will be displayed here. Click &quot;Add Logged Task&quot; to begin.
            </p>
          </div>
        )}
      </div>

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
              className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl overflow-hidden z-10"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800">Log Operational Task</h3>
                <button
                  onClick={() => setTaskModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleTaskSubmit(onSubmitTask)} className="space-y-4 mt-6">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Title</label>
                  <input
                    type="text"
                    placeholder="Enter task title"
                    className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4"
                    {...registerTask('title')}
                  />
                  {taskErrors.title && <span className="text-xs text-red-500">{taskErrors.title.message}</span>}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Description</label>
                  <textarea
                    rows={3}
                    placeholder="Describe task details..."
                    className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4 resize-none"
                    {...registerTask('description')}
                  />
                  {taskErrors.description && <span className="text-xs text-red-500">{taskErrors.description.message}</span>}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Priority</label>
                    <select
                      className="bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/20"
                      {...registerTask('priority')}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Status</label>
                    <select
                      className="bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-500/20"
                      {...registerTask('status')}
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Due Date</label>
                    <input
                      type="date"
                      min={todayString}
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4 cursor-pointer"
                      {...registerTask('dueDate')}
                    />
                    {taskErrors.dueDate && <span className="text-xs text-red-500">{taskErrors.dueDate.message}</span>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Due Time</label>
                    <input
                      type="time"
                      onClick={(e) => (e.currentTarget as any).showPicker()}
                      className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-3 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4 cursor-pointer"
                      {...registerTask('dueTime')}
                    />
                    {taskErrors.dueTime && <span className="text-xs text-red-500">{taskErrors.dueTime.message}</span>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Attachment Files</label>
                  <ImageUpload
                    multiple={true}
                    onChangeMultiple={(files) => setTaskAttachments(files)}
                    valuesMultiple={taskAttachments}
                    maxSizeMB={10}
                    acceptAnyFile={true}
                  />
                  {renderAttachmentPreview()}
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
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-800 hover:bg-slate-50 text-xs font-semibold transition-all outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addTaskMutation.isPending}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md outline-none"
                  >
                    {addTaskMutation.isPending ? 'Saving Registry...' : 'Save Task'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Invite Employee Modal */}
      <AnimatePresence>
        {inviteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInviteModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl overflow-hidden z-10"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800">Invite Employee</h3>
                <button
                  onClick={() => setInviteModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleInviteSubmit} className="space-y-4 mt-6">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Staff Email Address</label>
                  <input
                    type="email"
                    placeholder="employee@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="bg-white border border-slate-300 focus:ring-blue-500/20 rounded-xl px-4 py-2.5 text-slate-800 text-xs outline-none transition-all focus:border-blue-600 focus:ring-4"
                  />
                </div>

                {inviteFormError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold leading-normal">
                    {inviteFormError}
                  </div>
                )}

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 mt-6">
                  <button
                    type="button"
                    onClick={() => { setInviteModalOpen(false); setInviteFormError(null); }}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:text-slate-800 hover:bg-slate-50 text-xs font-semibold transition-all outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={inviteEmployeeMutation.isPending}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-550 text-white text-xs font-bold transition-all shadow-md outline-none"
                  >
                    {inviteEmployeeMutation.isPending ? 'Sending Invitation...' : 'Send Invite'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Task Confirmation */}
      <ConfirmModal
        isOpen={!!deletingTaskId}
        onClose={() => setDeletingTaskId(null)}
        onConfirm={() => {
          if (deletingTaskId) {
            deleteTaskMutation.mutate(deletingTaskId);
          }
        }}
        title="Delete Task"
        message="Are you sure you want to delete this task? This action cannot be undone."
        confirmText="Delete"
        isDangerous
      />

      {/* Delete Employee Confirmation */}
      <ConfirmModal
        isOpen={!!deletingEmployeeId}
        onClose={() => setDeletingEmployeeId(null)}
        onConfirm={() => {
          if (deletingEmployeeId) {
            deleteEmployeeMutation.mutate(deletingEmployeeId);
          }
        }}
        title="Delete Employee"
        message="Are you sure you want to delete this employee? This will soft-delete their database entry."
        confirmText="Delete Employee"
        isDangerous
      />

      {/* Force Reset Password Confirmation */}
      <ConfirmModal
        isOpen={!!selectedEmployeeForReset}
        onClose={() => setSelectedEmployeeForReset(null)}
        onConfirm={() => {
          if (selectedEmployeeForReset) {
            resetPasswordMutation.mutate(selectedEmployeeForReset);
          }
        }}
        title="Force Password Reset"
        message="Are you sure you want to trigger a password reset recovery link for this employee? A secure link will be mailed directly to their email address."
        confirmText="Trigger Reset"
      />
    </div>
  );
}
