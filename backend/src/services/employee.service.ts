import crypto from 'crypto';
import { User, IUser } from '../models/user.model';
import { Counter } from '../models/counter.model';
import { Task } from '../models/task.model';
import { AuditLog } from '../models/auditLog.model';
import { ApiError } from '../utils/apiError';
import { STATUS_CODES } from '../constants/statusCodes';
import { sendEmployeeInvitationEmail, sendAccountBlockedEmail, sendAccountUnblockedEmail, sendPasswordResetLinkEmail } from './mail.service';
import { logAction } from './audit.service';
import { generateResetToken } from '../utils/generateTokens';
import { ENV } from '../config/env';
import { emitToUser, disconnectUserSockets } from '../config/socket';

export const getNextEmployeeId = async (): Promise<string> => {
  const counter = await Counter.findOneAndUpdate(
    { name: 'employeeId' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  
  const sequenceStr = String(counter.seq).padStart(4, '0');
  return `EUMP-EMP-${sequenceStr}`;
};

export const generateTempPassword = (): string => {
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const special = '!@#$%^&*()_+';
  
  const getRandomChar = (str: string) => str[crypto.randomInt(0, str.length)];
  
  let password = '';
  password += getRandomChar(lowercase);
  password += getRandomChar(uppercase);
  password += getRandomChar(numbers);
  password += getRandomChar(special);
  
  const all = lowercase + uppercase + numbers + special;
  for (let i = 0; i < 8; i++) {
    password += getRandomChar(all);
  }
  
  return password.split('').sort(() => 0.5 - Math.random()).join('');
};

export const createEmployeeService = async (
  email: string,
  actorId: string,
  actorEmail: string
): Promise<IUser> => {
  const emailLower = email.toLowerCase();
  
  const existingUser = await User.findOne({ email: emailLower });
  if (existingUser) {
    if (existingUser.isDeleted) {
      // Re-use soft-deleted account by resetting its fields
      existingUser.isDeleted = false;
      existingUser.employeeStatus = 'invited';
      existingUser.tempPasswordChanged = false;
      existingUser.role = 'employee';
      const tempPass = generateTempPassword();
      existingUser.password = tempPass;
      existingUser.emailOtpResends = 0;
      existingUser.phoneOtpResends = 0;
      await existingUser.save();
      
      await sendEmployeeInvitationEmail(existingUser.email, tempPass);
      await logAction(actorId, actorEmail, 'EMPLOYEE_CREATED', existingUser._id.toString(), existingUser.email, { employeeId: existingUser.employeeId });
      return existingUser;
    }
    throw new ApiError(STATUS_CODES.CONFLICT, "A user with this email address is already registered.");
  }
  
  const tempPass = generateTempPassword();
  const nextEmployeeId = await getNextEmployeeId();
  
  const user = await User.create({
    email: emailLower,
    password: tempPass,
    role: 'employee',
    employeeStatus: 'invited',
    employeeId: nextEmployeeId,
    tempPasswordChanged: false,
    emailOtpResends: 0,
    phoneOtpResends: 0,
    isVerified: false,
    isPhoneVerified: false,
  });
  
  await sendEmployeeInvitationEmail(user.email, tempPass);
  
  // Log the EMPLOYEE_CREATED audit event
  await logAction(actorId, actorEmail, 'EMPLOYEE_CREATED', user._id.toString(), user.email, { employeeId: nextEmployeeId });
  
  return user;
};

export const listEmployeesService = async (
  search: string = '',
  status: string = 'all',
  page: number = 1,
  limit: number = 10
): Promise<{ employees: IUser[]; total: number }> => {
  const query: any = { role: 'employee', isDeleted: false };
  
  if (search) {
    query.$or = [
      { firstName: { $regex: search, $options: 'i' } },
      { lastName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { employeeId: { $regex: search, $options: 'i' } },
    ];
  }
  
  if (status !== 'all') {
    query.employeeStatus = status;
  }
  
  const skip = (page - 1) * limit;
  const employees = await User.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
    
  const total = await User.countDocuments(query);
  
  return { employees, total };
};

export const getEmployeeByIdService = async (id: string): Promise<IUser> => {
  const employee = await User.findOne({ _id: id, role: 'employee', isDeleted: false });
  if (!employee) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Employee not found.");
  }
  return employee;
};

export const updateEmployeeStatusService = async (
  id: string,
  status: 'active' | 'temporary_blocked' | 'permanent_blocked' | 'pending_profile' | 'pending_verification',
  actorId: string,
  actorEmail: string
): Promise<IUser> => {
  const employee = await User.findOne({ _id: id, role: 'employee', isDeleted: false });
  if (!employee) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Employee not found.");
  }
  
  const oldStatus = employee.employeeStatus;
  if (oldStatus === status) {
    return employee;
  }
  
  employee.employeeStatus = status;
  
  // Wipes refresh token in DB if blocked
  if (status === 'temporary_blocked' || status === 'permanent_blocked') {
    employee.refreshToken = null;
    await employee.save();
    
    // Log the EMPLOYEE_BLOCKED audit event
    await logAction(
      actorId,
      actorEmail,
      'EMPLOYEE_BLOCKED',
      employee._id.toString(),
      employee.email,
      { oldStatus, newStatus: status, blockType: status === 'permanent_blocked' ? 'permanent' : 'temporary' }
    );
    
    // Send email alert
    await sendAccountBlockedEmail(
      employee.email,
      status === 'permanent_blocked'
    );

    // Emit live logout and drop socket
    emitToUser(employee._id.toString(), 'force-logout', {
      reason: status,
      adminEmail: actorEmail,
    });
    await disconnectUserSockets(employee._id.toString());
  } else {
    await employee.save();
    
    // Log the EMPLOYEE_UNBLOCKED audit event
    if (oldStatus === 'temporary_blocked' || oldStatus === 'permanent_blocked') {
      await logAction(
        actorId,
        actorEmail,
        'EMPLOYEE_UNBLOCKED',
        employee._id.toString(),
        employee.email,
        { oldStatus, newStatus: status }
      );
      
      // Send email alert
      await sendAccountUnblockedEmail(employee.email);

      // Emit live unblocked notification
      emitToUser(employee._id.toString(), 'unblocked', {});
    }
  }
  
  return employee;
};

export const deleteEmployeeService = async (
  id: string,
  actorId: string,
  actorEmail: string
): Promise<void> => {
  const employee = await User.findOne({ _id: id, role: 'employee', isDeleted: false });
  if (!employee) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Employee not found.");
  }
  
  employee.isDeleted = true;
  employee.refreshToken = null;
  await employee.save();
  
  // Log the EMPLOYEE_DELETED audit event
  await logAction(
    actorId,
    actorEmail,
    'EMPLOYEE_DELETED',
    employee._id.toString(),
    employee.email,
    { employeeId: employee.employeeId }
  );

  // Emit live logout and drop socket
  emitToUser(employee._id.toString(), 'force-logout', {
    reason: 'deleted',
    adminEmail: actorEmail,
  });
  await disconnectUserSockets(employee._id.toString());
};

