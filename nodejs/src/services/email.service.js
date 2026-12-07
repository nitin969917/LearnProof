const { Resend } = require('resend');
let nodemailer;
try {
    nodemailer = require('nodemailer');
} catch (e) {
    nodemailer = null;
}

class EmailService {
    constructor() {
        this.resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
        this.fromEmail = process.env.RESEND_FROM_EMAIL || process.env.EMAIL_FROM || 'LearnProof AI <auth@learnproofai.com>';
        this.smtpTransporter = null;
        this.initSmtp();
    }

    initSmtp() {
        if (!nodemailer) return;
        const user = process.env.SMTP_USER || process.env.GMAIL_USER;
        const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
        if (user && pass) {
            const host = process.env.SMTP_HOST || (user.includes('@gmail.com') ? 'smtp.gmail.com' : 'smtp.gmail.com');
            const port = Number(process.env.SMTP_PORT) || 465;
            const secure = port === 465;
            try {
                this.smtpTransporter = nodemailer.createTransport({
                    host,
                    port,
                    secure,
                    auth: { user, pass }
                });
                console.log(`[EmailService] SMTP transporter configured for ${user} (${host}:${port})`);
            } catch (err) {
                console.error('[EmailService] Failed to initialize SMTP:', err.message);
            }
        }
    }

