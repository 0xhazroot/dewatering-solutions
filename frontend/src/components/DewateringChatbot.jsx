import { Link } from 'react-router-dom';
import { useState, useRef, useEffect } from 'react';
import { Send, X, MessageSquare, Loader2, ExternalLink, ThumbsUp, ThumbsDown, Sparkles, Calculator, FileText, PhoneCall, Paperclip, FileCheck } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../services/api.js';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const QUICK_ACTIONS = [
  {
    label: 'Cotizar Filtro FPA-1500',
    prompt: 'Cotízame 1 Filtro Prensa Automático FPA-1500 para Minera de Demostración',
    icon: Sparkles
  },
  {
    label: 'Dimensionar caudal (45 m³/h)',
    prompt: 'Calcula qué filtro prensa necesito para un caudal de 45 m3/h con 32% de sólidos',
    icon: Calculator
  },
  {
    label: 'Ver catálogo de equipos',
    prompt: '¿Qué equipos industriales y bombas tienen en su catálogo oficial?',
    icon: FileText
  }
];



function inferFileMimeType(file) {
  const ext = (file.name.includes('.') ? file.name.split('.').pop() : '').toLowerCase();
  const map = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    doc: 'application/msword',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    xls: 'application/vnd.ms-excel',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    csv: 'text/csv',
    txt: 'text/plain',
    md: 'text/plain',
    json: 'application/json',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif'
  };
  return map[ext] || file.type || 'application/octet-stream';
}

