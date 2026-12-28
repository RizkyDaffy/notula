import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpIcon,
  CalendarIcon,
  CheckSquareIcon,
  ChevronRightIcon,
  CloseIcon,
  DocumentLinesIcon,
  GridFourIcon,
  MicIcon,
  PlusIcon,
  QuestionCircleIcon,
  SparklesIcon,
  StopSquareIcon,
} from '../../design-system/icons/NotulaIcons';
import {
  AskAiClientError,
  audioBlobToAskAiAttachment,
  fileToAskAiAttachment,
  streamAskAi,
} from '../../services/askAiService';
import {
  clearAskAiHistory,
  loadAskAiHistory,
  saveAskAiHistory,
} from '../../storage/localStore';
import { CircleButton } from '../ui/NavHeader';
import { useViewportMode } from '../../hooks/useViewportMode';
import type { AskAiAttachment, AskAiMessage, TranscriptSegment } from '../../types/notula';

interface AskAiSheetProps {
  open: boolean;
  recordingKey: string;
  recordingTitle: string;
  transcriptSegments: TranscriptSegment[];
  interimText: string;
  language: string;
  getActiveStream: () => MediaStream | null;
  onClose: () => void;
  onNotice?: (message: string) => void;
}

interface VelocitySample {
  y: number;
  t: number;
}

const DISMISS_DISTANCE_PX = 96;
const DISMISS_VELOCITY_PX_PER_MS = 0.48;
const GESTURE_LOCK_PX = 6;
const VOICE_CANCEL_OFFSET_PX = 52;

const STARTER_CARDS = [
  {
    id: 'minutes',
    label: 'Create meeting minutes',
    prompt: 'Create structured meeting minutes based strictly on this recording transcript.',
    icon: 'calendar' as const,
  },
  {
    id: 'summary',
    label: 'Summarize my meetings',
    prompt: 'Summarize the key points and decisions from this recording transcript.',
    icon: 'sparkles' as const,
  },
  {
    id: 'interview',
    label: 'Create Interview notes',
    prompt: 'Create organized interview notes with key answers and takeaways from this recording transcript.',
    icon: 'document' as const,
  },
];

const AI_TOOLS_MENU = [
  {
    id: 'minutes',
    label: 'Meeting minutes',
    prompt: 'Create structured meeting minutes from this transcript.',
  },
  {
    id: 'executive',
    label: 'Executive summary',
    prompt: 'Write a concise executive summary of this recording.',
  },
  {
    id: 'decisions',
    label: 'Key decisions',
    prompt: 'List every concrete decision mentioned in this transcript.',
  },
  {
    id: 'followup',
    label: 'Follow-up email draft',
    prompt: 'Draft a short follow-up email recapping this recording transcript.',
  },
];

/**
 * Renders plain AI response text safely without dangerouslySetInnerHTML.
 * Supports light headings, bullet lists, and inline **bold** emphasis.
 */