export const triggerEmployeePasswordResetService = async (
  id: string,
  actorId: string,
  actorEmail: string
): Promise<void> => {
  const employee = await User.findOne({ _id: id, role: 'employee', isDeleted: false });
  if (!employee) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, "Employee not found.");
  }
  
  // Generate reset link
  const resetToken = generateResetToken(employee._id.toString());
  const resetLink = `${ENV.FRONTEND_URL}/forgot-password?step=reset&token=${resetToken}`;
  
  await sendPasswordResetLinkEmail(employee.email, resetLink);
  
  // Log PASSWORD_RESET_ADMIN audit event
  await logAction(
    actorId,
    actorEmail,
    'PASSWORD_RESET_ADMIN',
    employee._id.toString(),
    employee.email,
    {}
  );
};

export const getDashboardStatsService = async (): Promise<any> => {
  const totalEmployees = await User.countDocuments({ role: 'employee', isDeleted: false });
  const activeEmployees = await User.countDocuments({ role: 'employee', employeeStatus: 'active', isDeleted: false });
  const pendingVerification = await User.countDocuments({ role: 'employee', employeeStatus: 'pending_verification', isDeleted: false });
  
  const tempBlocked = await User.countDocuments({ role: 'employee', employeeStatus: 'temporary_blocked', isDeleted: false });
  const permBlocked = await User.countDocuments({ role: 'employee', employeeStatus: 'permanent_blocked', isDeleted: false });
  const blockedEmployees = tempBlocked + permBlocked;

  // Calculate average profile completion rate
  const employees = await User.find({ role: 'employee', isDeleted: false });
  let totalCompletion = 0;
  const fields = ['firstName', 'lastName', 'phone', 'countryCode', 'gender', 'dateOfBirth', 'preferredContactTime', 'country', 'state', 'city', 'profilePicture'];
  
  if (employees.length > 0) {
    employees.forEach(emp => {
      let filled = 0;
      fields.forEach(f => {
        if ((emp as any)[f]) filled++;
      });
      totalCompletion += (filled / fields.length) * 100;
    });
  }
  const avgProfileCompletion = employees.length > 0 ? Math.round(totalCompletion / employees.length) : 0;

  // Task stats
  const totalTasks = await Task.countDocuments();
  const pendingTasks = await Task.countDocuments({ status: 'pending' });
  const inProgressTasks = await Task.countDocuments({ status: 'in_progress' });
  const completedTasks = await Task.countDocuments({ status: 'completed' });

  // Recent activity feed (recent 10 audit logs)
  const recentActivity = await AuditLog.find()
    .sort({ timestamp: -1 })
    .limit(10);

  return {
    totalEmployees,
    activeEmployees,
    pendingVerification,
    blockedEmployees,
    tempBlocked,
    permBlocked,
    avgProfileCompletion,
    tasks: {
      total: totalTasks,
      pending: pendingTasks,
      inProgress: inProgressTasks,
      completed: completedTasks,
    },
    recentActivity,
  };
};

export const getAuditLogsService = async (
  search: string = '',
  action: string = 'all',
  page: number = 1,
  limit: number = 10
): Promise<{ logs: any[]; total: number }> => {
  const query: any = {};

  if (search) {
    query.$or = [
      { actorEmail: { $regex: search, $options: 'i' } },
      { targetEmail: { $regex: search, $options: 'i' } },
      { action: { $regex: search, $options: 'i' } },
    ];
  }

  if (action !== 'all') {
    query.action = action;
  }

  const skip = (page - 1) * limit;
  const logs = await AuditLog.find(query)
    .sort({ timestamp: -1 })
    .skip(skip)
    .limit(limit);

  const total = await AuditLog.countDocuments(query);

  return { logs, total };
};