function compressImageToDataUrl(file, maxDim = 1280, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

const DewateringChatbot = ({ privateMode = false }) => {
  const [sessionId] = useState(() => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2));
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'model',
      text: privateMode ? 'Este es tu asistente privado. Puedes consultar equipos y analizar documentos de texto u hojas de cálculo. El archivo original se usa durante la consulta.' : 'Consulta equipos, servicios y cálculos preliminares. Para analizar un documento, entra a tu panel.',
      sources: []
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [savedDocuments, setSavedDocuments] = useState([]);
  const [documentId, setDocumentId] = useState('');
  const [feedbackGiven, setFeedbackGiven] = useState({});
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!privateMode || !isOpen || historyLoaded) return;
    const controller = new AbortController();
    api.get('/documents', { signal: controller.signal }).then(({ data }) => {
      setSavedDocuments((data.documents || []).filter(doc => /^(s3:\/\/|\/uploads\/)/.test(doc.file_url || '')));
    }).catch(() => {});
    api.get('/chat/private/history', { signal: controller.signal }).then(({ data }) => {
      const previous = data.history.flatMap(row => [
        { role: 'user', text: row.user_message },
        { role: 'model', text: row.bot_response, conversationId: row.id }
      ]);
      setMessages(items => [items[0], ...previous, ...items.slice(1)]);
      setHistoryLoaded(true);
    }).catch(() => {});
    return () => controller.abort();
  }, [privateMode, isOpen, historyLoaded]);

  const processSelectedFile = async (file) => {
    if (!file || !privateMode) return;
    setDocumentId('');

    const detectedMime = inferFileMimeType(file);
    const isImg = detectedMime.startsWith('image/');
    const maxBytes = isImg ? 15 * 1024 * 1024 : 10 * 1024 * 1024;

    if (file.size > maxBytes) {
      Swal.fire({
        icon: 'warning',
        title: 'Archivo demasiado grande',
        text: `El archivo adjunto no debe exceder los ${isImg ? '15' : '10'} MB.`,
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (isImg) {
      try {
        const compressedUrl = await compressImageToDataUrl(file);
        setAttachment({
          name: file.name,
          mimeType: 'image/jpeg',
          data: compressedUrl.split(',')[1],
          preview: compressedUrl
        });
        return;
      } catch {
        // Fallback a lectura directa si falla canvas
      }
    }

    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = String(reader.result || '');
      const base64Data = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
      setAttachment({
        name: file.name,
        mimeType: detectedMime,
        data: base64Data,
        preview: isImg ? resultStr : null
      });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await processSelectedFile(file);
  };

  const handleDropOnChat = async (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
  };

  const removeAttachment = () => {
    setAttachment(null);
  };

  const sendMessageText = async (userMessage, attachObj = null) => {
    const textToSend = userMessage.trim();
    if (!textToSend && !attachObj && !attachment && !documentId) return;
    if (isLoading) return;

    const currentAttach = attachObj || attachment;
    const saved = savedDocuments.find(doc => String(doc.id) === documentId);
    setInput('');
    setAttachment(null);

    const userBubble = {
      role: 'user',
      text: textToSend || (currentAttach ? `[Archivo adjunto: ${currentAttach.name}]` : saved?.title || ''),
      attachmentPreview: currentAttach?.preview || null,
      attachmentName: currentAttach?.name || null
    };

    setMessages(prev => [...prev, userBubble]);
    setIsLoading(true);

    try {
      const history = messages.slice(1).map(m => ({ role: m.role, text: m.text }));
      const response = await api.post(
        privateMode ? '/chat/private' : '/chat',
        {
          sessionId,
          message: textToSend,
          history,
          attachment: currentAttach ? {
            name: currentAttach.name,
            mimeType: currentAttach.mimeType,
            data: currentAttach.data
          } : null,
          documentId: currentAttach ? undefined : documentId || undefined
        },
        { timeout: 60000 }
      );

      setMessages(prev => [
        ...prev,
        {
          role: 'model',
          text: response.data.response,
          conversationId: response.data.conversationId || null,
          agentAction: response.data.agentAction || null,
          calcResult: response.data.calcResult || null,
          sources: response.data.sources || []
        }
      ]);
    } catch (err) {
      const serverMsg = err?.response?.data?.error;
      setMessages(prev => [
        ...prev,
        {
          role: 'model',
          text: serverMsg || 'No se pudo conectar con el servidor de IA en este momento. Verifica tu conexión e intenta nuevamente.'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await sendMessageText(input, attachment);
  };

  const handleFeedback = async (idx, helpful, conversationId) => {
    setFeedbackGiven(prev => ({ ...prev, [idx]: helpful ? 'up' : 'down' }));
    try {
      await api.post('/chat/private/feedback', { conversationId, messageIndex: idx, helpful });
    } catch {
      // Telemetría no bloqueante
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          title="Abrir Ingeniero Virtual IA"
          style={{
            position: 'fixed',
            bottom: '2rem',
            right: '2rem',
            width: '65px',
            height: '65px',
            borderRadius: '50%',
            backgroundColor: 'white',
            border: 'none',
            boxShadow: '0 4px 20px rgba(54, 124, 252, 0.4)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            overflow: 'hidden',
            padding: 0,
            animation: 'floatAnimation 3s ease-in-out infinite'
          }}
          onMouseOver={e => { e.currentTarget.style.animationPlayState = 'paused'; }}
          onMouseOut={e => { e.currentTarget.style.animationPlayState = 'running'; }}
        >
          <style>
            {`
              @keyframes floatAnimation {
                0% { transform: translateY(0px); }
                50% { transform: translateY(-8px); }
                100% { transform: translateY(0px); }
              }
            `}
          </style>
          <img
            src="/chatbot-mascot.png"
            alt="Ingeniero Virtual"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </button>
      )}

      {isOpen && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropOnChat}
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            right: '1.5rem',
            width: '420px',
            maxWidth: 'calc(100vw - 2rem)',
            height: '650px',
            maxHeight: 'calc(100vh - 3rem)',
            backgroundColor: 'var(--bg-primary)',
            borderRadius: '20px',
            boxShadow: '0 10px 40px rgba(0, 0, 0, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            zIndex: 9999,
            border: '1px solid var(--border-color)'
          }}
        >
          <div
            style={{
              background: 'var(--accent-gradient)',
              color: 'white',
              padding: '1rem 1.2rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden'
                }}
              >
                <img src="/chatbot-mascot.png" alt="Ingeniero Virtual" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700 }}>Ingeniero Virtual</h3>
                <span style={{ fontSize: '0.73rem', opacity: 0.9, display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 7, height: 7, backgroundColor: '#4ade80', borderRadius: '50%', display: 'inline-block' }}></span>
                  En línea · Asistencia Técnica
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <a
                href="https://wa.me/51956710062?text=Hola%20Dewatering%20Solutions,%20vengo%20del%20Ingeniero%20Virtual%20IA%20y%20deseo%20atenci%C3%B3n%20comercial."
                target="_blank"
                rel="noopener noreferrer"
                title="Hablar por WhatsApp Business"
                style={{
                  backgroundColor: '#25D366',
                  color: 'white',
                  borderRadius: '8px',
                  padding: '5px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <PhoneCall size={13} /> WhatsApp
              </a>
              <button
                onClick={() => setIsOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              padding: '1.1rem',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              backgroundColor: 'var(--bg-secondary)'
            }}
          >
            {messages.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  alignItems: 'flex-end',
                  gap: '8px'
                }}
              >
                {msg.role === 'model' && (
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: 'var(--accent-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <MessageSquare size={14} color="var(--accent-primary)" />
                  </div>
                )}

                <div
                  className={msg.role === 'model' ? 'chatbot-markdown' : undefined}
                  style={{
                    maxWidth: '88%',
                    padding: '0.85rem 1rem',
                    borderRadius: '16px',
                    backgroundColor: msg.role === 'user' ? 'var(--accent-primary)' : 'var(--bg-primary)',
                    color: msg.role === 'user' ? 'white' : 'var(--text-primary)',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.05)',
                    fontSize: '0.86rem',
                    lineHeight: 1.5,
                    borderBottomRightRadius: msg.role === 'user' ? '4px' : '16px',
                    borderBottomLeftRadius: msg.role === 'model' ? '4px' : '16px',
                    border: msg.role === 'model' ? '1px solid var(--border-color)' : 'none',
                    overflowX: 'auto'
                  }}
                >
                  {msg.role === 'user' ? (
                    <div>
                      {msg.attachmentPreview && (
                        <div style={{ marginBottom: '8px', borderRadius: '8px', overflow: 'hidden', maxHeight: '160px' }}>
                          <img src={msg.attachmentPreview} alt="Adjunto" style={{ width: '100%', height: 'auto', display: 'block' }} />
                        </div>
                      )}
                      {msg.attachmentName && !msg.attachmentPreview && (
                        <div style={{ marginBottom: '6px', fontSize: '0.78rem', opacity: 0.9, display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <FileCheck size={14} /> {msg.attachmentName}
                        </div>
                      )}
                      <div>{msg.text}</div>
                    </div>
                  ) : (
                    <>
                      <ReactMarkdown
                        disallowedElements={['img']}
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: (props) => <p style={{ margin: '0 0 8px 0', lineHeight: 1.55 }} {...props} />,
                          ul: (props) => <ul style={{ margin: '0 0 10px 0', paddingLeft: '18px' }} {...props} />,
                          ol: (props) => <ol style={{ margin: '0 0 10px 0', paddingLeft: '18px' }} {...props} />,
                          li: (props) => <li style={{ marginBottom: '4px' }} {...props} />,
                          h3: (props) => <h3 style={{ margin: '12px 0 6px 0', fontSize: '0.96rem', fontWeight: 700, color: 'var(--accent-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '3px' }} {...props} />,
                          h4: (props) => <h4 style={{ margin: '10px 0 4px 0', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }} {...props} />,
                          strong: (props) => <strong style={{ fontWeight: 600, color: 'var(--accent-primary)' }} {...props} />,
                          table: (props) => (
                            <div style={{ overflowX: 'auto', margin: '10px 0', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }} {...props} />
                            </div>
                          ),
                          thead: (props) => <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '2px solid var(--border-color)' }} {...props} />,
                          th: (props) => <th style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 700, color: 'var(--text-primary)' }} {...props} />,
                          td: (props) => <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }} {...props} />,
                          pre: (props) => (
                            <pre style={{ backgroundColor: '#0f172a', color: '#38bdf8', padding: '8px 12px', borderRadius: '8px', fontSize: '0.76rem', overflowX: 'auto', margin: '8px 0', fontFamily: 'monospace' }} {...props} />
                          ),
                          code: ({ className, children, ...props }) => {
                            const isBlock = Boolean(className) || String(children).includes('\n');
                            return isBlock
                              ? <code className={className} {...props}>{children}</code>
                              : <code style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--accent-primary)', padding: '2px 5px', borderRadius: '4px', fontSize: '0.8rem', border: '1px solid var(--border-color)', fontFamily: 'monospace' }} {...props}>{children}</code>;
                          },
                          hr: (props) => <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '10px 0' }} {...props} />
                        }}
                      >
                        {msg.text}
                      </ReactMarkdown>

                      {msg.agentAction && msg.agentAction.type === 'QUOTATION_DRAFT' && (
                        <div
                          style={{
                            marginTop: '10px',
                            padding: '10px',
                            borderRadius: '12px',
                            backgroundColor: 'var(--bg-secondary)',
                            border: '1px solid var(--accent-primary)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px'
                          }}
                        >
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-primary)', display: 'flex', justifyContent: 'space-between' }}>
                            <span>📄 {msg.agentAction.quotationNumber}</span>
                            <span>USD $ {Number(msg.agentAction.total).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <a
                              href={msg.agentAction.whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                flex: 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                backgroundColor: '#25D366',
                                color: 'white',
                                padding: '7px 10px',
                                borderRadius: '8px',
                                fontSize: '0.76rem',
                                fontWeight: 600
                              }}
                            >
                              <ExternalLink size={14} /> Enviar a WhatsApp
                            </a>
                          </div>
                        </div>
                      )}

                      {privateMode && msg.conversationId && idx > 0 && (
                        <div
                          style={{
                            marginTop: '6px',
                            paddingTop: '6px',
                            borderTop: '1px solid var(--border-color)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            gap: '12px'
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => handleFeedback(idx, true, msg.conversationId)}
                            title="Respuesta útil"
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              padding: '4px',
                              color: feedbackGiven[idx] === 'up' ? '#2563eb' : 'var(--text-secondary)',
                              display: 'inline-flex',
                              transition: 'transform 0.2s'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.3)'; e.currentTarget.style.color = '#2563eb'; }}
                            onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.color = feedbackGiven[idx] === 'up' ? '#2563eb' : 'var(--text-secondary)'; }}
                          >
                            <ThumbsUp size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleFeedback(idx, false, msg.conversationId)}
                            title="Mejorar respuesta"
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              padding: '4px',
                              color: feedbackGiven[idx] === 'down' ? '#ef4444' : 'var(--text-secondary)',
                              display: 'inline-flex',
                              transition: 'transform 0.2s'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.3)'; e.currentTarget.style.color = '#ef4444'; }}
                            onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.color = feedbackGiven[idx] === 'down' ? '#ef4444' : 'var(--text-secondary)'; }}
                          >
                            <ThumbsDown size={15} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Loader2 size={14} color="var(--accent-primary)" className="animate-spin" />
                </div>
                <div style={{ padding: '0.5rem 1rem', borderRadius: '16px', backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Escribiendo respuesta...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div
            style={{
              padding: '0.55rem 0.85rem',
              backgroundColor: 'var(--bg-primary)',
              borderTop: '1px solid var(--border-color)',
              display: 'flex',
              gap: '6px',
              overflowX: 'auto',
              whiteSpace: 'nowrap'
            }}
          >
            {QUICK_ACTIONS.map((action, idx) => {
              const IconComp = action.icon;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isLoading}
                  onClick={() => sendMessageText(action.prompt)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '99px',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    backgroundColor: 'var(--bg-secondary)',
                    color: 'var(--accent-primary)',
                    border: '1px solid var(--border-color)',
                    cursor: isLoading ? 'not-allowed' : 'pointer',
                    flexShrink: 0
                  }}
                >
                  <IconComp size={12} />
                  {action.label}
                </button>
              );
            })}
          </div>

          {attachment && (
            <div style={{ padding: '0.4rem 0.85rem', backgroundColor: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                {attachment.preview ? (
                  <img src={attachment.preview} alt="Miniatura" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: '4px' }} />
                ) : (
                  <FileCheck size={18} color="var(--accent-primary)" />
                )}
                <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '240px' }}>
                  {attachment.name}
                </span>
              </div>
              <button type="button" onClick={removeAttachment} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: 'var(--text-secondary)' }}>
                <X size={16} />
              </button>
            </div>
          )}

          <div style={{ padding: '0.75rem 1rem', backgroundColor: 'var(--bg-primary)', borderTop: '1px solid var(--border-color)' }}>
            {!privateMode && <Link to="/dashboard" className="catalog-label">Abre tu panel para adjuntar documentos</Link>}
            {privateMode && <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ods,.csv,.txt,.md,.json,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
              style={{ display: 'none' }}
            />}

            {privateMode && savedDocuments.length > 0 && <label className="operations-form" style={{ marginBottom: '.5rem' }}>
              <select className="input-control" aria-label="Documento guardado" value={documentId}
                onChange={event => { setDocumentId(event.target.value); setAttachment(null); }} disabled={isLoading || Boolean(attachment)}>
                <option value="">Consultar un documento guardado</option>
                {savedDocuments.map(doc => <option key={doc.id} value={doc.id}>{doc.title}</option>)}
              </select>
            </label>}
            <form onSubmit={handleSend} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              {privateMode && <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                title="Adjuntar PDF, Word, Excel, CSV o Imagen"
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  backgroundColor: attachment ? 'var(--accent-light)' : 'var(--bg-secondary)',
                  color: attachment ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  flexShrink: 0
                }}
              >
                <Paperclip size={17} />
              </button>}

              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={attachment ? 'Escribe tu consulta sobre el archivo...' : privateMode ? 'Escribe tu consulta o adjunta un archivo…' : 'Escribe tu consulta…'}
                style={{
                  flex: 1,
                  padding: '0.75rem 1rem',
                  borderRadius: '99px',
                  border: '1px solid var(--border-color)',
                  outline: 'none',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  fontSize: '0.86rem'
                }}
              />

              <button
                type="submit"
                disabled={(!input.trim() && !attachment && !documentId) || isLoading}
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: (input.trim() || attachment || documentId) && !isLoading ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                  color: (input.trim() || attachment || documentId) && !isLoading ? 'white' : 'var(--text-secondary)',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: (input.trim() || attachment || documentId) && !isLoading ? 'pointer' : 'not-allowed',
                  transition: 'all 0.2s',
                  flexShrink: 0
                }}
              >
                <Send size={16} style={{ marginLeft: '2px' }} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default DewateringChatbot;