function SafeAiText({ text }: { text: string }) {
  const lines = text.split('\n');
  const renderInline = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>;
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="ask-ai-rich">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="ask-ai-spacer" />;
        if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          const clean = trimmed.replace(/^#{1,3}\s+/, '');
          return (
            <div key={i} className="ask-ai-heading">
              {renderInline(clean)}
            </div>
          );
        }
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="ask-ai-bullet">
              <span className="ask-ai-dot" aria-hidden="true">
                •
              </span>
              <span>{renderInline(trimmed.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          return (
            <div key={i} className="ask-ai-bullet">
              <span>{renderInline(trimmed)}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export function AskAiSheet({
  open,
  recordingKey,
  recordingTitle,
  transcriptSegments,
  interimText,
  language,
  getActiveStream,
  onClose,
  onNotice,
}: AskAiSheetProps) {
  const viewportMode = useViewportMode();
  const isDesktopOrTablet = viewportMode !== 'mobile';

  const [messages, setMessages] = useState<AskAiMessage[]>(() => loadAskAiHistory(recordingKey));
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<AskAiAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Hold-to-talk state
  const [voiceState, setVoiceState] = useState<'idle' | 'recording' | 'cancel'>('idle');
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTempStreamRef = useRef<MediaStream | null>(null);
  const voicePointerIdRef = useRef<number | null>(null);
  const voiceStartYRef = useRef(0);
  const voiceCancelledRef = useRef(false);

  // Streaming & retry refs
  const abortRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{
    prompt: string;
    action: string;
    attachments: AskAiAttachment[];
    assistantMsgId: string;
  } | null>(null);

  // Scroll & sheet drag refs
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const pinnedToBottomRef = useRef(true);

  const sheetPointerIdRef = useRef<number | null>(null);
  const sheetOwnerRef = useRef<'none' | 'pending' | 'sheet' | 'scroll'>('none');
  const sheetStartYRef = useRef(0);
  const sheetStartScrollTopRef = useRef(0);
  const sheetSamplesRef = useRef<VelocitySample[]>([]);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Reload chat history whenever recordingKey switches
  useEffect(() => {
    setMessages(loadAskAiHistory(recordingKey));
    setShowToolsMenu(false);
    setAttachments([]);
    setInputText('');
  }, [recordingKey]);

  // Persist history per recording
  useEffect(() => {
    saveAskAiHistory(recordingKey, messages);
  }, [recordingKey, messages]);

  // Track online/offline state honestly
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Keep input above mobile virtual keyboard via VisualViewport API
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) {
      setKeyboardOffset(0);
      return undefined;
    }
    const vv = window.visualViewport;
    const handleViewport = () => {
      const hidden = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      setKeyboardOffset(hidden > 40 ? hidden : 0);
    };
    handleViewport();
    vv.addEventListener('resize', handleViewport);
    vv.addEventListener('scroll', handleViewport);
    return () => {
      vv.removeEventListener('resize', handleViewport);
      vv.removeEventListener('scroll', handleViewport);
    };
  }, [open]);

  // Reset drag state cleanly on open/close or viewport mode switch
  useEffect(() => {
    setDragOffset(0);
    setIsDragging(false);
    sheetPointerIdRef.current = null;
    sheetOwnerRef.current = 'none';
    sheetSamplesRef.current = [];
    if (!open) {
      setShowToolsMenu(false);
    }
  }, [open, isDesktopOrTablet]);

  // Clean up any active streams or temp voice capture on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
        try {
          voiceRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (voiceTempStreamRef.current) {
        voiceTempStreamRef.current.getTracks().forEach((tr) => tr.stop());
        voiceTempStreamRef.current = null;
      }
    };
  }, []);

  // Smart auto-scroll for streaming chat
  useEffect(() => {
    if (open && pinnedToBottomRef.current && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [open, messages, isStreaming]);

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const hasTranscript =
    transcriptSegments.some((s) => s.text.trim().length > 0) || interimText.trim().length > 0;

  const sendPrompt = useCallback(
    async (
      rawPrompt: string,
      action = 'chat',
      providedAttachments?: AskAiAttachment[],
      retryTargetId?: string
    ) => {
      const prompt = rawPrompt.trim();
      const outgoingAttachments = providedAttachments ?? attachments;
      if (!prompt && outgoingAttachments.length === 0) return;

      setShowToolsMenu(false);
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const assistantMsgId = retryTargetId ?? `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const historySnapshot = retryTargetId
        ? messages.filter((m) => m.id !== retryTargetId)
        : messages;

      if (!retryTargetId) {
        const userMsg: AskAiMessage = {
          id: `usr-${Date.now()}`,
          role: 'user',
          text: prompt || (outgoingAttachments.length > 0 ? 'Voice / attachment request' : ''),
          createdAt: Date.now(),
          action,
          attachments: outgoingAttachments.map((a) => ({
            id: a.id,
            name: a.name,
            mimeType: a.mimeType,
            sizeBytes: a.sizeBytes,
          })),
        };
        const placeholderAssistant: AskAiMessage = {
          id: assistantMsgId,
          role: 'assistant',
          text: '',
          createdAt: Date.now(),
          action,
        };
        setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
        setInputText('');
        if (!providedAttachments) setAttachments([]);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, text: '', error: false, errorMessage: undefined } : m
          )
        );
      }

      lastRequestRef.current = {
        prompt,
        action,
        attachments: outgoingAttachments,
        assistantMsgId,
      };
      pinnedToBottomRef.current = true;
      setIsStreaming(true);

      try {
        await streamAskAi({
          prompt,
          transcriptSegments,
          interimText,
          recordingTitle,
          language,
          action,
          history: historySnapshot,
          attachments: outgoingAttachments,
          signal: controller.signal,
          onDelta: (chunk) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, text: m.text + chunk } : m))
            );
          },
        });
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof AskAiClientError
            ? err.message
            : 'Unable to get a response. Please try again.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  error: true,
                  errorMessage: message,
                }
              : m
          )
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [attachments, interimText, language, messages, recordingTitle, transcriptSegments]
  );

  const handleRetryLast = () => {
    const req = lastRequestRef.current;
    if (!req) return;
    void sendPrompt(req.prompt, req.action, req.attachments, req.assistantMsgId);
  };

  const handleFilePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    const added: AskAiAttachment[] = [];
    for (const file of files.slice(0, 4 - attachments.length)) {
      try {
        const att = await fileToAskAiAttachment(file);
        added.push(att);
      } catch (err) {
        onNotice?.(err instanceof Error ? err.message : 'Unable to attach file.');
      }
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 4));
    }
  };

  // Hold-to-talk reusing the EXACT same live microphone stream from AudioRecorderSession
  const handleMicPointerDown = async (event: React.PointerEvent<HTMLButtonElement>) => {
    if (isStreaming || event.button !== 0 || event.isPrimary === false) return;
    event.preventDefault();

    voicePointerIdRef.current = event.pointerId;
    voiceStartYRef.current = event.clientY;
    voiceCancelledRef.current = false;
    voiceChunksRef.current = [];
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore
    }

    let stream = getActiveStream();
    if (!stream || stream.getAudioTracks().every((tr) => tr.readyState !== 'live')) {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        onNotice?.('Microphone unavailable in this browser.');
        return;
      }
      try {
        const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        voiceTempStreamRef.current = tempStream;
        stream = tempStream;
      } catch {
        onNotice?.('Microphone access denied.');
        return;
      }
    }

    if (voicePointerIdRef.current !== event.pointerId) {
      if (voiceTempStreamRef.current) {
        voiceTempStreamRef.current.getTracks().forEach((tr) => tr.stop());
        voiceTempStreamRef.current = null;
      }
      return;
    }

    try {
      const mimeType =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          voiceChunksRef.current.push(ev.data);
        }
      };
      voiceRecorderRef.current = recorder;
      recorder.start(150);
      setVoiceState('recording');
    } catch {
      onNotice?.('Unable to capture voice prompt.');
      if (voiceTempStreamRef.current) {
        voiceTempStreamRef.current.getTracks().forEach((tr) => tr.stop());
        voiceTempStreamRef.current = null;
      }
    }
  };

  const handleMicPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (voicePointerIdRef.current !== event.pointerId || voiceState === 'idle') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const pulledUp = voiceStartYRef.current - event.clientY > VOICE_CANCEL_OFFSET_PX;
    const pulledOut =
      event.clientX < rect.left - 44 ||
      event.clientX > rect.right + 44 ||
      event.clientY > rect.bottom + 44;
    const shouldCancel = pulledUp || pulledOut;
    voiceCancelledRef.current = shouldCancel;
    setVoiceState(shouldCancel ? 'cancel' : 'recording');
  };

  const finishVoiceHold = (event: React.PointerEvent<HTMLButtonElement>, forceCancel: boolean) => {
    if (voicePointerIdRef.current !== event.pointerId) return;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }

    const cancelled = forceCancel || voiceCancelledRef.current;
    voicePointerIdRef.current = null;
    setVoiceState('idle');

    const recorder = voiceRecorderRef.current;
    voiceRecorderRef.current = null;

    const releaseTempStream = () => {
      if (voiceTempStreamRef.current) {
        voiceTempStreamRef.current.getTracks().forEach((tr) => tr.stop());
        voiceTempStreamRef.current = null;
      }
    };

    if (!recorder || recorder.state === 'inactive') {
      releaseTempStream();
      return;
    }

    recorder.onstop = () => {
      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(voiceChunksRef.current, { type: mimeType });
      voiceChunksRef.current = [];
      releaseTempStream();

      if (cancelled || blob.size < 400) {
        if (cancelled) onNotice?.('Voice prompt cancelled');
        return;
      }

      void audioBlobToAskAiAttachment(blob, mimeType)
        .then((voiceAtt) => {
          void sendPrompt(
            'Listen to my attached voice question and answer it in the context of this recording transcript.',
            'voice',
            [voiceAtt]
          );
        })
        .catch(() => {
          onNotice?.('Failed to process voice prompt.');
        });
    };

    try {
      recorder.stop();
    } catch {
      releaseTempStream();
    }
  };

  // Sheet swipe-to-close gesture (matching BottomSheet behavior, strictly clamped >= 0)
  const recordSheetSample = (y: number) => {
    const now = performance.now();
    const list = sheetSamplesRef.current;
    list.push({ y, t: now });
    while (list.length > 2 && now - list[0].t > 120) {
      list.shift();
    }
  };

  const computeSheetVelocity = (): number => {
    const list = sheetSamplesRef.current;
    if (list.length < 2) return 0;
    const dt = list[list.length - 1].t - list[0].t;
    return dt > 0 ? (list[list.length - 1].y - list[0].y) / dt : 0;
  };

  const handleGrabDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!open || isDesktopOrTablet || event.button !== 0 || event.isPrimary === false) return;
    if (event.target instanceof Element && event.target.closest('button')) return;
    sheetPointerIdRef.current = event.pointerId;
    sheetOwnerRef.current = 'sheet';
    sheetStartYRef.current = event.clientY;
    sheetSamplesRef.current = [{ y: event.clientY, t: performance.now() }];
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore
    }
    setIsDragging(true);
  };

  const handleGrabMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (sheetPointerIdRef.current !== event.pointerId || sheetOwnerRef.current !== 'sheet') return;
    const rawDelta = event.clientY - sheetStartYRef.current;
    setDragOffset(rawDelta > 0 ? rawDelta : 0);
    recordSheetSample(event.clientY);
  };

  const finishSheetDrag = (event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (sheetPointerIdRef.current !== event.pointerId) return;
    const wasSheet = sheetOwnerRef.current === 'sheet';
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }
    const rawDelta = event.clientY - sheetStartYRef.current;
    const velocity = computeSheetVelocity();

    sheetPointerIdRef.current = null;
    sheetOwnerRef.current = 'none';
    sheetSamplesRef.current = [];
    setIsDragging(false);

    if (
      wasSheet &&
      !cancelled &&
      rawDelta > 0 &&
      (rawDelta > DISMISS_DISTANCE_PX || (rawDelta > 40 && velocity > DISMISS_VELOCITY_PX_PER_MS))
    ) {
      setDragOffset(0);
      onClose();
      return;
    }
    setDragOffset(0);
  };

  const handleContentPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!open || isDesktopOrTablet || event.button !== 0 || event.isPrimary === false) return;
    if (event.target instanceof Element && event.target.closest('button, input, textarea')) return;
    const el = chatScrollRef.current;
    sheetPointerIdRef.current = event.pointerId;
    sheetOwnerRef.current = 'pending';
    sheetStartYRef.current = event.clientY;
    sheetStartScrollTopRef.current = el ? el.scrollTop : 0;
    sheetSamplesRef.current = [{ y: event.clientY, t: performance.now() }];
  };

  const handleContentPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (sheetPointerIdRef.current !== event.pointerId) return;
    const owner = sheetOwnerRef.current;
    if (owner === 'none' || owner === 'scroll') return;

    const el = chatScrollRef.current;
    const rawDelta = event.clientY - sheetStartYRef.current;

    if (owner === 'pending') {
      if (Math.abs(rawDelta) < GESTURE_LOCK_PX) return;
      if (rawDelta > 0 && sheetStartScrollTopRef.current <= 0 && (!el || el.scrollTop <= 0)) {
        sheetOwnerRef.current = 'sheet';
        sheetStartYRef.current = event.clientY;
        sheetSamplesRef.current = [{ y: event.clientY, t: performance.now() }];
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Ignore
        }
        setIsDragging(true);
        setDragOffset(0);
      } else {
        sheetOwnerRef.current = 'scroll';
      }
      return;
    }

    if (owner === 'sheet') {
      if (event.cancelable) event.preventDefault();
      setDragOffset(rawDelta > 0 ? rawDelta : 0);
      recordSheetSample(event.clientY);
    }
  };

  const handleClearChat = () => {
    stopGenerating();
    setMessages([]);
    clearAskAiHistory(recordingKey);
  };

  const hasTextOrAttachment = inputText.trim().length > 0 || attachments.length > 0;
  const panelStyle: React.CSSProperties = {
    ...(isDragging && dragOffset > 0
      ? { transform: `translate3d(0, ${dragOffset}px, 0)`, transition: 'none' }
      : {}),
    ...(keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : {}),
  };

  return (
    <div
      className={`ask-ai-overlay${open ? ' open' : ''}${isDragging ? ' is-dragging' : ''}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="ask-ai-panel" style={panelStyle} role="dialog" aria-label="Ask AI">
        <div
          className={`ask-ai-grab-area${isDesktopOrTablet ? ' is-desktop-header' : ''}`}
          onPointerDown={handleGrabDown}
          onPointerMove={handleGrabMove}
          onPointerUp={(e) => finishSheetDrag(e, false)}
          onPointerCancel={(e) => finishSheetDrag(e, true)}
        >
          {isDesktopOrTablet ? (
            <div className="ask-ai-desktop-bar">
              <span className="ask-ai-desktop-title">Ask AI</span>
              <CircleButton className="sheet-close-btn" onClick={onClose} aria-label="Close Ask AI">
                <CloseIcon size={16} strokeWidth={2.2} />
              </CircleButton>
            </div>
          ) : (
            <div className="sheet-handle" aria-hidden="true" />
          )}
        </div>

        {!isOnline ? (
          <div className="ask-ai-banner is-offline" role="status">
            Offline — reconnect to ask AI questions.
          </div>
        ) : null}

        {messages.length === 0 ? (
          <div
            className="ask-ai-home"
            onPointerDown={handleContentPointerDown}
            onPointerMove={handleContentPointerMove}
            onPointerUp={(e) => finishSheetDrag(e, false)}
            onPointerCancel={(e) => finishSheetDrag(e, true)}
          >
            <h2 className="ask-ai-title">Let’s start with</h2>

            <div className="ask-ai-cards">
              {STARTER_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className="ask-ai-card"
                  onClick={() => void sendPrompt(card.prompt, card.id)}
                >
                  <span className="ask-ai-card-icon" aria-hidden="true">
                    {card.icon === 'calendar' ? (
                      <CalendarIcon size={18} strokeWidth={1.85} />
                    ) : card.icon === 'sparkles' ? (
                      <SparklesIcon size={18} />
                    ) : (
                      <DocumentLinesIcon size={18} strokeWidth={1.85} />
                    )}
                  </span>
                  <span className="ask-ai-card-label">{card.label}</span>
                  <ChevronRightIcon size={16} strokeWidth={1.9} className="ask-ai-card-chev" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="ask-ai-chat-wrap">
            <div className="ask-ai-chat-top">
              <button
                type="button"
                className="ask-ai-top-pill"
                onClick={handleClearChat}
              >
                New chat
              </button>
              {!hasTranscript ? (
                <span className="ask-ai-empty-ctx">No transcript yet</span>
              ) : null}
            </div>

            <div
              ref={chatScrollRef}
              className="ask-ai-messages"
              onScroll={() => {
                const el = chatScrollRef.current;
                if (!el) return;
                pinnedToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
              }}
              onPointerDown={handleContentPointerDown}
              onPointerMove={handleContentPointerMove}
              onPointerUp={(e) => finishSheetDrag(e, false)}
              onPointerCancel={(e) => finishSheetDrag(e, true)}
            >
              {messages.map((msg) => (
                <div key={msg.id} className={`ask-msg is-${msg.role}`}>
                  {msg.attachments && msg.attachments.length > 0 ? (
                    <div className="ask-msg-atts">
                      {msg.attachments.map((att) => (
                        <span key={att.id} className="ask-att-chip">
                          {att.name}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {msg.role === 'user' ? (
                    <div className="ask-msg-bubble">{msg.text}</div>
                  ) : msg.error ? (
                    <div className="ask-msg-error" role="alert">
                      <span>{msg.errorMessage || 'Something went wrong.'}</span>
                      <button
                        type="button"
                        className="ask-retry-btn"
                        onClick={handleRetryLast}
                      >
                        Retry
                      </button>
                    </div>
                  ) : msg.text ? (
                    <div className="ask-msg-ai">
                      <SafeAiText text={msg.text} />
                    </div>
                  ) : (
                    <div className="ask-msg-loading" aria-label="Generating response">
                      <span />
                      <span />
                      <span />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="ask-ai-dock">
          {showToolsMenu ? (
            <div className="ask-tools-menu" role="menu" aria-label="AI Tools">
              {AI_TOOLS_MENU.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  role="menuitem"
                  className="ask-tools-item"
                  onClick={() => void sendPrompt(tool.prompt, tool.id)}
                >
                  <span>{tool.label}</span>
                  <ChevronRightIcon size={15} strokeWidth={1.9} />
                </button>
              ))}
            </div>
          ) : null}

          <div className="ask-chips-row" role="toolbar" aria-label="Quick AI actions">
            <button
              type="button"
              className="ask-chip"
              onClick={() =>
                void sendPrompt(
                  'Extract all action items and tasks with owners and deadlines if mentioned in this transcript.',
                  'task'
                )
              }
            >
              <CheckSquareIcon size={15} strokeWidth={1.85} />
              <span>Task</span>
            </button>

            <button
              type="button"
              className={`ask-chip${showToolsMenu ? ' is-active' : ''}`}
              aria-expanded={showToolsMenu}
              onClick={() => setShowToolsMenu((prev) => !prev)}
            >
              <GridFourIcon size={15} strokeWidth={1.85} />
              <span>Tools</span>
            </button>

            <button
              type="button"
              className="ask-chip"
              onClick={() =>
                void sendPrompt(
                  'Extract all schedules, dates, times, deadlines, and events mentioned in this transcript.',
                  'event'
                )
              }
            >
              <CalendarIcon size={15} strokeWidth={1.85} />
              <span>Event</span>
            </button>

            <button
              type="button"
              className="ask-chip"
              onClick={() =>
                void sendPrompt(
                  'Summarize the main discussion topics and differing viewpoints from this transcript.',
                  'discussion'
                )
              }
            >
              <QuestionCircleIcon size={15} strokeWidth={1.85} />
              <span>Discussion</span>
            </button>
          </div>

          {attachments.length > 0 ? (
            <div className="ask-staged-atts">
              {attachments.map((att) => (
                <span key={att.id} className="ask-staged-chip">
                  <span>{att.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${att.name}`}
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                  >
                    <CloseIcon size={11} strokeWidth={2.5} />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          {voiceState !== 'idle' ? (
            <div className={`ask-voice-indicator${voiceState === 'cancel' ? ' is-cancel' : ''}`}>
              {voiceState === 'cancel'
                ? 'Release to cancel'
                : 'Listening… release to send, slide up to cancel'}
            </div>
          ) : null}

          <div className="ask-composer">
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/markdown"
              onChange={(e) => void handleFilePick(e)}
            />

            <button
              type="button"
              className="ask-composer-btn"
              aria-label="Attach file or image"
              onClick={() => fileInputRef.current?.click()}
            >
              <PlusIcon size={21} strokeWidth={2} />
            </button>

            <input
              ref={textInputRef}
              type="text"
              className="ask-composer-input"
              value={inputText}
              placeholder="Text or hold to talk"
              aria-label="Text or hold to talk"
              onChange={(event) => setInputText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !isStreaming && hasTextOrAttachment) {
                  event.preventDefault();
                  void sendPrompt(inputText, 'chat');
                }
              }}
            />

            {isStreaming ? (
              <button
                type="button"
                className="ask-composer-btn is-send"
                aria-label="Stop generating"
                onClick={stopGenerating}
              >
                <StopSquareIcon size={13} />
              </button>
            ) : hasTextOrAttachment ? (
              <button
                type="button"
                className="ask-composer-btn is-send"
                aria-label="Send message"
                onClick={() => void sendPrompt(inputText, 'chat')}
              >
                <ArrowUpIcon size={18} strokeWidth={2.4} />
              </button>
            ) : (
              <button
                type="button"
                className={`ask-composer-btn is-mic${voiceState === 'recording' ? ' is-recording' : voiceState === 'cancel' ? ' is-cancel' : ''}`}
                aria-label="Hold to talk"
                onPointerDown={(e) => void handleMicPointerDown(e)}
                onPointerMove={handleMicPointerMove}
                onPointerUp={(e) => finishVoiceHold(e, false)}
                onPointerCancel={(e) => finishVoiceHold(e, true)}
              >
                <MicIcon size={19} strokeWidth={1.9} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
