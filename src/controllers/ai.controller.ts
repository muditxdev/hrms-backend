import { Response, NextFunction } from 'express';
import Groq from 'groq-sdk';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/auth';
import { Employee } from '../models/Employee';
import { sendSuccess } from '../utils/apiResponse';
import { PEOPLEFLOW_HR_POLICY } from '../services/hrPolicy';

const buildFallbackResponse = (question: string): string => {
  const q = question.toLowerCase();

  if (q.includes('sick leave') || q.includes('sick')) {
    return (
      'According to the PeopleFlow HR Policy, full-time employees receive **10 days of Sick Leave** per year. ' +
      'To apply for sick leave, navigate to **Leave Management → Apply for Leave**, select **Sick Leave**, choose your start and end dates, ' +
      'provide a brief reason, and submit. Medical documentation may be requested for sick leave exceeding 3 consecutive days.'
    );
  }

  if (q.includes('leave policy') || q.includes('leave balance') || q.includes('requesting leave') || q.includes('apply')) {
    return (
      'Under the PeopleFlow Leave Policy, annual entitlements are:\n' +
      '• **Casual Leave:** 12 days/year\n' +
      '• **Sick Leave:** 10 days/year\n' +
      '• **Earned Leave:** 15 days/year\n\n' +
      'To request leave, open **Leave Management**, click **Apply for Leave**, select the leave type, start date, end date, and reason. ' +
      'Overlapping requests and negative balances are automatically prevented, and an HR Admin will review your request.'
    );
  }

  if (q.includes('attendance') || q.includes('check')) {
    return (
      'Standard working hours at PeopleFlow are **Monday to Friday, 9:30 AM to 6:30 PM IST** (with a 15-minute grace period). ' +
      'You can view your daily attendance status, monthly summary, and attendance calendar on the **Attendance** page. ' +
      'Approved leaves are recorded as **Leave** and do not count as unexcused absences.'
    );
  }

  return (
    'I am the PeopleFlow HR Assistant. Currently, the live AI service is unavailable, so I am responding using the official HR Policy Handbook.\n\n' +
    'I can help answer questions about:\n' +
    '• **Leave Policy & Quotas** (12 Casual, 10 Sick, 15 Earned days/year)\n' +
    '• **How to Apply for Leave** (via Leave Management)\n' +
    '• **Attendance Tracking & Working Hours** (9:30 AM – 6:30 PM IST)\n\n' +
    'Please ask a specific question about these topics, or contact HR Administration for account-specific requests.'
  );
};

export const chatWithAssistant = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { message, history } = req.body as {
      message: string;
      history: { role: 'user' | 'assistant'; content: string }[];
    };

    // Fetch ONLY the authenticated user's own non-sensitive profile context (never other employees' data)
    let userContext = `Authenticated User: ${req.user?.name || 'Employee'} (Role: ${req.user?.role || 'EMPLOYEE'}).`;
    if (req.user?.employee) {
      const ownProfile = await Employee.findById(req.user.employee).select(
        'fullName department designation leaveBalance employmentStatus'
      );
      if (ownProfile) {
        userContext += ` Department: ${ownProfile.department}, Designation: ${ownProfile.designation}. Own Leave Balance — Casual: ${ownProfile.leaveBalance.casual} days, Sick: ${ownProfile.leaveBalance.sick} days, Earned: ${ownProfile.leaveBalance.earned} days.`;
      }
    }

    const isGroqConfigured =
      Boolean(env.GROQ_API_KEY) &&
      !env.GROQ_API_KEY.includes('your_groq_api_key') &&
      env.GROQ_API_KEY.length > 10;

    if (!isGroqConfigured) {
      return void sendSuccess(
        res,
        {
          reply: buildFallbackResponse(message),
          source: 'fallback',
        },
        'AI response generated (fallback mode)'
      );
    }

    try {
      const groq = new Groq({ apiKey: env.GROQ_API_KEY });

      const systemPrompt = `You are PeopleFlow AI, the official HR Assistant for PeopleFlow Technologies.
You must strictly follow these rules:
1. Answer HR policy and PeopleFlow HRMS usage questions accurately using ONLY the Official HR Policy Handbook provided below.
2. NEVER invent, guess, or fabricate company policies, benefits, or numbers not present in the handbook. If something is not covered, state clearly that it is not specified in the handbook and suggest contacting HR Administration.
3. NEVER reveal private information about other employees, salaries, or administrative records. You may only reference the authenticated user's own non-sensitive context provided below.
4. Keep responses concise, professional, and well-structured.

${PEOPLEFLOW_HR_POLICY}

CURRENT USER CONTEXT (own profile only):
${userContext}`;

      const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
        { role: 'system', content: systemPrompt },
        ...history.slice(-10).map((h) => ({ role: h.role, content: h.content })),
        { role: 'user', content: message },
      ];

      const candidateModels = Array.from(
        new Set([
          env.GROQ_MODEL,
          'openai/gpt-oss-120b',
          'openai/gpt-oss-20b',
          'llama-3.3-70b-versatile',
          'llama-3.1-8b-instant',
        ])
      );

      let reply: string | undefined;
      let lastError: unknown;

      for (const model of candidateModels) {
        try {
          const completion = await groq.chat.completions.create({
            model,
            messages,
            temperature: 0.3,
            max_tokens: 600,
          });
          reply = completion.choices[0]?.message?.content?.trim();
          if (reply) break;
        } catch (err) {
          lastError = err;
        }
      }

      if (!reply) {
        throw lastError || new Error('Empty response from Groq');
      }

      sendSuccess(
        res,
        {
          reply,
          source: 'groq',
        },
        'AI response generated'
      );
    } catch (groqError) {
      console.error('Groq API error, using fallback:', groqError instanceof Error ? groqError.message : groqError);
      sendSuccess(
        res,
        {
          reply: buildFallbackResponse(message),
          source: 'fallback',
        },
        'AI response generated (fallback mode)'
      );
    }
  } catch (error) {
    next(error);
  }
};
