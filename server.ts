import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
]);

const MAX_PROMPT_CHARS = 8000;
const MAX_TRANSCRIPT_CHARS = 120000;
const MAX_HISTORY_MESSAGES = 24;
const MAX_ATTACHMENTS = 4;
const MAX_ATTACHMENT_BASE64_CHARS = 10_000_000; // ~7.5MB binary

interface IncomingAttachment {
  name?: unknown;
  mimeType?: unknown;
  dataBase64?: unknown;
}

interface IncomingHistoryMessage {
  role?: unknown;
  text?: unknown;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function writeSse(res: Response, event: string, payload: Record<string, unknown>): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function mapAttachmentBlock(
  att: IncomingAttachment
):
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'audio'; mime_type: string; data: string }
  | { type: 'document'; mime_type: string; data: string }
  | null {
  const mime = typeof att.mimeType === 'string' ? att.mimeType.trim().toLowerCase() : '';
  const base64 = typeof att.dataBase64 === 'string' ? att.dataBase64.trim() : '';
  if (!mime || !base64 || !ALLOWED_ATTACHMENT_MIMES.has(mime)) return null;
  if (base64.length > MAX_ATTACHMENT_BASE64_CHARS) return null;

  if (mime.startsWith('image/')) {
    return { type: 'image', mime_type: mime, data: base64 };
  }
  if (mime.startsWith('audio/')) {
    return { type: 'audio', mime_type: mime, data: base64 };
  }
  return { type: 'document', mime_type: mime, data: base64 };
}

function mapUpstreamError(err: unknown): { status: number; code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('401')
  ) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'API key is missing or invalid. Please check Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: 'AI quota reached. Please wait a moment or check your billing key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Unable to get a response from Ask AI right now. Please try again.',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/ask-ai', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        message: 'Ask AI is not configured yet. Please set GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      prompt?: unknown;
      transcript?: unknown;
      recordingTitle?: unknown;
      language?: unknown;
      action?: unknown;
      history?: unknown;
      attachments?: unknown;
    };

    const promptText = isNonEmptyString(body.prompt) ? body.prompt.trim() : '';
    const transcriptText = typeof body.transcript === 'string' ? body.transcript.trim() : '';
    const recordingTitle =
      typeof body.recordingTitle === 'string' ? body.recordingTitle.trim().slice(0, 120) : 'Live Recording';
    const language =
      typeof body.language === 'string' ? body.language.trim().slice(0, 48) : 'Auto-detect';
    const action =
      typeof body.action === 'string' ? body.action.trim().slice(0, 40) : 'chat';

    if (promptText.length > MAX_PROMPT_CHARS) {
      res.status(400).json({ code: 'INVALID_INPUT', message: 'Prompt is too long.' });
      return;
    }
    if (transcriptText.length > MAX_TRANSCRIPT_CHARS) {
      res.status(400).json({ code: 'INVALID_INPUT', message: 'Transcript context exceeds limit.' });
      return;
    }

    const rawAttachments = Array.isArray(body.attachments)
      ? (body.attachments as IncomingAttachment[]).slice(0, MAX_ATTACHMENTS)
      : [];
    const attachmentBlocks: Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'audio'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    for (const rawAtt of rawAttachments) {
      const block = mapAttachmentBlock(rawAtt);
      if (!block) {
        res.status(400).json({
          code: 'INVALID_ATTACHMENT',
          message: 'Unsupported or oversized attachment. Use PNG, JPEG, WEBP, GIF, PDF, TXT, or audio under 7.5 MB.',
        });
        return;
      }
      attachmentBlocks.push(block);
    }

    if (!promptText && attachmentBlocks.length === 0) {
      res.status(400).json({ code: 'INVALID_INPUT', message: 'Please enter a message or attach a file.' });
      return;
    }

    const rawHistory = Array.isArray(body.history)
      ? (body.history as IncomingHistoryMessage[]).slice(-MAX_HISTORY_MESSAGES)
      : [];
    const historyTranscript = rawHistory
      .filter(
        (m) =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${(m.text as string).trim()}`)
      .join('\n\n');

    const systemInstruction = [
      'You are Ask AI inside Notula, a focused meeting and voice note assistant.',
      'Ground every factual answer strictly in the provided recording transcript and attachments.',
      'Never fabricate names, decisions, dates, or quotes that are not present in the transcript or attachments.',
      'If the transcript is empty or does not contain enough information, state that honestly and briefly explain what is missing.',
      'Match the user\'s language (or the meeting language if unclear). Format responses cleanly with short headings and bullet points when helpful.',
      'Do not use raw HTML.',
    ].join(' ');

    const contextSections: string[] = [
      `Recording: ${recordingTitle}`,
      `Spoken language setting: ${language}`,
      `Requested mode: ${action}`,
    ];

    if (transcriptText) {
      contextSections.push(`Transcript up to this moment:\n"""\n${transcriptText}\n"""`);
    } else {
      contextSections.push('Transcript up to this moment: (empty — no speech transcribed yet)');
    }

    if (historyTranscript) {
      contextSections.push(`Earlier conversation in this recording:\n${historyTranscript}`);
    }

    const finalUserText = [
      contextSections.join('\n\n'),
      promptText ? `User request:\n${promptText}` : 'Please analyze the attached file(s) in the context of this recording.',
    ].join('\n\n');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    const abortController = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    req.on('close', onClose);

    try {
      const contentInput =
        attachmentBlocks.length > 0
          ? [...attachmentBlocks, { type: 'text' as const, text: finalUserText }]
          : finalUserText;

      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: contentInput,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (abortController.signal.aborted || res.destroyed) break;
        if (
          event.event_type === 'step.delta' &&
          event.delta &&
          event.delta.type === 'text' &&
          event.delta.text
        ) {
          writeSse(res, 'delta', { text: event.delta.text });
        }
      }

      if (!abortController.signal.aborted && !res.destroyed) {
        writeSse(res, 'done', { ok: true });
      }
    } catch (err) {
      if (!abortController.signal.aborted && !res.destroyed) {
        const mapped = mapUpstreamError(err);
        writeSse(res, 'error', { code: mapped.code, message: mapped.message });
      }
    } finally {
      req.off('close', onClose);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Notula server listening on http://localhost:${PORT}`);
  });
}

void startServer();