    /**
     * Send OTP Verification Email
     * Supports:
     * 1. Resend API (RESEND_API_KEY)
     * 2. Gmail / SMTP (SMTP_USER + SMTP_PASS or GMAIL_USER + GMAIL_APP_PASSWORD)
     * 3. Terminal dev logging fallback with devCode return
     * 
     * @param {string} toEmail 
     * @param {string} otpCode 
     */
    async sendOtpEmail(toEmail, otpCode) {
        // Always log OTP in terminal for immediate testing and verification
        console.log(`\n========================================`);
        console.log(`🔐 [LearnProof Auth OTP]`);
        console.log(`   Recipient : ${toEmail}`);
        console.log(`   Code      : ${otpCode}`);
        console.log(`   Timestamp : ${new Date().toISOString()}`);
        console.log(`========================================\n`);

        const html = `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <meta name="color-scheme" content="light dark">
                <meta name="supported-color-schemes" content="light dark">
                <title>Your LearnProof AI Verification Code</title>
                <style>
                    :root {
                        color-scheme: light dark;
                        supported-color-schemes: light dark;
                    }
                    @media (prefers-color-scheme: dark) {
                        .lp-email-bg { background-color: #0f172a !important; }
                        .lp-email-card { background-color: #1e293b !important; border-color: #334155 !important; }
                        .lp-email-inner { background-color: #111827 !important; border-color: #334155 !important; }
                        .lp-email-title { color: #f8fafc !important; }
                        .lp-email-text { color: #cbd5e1 !important; }
                        .lp-email-muted { color: #94a3b8 !important; }
                        .lp-email-otp { background-color: #271a12 !important; border-color: #f97316 !important; color: #fb923c !important; }
                        .lp-email-footer { border-top-color: #334155 !important; color: #94a3b8 !important; }
                    }
                    [data-ogsc] .lp-email-bg { background-color: #0f172a !important; }
                    [data-ogsc] .lp-email-card { background-color: #1e293b !important; border-color: #334155 !important; }
                    [data-ogsc] .lp-email-inner { background-color: #111827 !important; border-color: #334155 !important; }
                    [data-ogsc] .lp-email-title { color: #f8fafc !important; }
                    [data-ogsc] .lp-email-text { color: #cbd5e1 !important; }
                    [data-ogsc] .lp-email-muted { color: #94a3b8 !important; }
                    [data-ogsc] .lp-email-otp { background-color: #271a12 !important; border-color: #f97316 !important; color: #fb923c !important; }
                </style>
            </head>
            <body class="lp-email-bg" bgcolor="#f8fafc" style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                <table class="lp-email-bg" width="100%" bgcolor="#f8fafc" border="0" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 40px 15px;">
                    <tr>
                        <td align="center">
                            <table class="lp-email-card" width="100%" bgcolor="#ffffff" border="0" cellspacing="0" cellpadding="0" style="max-width: 460px; background-color: #ffffff; border-radius: 24px; border: 1px solid #fed7aa; box-shadow: 0 16px 36px rgba(249, 115, 22, 0.08); overflow: hidden;">
                                <tr>
                                    <td align="center" style="padding: 32px 24px 20px 24px;">
                                        <h1 style="color: #ea580c; font-size: 24px; font-weight: 800; margin: 0; letter-spacing: -0.5px;">LearnProof AI</h1>
                                        <p class="lp-email-muted" style="font-size: 13px; color: #64748b; margin: 4px 0 0 0;">AI-Powered Learning Platform</p>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 0 28px 28px 28px; text-align: center;">
                                        <div class="lp-email-inner" style="background-color: #fff7ed; border: 1px solid #fed7aa; border-radius: 20px; padding: 24px 16px;">
                                            <h2 class="lp-email-title" style="font-size: 17px; font-weight: 700; color: #0f172a; margin: 0 0 8px 0;">Sign-In Verification Code</h2>
                                            <p class="lp-email-text" style="font-size: 13px; color: #475569; margin: 0 0 20px 0; line-height: 1.5;">
                                                Enter this 6-digit code in the app to securely sign in to your LearnProof account.
                                            </p>
                                            
                                            <div class="lp-email-otp" style="background-color: #ffffff; border: 2px solid #f97316; color: #ea580c; font-size: 30px; font-weight: 800; letter-spacing: 7px; padding: 12px 24px; border-radius: 12px; display: inline-block; margin-bottom: 16px;">
                                                ${otpCode}
                                            </div>
                                            
                                            <p class="lp-email-muted" style="font-size: 12px; color: #64748b; margin: 0;">
                                                Valid for <strong>5 minutes</strong>. If you did not request this, please ignore this email.
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td class="lp-email-footer" align="center" style="padding: 16px 24px 24px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #f1f5f9;">
                                        &copy; ${new Date().getFullYear()} LearnProof AI. All rights reserved.
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </body>
            </html>
        `;

        // 1. Try Gmail / Custom SMTP if configured
        if (this.smtpTransporter) {
            try {
                const info = await this.smtpTransporter.sendMail({
                    from: this.fromEmail,
                    to: toEmail,
                    subject: `${otpCode} is your LearnProof AI verification code`,
                    html: html
                });
                console.log(`[EmailService] SMTP email delivered to ${toEmail} (ID: ${info.messageId})`);
                return { success: true, provider: 'smtp', messageId: info.messageId };
            } catch (smtpErr) {
                console.error('[EmailService] SMTP send error:', smtpErr.message);
            }
        }

        // 2. Try Resend API if configured
        if (process.env.RESEND_API_KEY) {
            try {
                const client = this.resend || new Resend(process.env.RESEND_API_KEY);
                const { data, error } = await client.emails.send({
                    from: this.fromEmail,
                    to: toEmail,
                    subject: `${otpCode} is your LearnProof AI verification code`,
                    html: html
                });

                if (error) {
                    console.error('[EmailService] Resend API error response:', error);
                    return { success: false, error: error.message };
                }

                console.log(`[EmailService] Resend email dispatched to ${toEmail} (ID: ${data?.id})`);
                return { success: true, provider: 'resend', id: data?.id };
            } catch (resendErr) {
                console.error('[EmailService] Unexpected error sending via Resend:', resendErr.message);
                return { success: false, error: resendErr.message };
            }
        }

        // 3. Fallback: Development Mode without email provider keys
        console.log(`[EmailService] Notice: Neither RESEND_API_KEY nor SMTP credentials (GMAIL_USER/GMAIL_APP_PASSWORD) are set in .env.`);
        console.log(`[EmailService] Running in dev mode: verification code is logged above.`);
        return { 
            success: true, 
            devMode: true, 
            devCode: otpCode 
        };
    }
}

module.exports = new EmailService();
