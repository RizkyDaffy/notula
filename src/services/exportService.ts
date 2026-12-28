import type { ExportFormat, NotulaSettings, RecordingItem, UserProfile } from '../types/notula';

export interface ExportPayload {
  exportedAt: string;
  profile: UserProfile;
  settings: NotulaSettings;
  recordings: RecordingItem[];
  recentlyDeleted: RecordingItem[];
}

export async function exportNotulaData(format: ExportFormat, payload: ExportPayload): Promise<'downloaded' | 'printed' | 'shared'> {
  const jsonText = JSON.stringify(payload, null, 2);

  if (format === 'PDF') {
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.width = '1px';
    frame.style.height = '1px';
    frame.style.opacity = '0';
    frame.style.pointerEvents = 'none';
    frame.style.border = '0';
    document.body.appendChild(frame);

    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) {
      frame.remove();
      throw new Error('Print frame unavailable');
    }

    doc.title = 'Notula export';
    const style = doc.createElement('style');
    style.textContent =
      'body{font:14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#111;padding:28px;line-height:1.45}' +
      'h1{margin:0 0 8px;font-size:22px}p{margin:0 0 18px;color:#555;font-size:12px}' +
      'pre{white-space:pre-wrap;overflow-wrap:anywhere;font:11px ui-monospace,SFMono-Regular,monospace;background:#f5f5f7;padding:16px;border-radius:10px}';
    doc.head.appendChild(style);

    const h1 = doc.createElement('h1');
    h1.textContent = 'Notula export';
    const meta = doc.createElement('p');
    meta.textContent = `Exported ${payload.exportedAt} · ${payload.recordings.length} recordings`;
    const pre = doc.createElement('pre');
    pre.textContent = jsonText;
    doc.body.appendChild(h1);
    doc.body.appendChild(meta);
    doc.body.appendChild(pre);

    frame.contentWindow.addEventListener(
      'afterprint',
      () => {
        frame.remove();
      },
      { once: true }
    );
    frame.contentWindow.focus();
    frame.contentWindow.print();
    window.setTimeout(() => {
      if (frame.isConnected) frame.remove();
    }, 60000);
    return 'printed';
  }

  const isMarkdown = format === 'Markdown';
  const markdownLines = [
    '# Notula export',
    '',
    `Exported: ${payload.exportedAt}`,
    `Recordings: ${payload.recordings.length}`,
    '',
    '## Recordings',
    '',
    ...payload.recordings.map((rec) => `- **${rec.title}** (${rec.date}) — ${rec.duration} [${rec.category}]`),
    '',
    '## Raw Data',
    '',
    '```json',
    jsonText,
    '```',
    '',
  ];
  const content = isMarkdown ? markdownLines.join('\n') : jsonText;
  const mime = isMarkdown ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8';
  const fileName = `notula-export.${isMarkdown ? 'md' : 'json'}`;
  const blob = new Blob([content], { type: mime });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
    const file = new File([blob], fileName, { type: mime });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: 'Notula export', files: [file] });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'downloaded';
        }
        // Fallback to direct download below
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
