import nodemailer from 'nodemailer';
import { ENV } from './env';
import { logger } from '../utils/logger';

let transporter: nodemailer.Transporter;

if (ENV.SMTP_USER && ENV.SMTP_PASS) {
  // If SMTP host and port are supplied, configure custom SMTP server
  if (ENV.SMTP_HOST && ENV.SMTP_PORT) {
    transporter = nodemailer.createTransport({
      host: ENV.SMTP_HOST,
      port: ENV.SMTP_PORT,
      secure: ENV.SMTP_PORT === 465, // True for port 465, false for 587
      auth: {
        user: ENV.SMTP_USER,
        pass: ENV.SMTP_PASS,
      },
    });
    logger.info(`Nodemailer custom SMTP transporter initialized at ${ENV.SMTP_HOST}:${ENV.SMTP_PORT}.`);
  } else {
    // Default to Gmail service fallback configuration
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: ENV.SMTP_USER,
        pass: ENV.SMTP_PASS,
      },
    });
    logger.info("Nodemailer Gmail SMTP service transporter initialized.");
  }
} else {
  // Fallback mock transporter to log output in terminal
  transporter = {
    sendMail: async (options: any) => {
      logger.info(`[MOCK EMAIL SENT] To: ${options.to} | Subject: ${options.subject}`);
      console.log("------------------- MOCK EMAIL START -------------------");
      console.log(`From: noreply@eump.com`);
      console.log(`To: ${options.to}`);
      console.log(`Subject: ${options.subject}`);
      console.log(`Body:\n${options.text}`);
      console.log("-------------------- MOCK EMAIL END --------------------");
      return { messageId: 'mock-id-' + Date.now() };
    },
  } as unknown as nodemailer.Transporter;
  logger.warn("No SMTP credentials supplied in environment variables. Nodemailer will run in mock mode.");
}

export default transporter;
