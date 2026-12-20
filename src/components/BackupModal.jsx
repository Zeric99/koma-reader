import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  Copy,
  Check,
  DatabaseBackup,
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
} from 'lucide-react';
import {
  decodeBackupCode,
  encodeBackupCode,
  exportBackupPayload,
  importBackupPayload,
} from '../utils/storage';

export default function BackupModal({ onClose, onImported }) {
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'replace'
  const [generatedCode, setGeneratedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [pasteCode, setPasteCode] = useState('');
  const [feedback, setFeedback] = useState(null);
  const fileInputRef = useRef(null);

  const handleDownloadJson = () => {
    try {
      const payload = exportBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `koma-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: 'success', text: 'Copia de seguridad descargada correctamente.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo generar el archivo.' });
    }
  };

  const applyPayload = (payload) => {
    const result = importBackupPayload(payload, importMode);
    onImported?.(result);
    setFeedback({
      type: 'success',
      text:
        importMode === 'replace'
          ? 'Respaldo importado y datos reemplazados.'
          : 'Respaldo combinado correctamente con tus datos actuales.',
    });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      applyPayload(payload);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'El archivo no es una copia válida.',
      });
    }
  };

  const handleGenerateCode = async () => {
    try {
      const payload = exportBackupPayload();
      const code = encodeBackupCode(payload);
      setGeneratedCode(code);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
        setFeedback({ type: 'success', text: 'Código copiado al portapapeles.' });
      } else {
        setFeedback({
          type: 'success',
          text: 'Código generado. Cópialo manualmente desde el cuadro inferior.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo generar el código.',
      });
    }
  };

  const handleImportCode = () => {
    try {
      const payload = decodeBackupCode(pasteCode);
      applyPayload(payload);
      setPasteCode('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'El código introducido no es válido.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-ink-900 border border-white/[0.1] rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 safe-pb space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-9 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-vermilion-500/15 border border-vermilion-500/35 flex items-center justify-center text-vermilion-400 shrink-0">
              <DatabaseBackup className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-paper-100 leading-tight">
                Copia de seguridad y sincronización
              </h3>
              <p className="text-xs text-paper-400 mt-0.5">
                Lleva tu progreso, estados, favoritos y marcadores entre PC y móvil
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.08] text-paper-400 hover:text-paper-100 transition"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {feedback && (
          <div
            className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-vermilion-500/10 border-vermilion-500/35 text-paper-100'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-vermilion-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-medium text-paper-400">
            Modo al importar
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'merge', label: 'Combinar', desc: 'Une datos (recomendado)' },
              { id: 'replace', label: 'Reemplazar', desc: 'Sustituye todo' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setImportMode(opt.id)}
                className={`p-3 rounded-lg border text-left transition ${
                  importMode === opt.id
                    ? 'bg-vermilion-500/12 border-vermilion-500 text-paper-100'
                    : 'bg-ink-850 border-white/[0.07] text-paper-300 hover:border-white/[0.16]'
                }`}
              >
                <p className="text-sm font-medium">{opt.label}</p>
                <p className="text-[11px] text-paper-400">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-ink-850 border border-white/[0.07] p-4 space-y-3">
          <p className="text-xs font-semibold text-paper-300 uppercase tracking-wider">
            Archivo JSON
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={handleDownloadJson}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-sm font-semibold text-paper-100 transition active:scale-[0.98]"
            >
              <Download className="w-4 h-4" />
              Descargar copia (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.09] text-sm font-medium text-paper-100 transition active:scale-[0.98]"
            >
              <Upload className="w-4 h-4 text-vermilion-400" />
              Importar archivo (.json)
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-ink-850 border border-white/[0.07] p-4 space-y-3">
          <p className="text-xs font-semibold text-paper-300 uppercase tracking-wider">
            Código rápido (PC ↔ Móvil)
          </p>

          <button
            onClick={handleGenerateCode}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-ink-800 hover:bg-ink-700 border border-white/[0.09] text-sm font-medium text-paper-100 transition active:scale-[0.98]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                ¡Copiado!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-vermilion-400" />
                Generar y copiar código
              </>
            )}
          </button>

          {generatedCode && (
            <textarea
              readOnly
              value={generatedCode}
              rows={3}
              onFocus={(e) => e.target.select()}
              className="w-full p-2.5 rounded-lg bg-ink-950 border border-white/[0.1] text-[11px] font-mono text-paper-300 resize-none focus:outline-none focus:border-vermilion-500"
            />
          )}

          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <textarea
              value={pasteCode}
              onChange={(e) => setPasteCode(e.target.value)}
              rows={2}
              placeholder="Pega aquí un código de respaldo…"
              className="w-full p-2.5 rounded-lg bg-ink-950 border border-white/[0.1] text-xs font-mono text-paper-100 placeholder-paper-500 resize-none focus:outline-none focus:border-vermilion-500"
            />
            <button
              onClick={handleImportCode}
              disabled={!pasteCode.trim()}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 disabled:opacity-40 text-sm font-semibold text-paper-100 transition active:scale-[0.98]"
            >
              <ClipboardPaste className="w-4 h-4" />
              Importar código
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
