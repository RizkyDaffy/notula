import type { AskAiAttachment, AskAiMessage, TranscriptSegment } from '../types/notula';

export interface AskAiStreamRequest {
  prompt: string;
  transcriptSegments: TranscriptSegment[];
  interimText?: string;
  recordingTitle: string;
  language: string;
  action: string;
  history: AskAiMessage[];
  attachments: AskAiAttachment[];
  signal: AbortSignal;
  onDelta: (chunk: string) => void;
}

export class AskAiClientError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'AskAiClientError';
    this.code = code;
  }
}

export function buildTranscriptContext(
  segments: TranscriptSegment[],
  interimText?: string
): string {
  const lines = segments
    .filter((seg) => seg.text.trim().length > 0)
    .map((seg) => `${seg.speaker ? `[${seg.speaker}] ` : ''}${seg.text.trim()}`);
  if (interimText && interimText.trim().length > 0) {
    lines.push(interimText.trim());
  }
  return lines.join('\n');
}

/**
 * Streams a real AI response from the server-side `/api/ask-ai` endpoint using SSE.
 * Never imports `@google/genai` or handles API keys in browser code.
 */
export async function streamAskAi(request: AskAiStreamRequest): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AskAiClientError(
      'OFFLINE',
      'You appear to be offline. Reconnect to the internet and try again.'
    );
  }

  const transcript = buildTranscriptContext(request.transcriptSegments, request.interimText);
  const history = request.history
    .filter((msg) => !msg.error && msg.text.trim().length > 0)
    .slice(-16)
    .map((msg) => ({ role: msg.role, text: msg.text }));

  const response = await fetch('/api/ask-ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: request.signal,
    body: JSON.stringify({
      prompt: request.prompt,
      transcript,
      recordingTitle: request.recordingTitle,
      language: request.language,
      action: request.action,
      history,
      attachments: request.attachments.map((att) => ({
        name: att.name,
        mimeType: att.mimeType,
        dataBase64: att.dataBase64,
      })),
    }),
  });

  if (!response.ok) {
    let code = 'HTTP_ERROR';
    let message = 'Unable to reach Ask AI right now. Please try again.';
    try {
      const json = (await response.json()) as { code?: string; message?: string };
      if (json.code) code = json.code;
      if (json.message) message = json.message;
    } catch {
      // Keep default friendly message
    }
    throw new AskAiClientError(code, message);
  }

  const body = response.body;
  if (!body) {
    throw new AskAiClientError('STREAM_UNAVAILABLE', 'Streaming response unavailable.');
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchEventBlock = (rawBlock: string) => {
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of rawBlock.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;

    const rawData = dataLines.join('\n');
    let parsed: { text?: string; code?: string; message?: string } | null = null;
    try {
      parsed = JSON.parse(rawData) as { text?: string; code?: string; message?: string };
    } catch {
      return;
    }

    if (eventName === 'delta' && parsed.text) {
      request.onDelta(parsed.text);
    } else if (eventName === 'error') {
      throw new AskAiClientError(
        parsed.code || 'UPSTREAM_ERROR',
        parsed.message || 'Ask AI returned an error. Please try again.'
      );
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      if (block.trim()) {
        dispatchEventBlock(block);
      }
      sepIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    dispatchEventBlock(buffer);
  }
}

const ALLOWED_FILE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/markdown',
]);

export async function fileToAskAiAttachment(file: File): Promise<AskAiAttachment> {
  const mime = (file.type || inferMimeFromName(file.name)).toLowerCase();
  if (!ALLOWED_FILE_MIMES.has(mime)) {
    throw new AskAiClientError(
      'UNSUPPORTED_FILE',
      'Unsupported file type. Attach PNG, JPEG, WEBP, GIF, PDF, or TXT.'
    );
  }
  if (file.size > 7 * 1024 * 1024) {
    throw new AskAiClientError('FILE_TOO_LARGE', 'File must be smaller than 7 MB.');
  }

  const dataBase64 = await blobToBase64(file);
  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name || 'attachment',
    mimeType: mime,
    sizeBytes: file.size,
    dataBase64,
  };
}

export async function audioBlobToAskAiAttachment(
  blob: Blob,
  mimeType: string
): Promise<AskAiAttachment> {
  const cleanMime = (mimeType || blob.type || 'audio/webm').split(';')[0].trim().toLowerCase();
  const safeMime = cleanMime.startsWith('audio/') ? cleanMime : 'audio/webm';
  const dataBase64 = await blobToBase64(blob);
  return {
    id: `voice-${Date.now()}`,
    name: 'Voice prompt',
    mimeType: safeMime,
    sizeBytes: blob.size,
    dataBase64,
  };
}

function inferMimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.md')) return 'text/markdown';
  if (lower.endsWith('.txt')) return 'text/plain';
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}
