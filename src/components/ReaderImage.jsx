import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, RotateCw } from 'lucide-react';

const RETRY_DELAYS_MS = [600, 1500];

function withRetryParam(src, attempt) {
  if (!src || attempt === 0) return src;
  if (src.startsWith('blob:') || src.startsWith('data:')) return src;
  const cleaned = src.replace(/([?&])_retry=\d+(&|$)/, (match, prefix, suffix) =>
    suffix === '&' ? prefix : ''
  );
  const joiner = cleaned.includes('?') ? '&' : '?';
  return `${cleaned}${joiner}_retry=${attempt}`;
}

export default function ReaderImage({
  src,
  alt,
  pageIndex,
  style,
  className = '',
  loading = 'eager',
  onDimensions,
  cropMargins = false,
}) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [src]);

  const handleLoad = (e) => {
    setFailed(false);
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      onDimensions?.(pageIndex, img.naturalWidth, img.naturalHeight);
    }
  };

  const handleError = () => {
    if (attempt < RETRY_DELAYS_MS.length) {
      const delay = RETRY_DELAYS_MS[attempt];
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setAttempt((a) => a + 1);
      }, delay);
    } else {
      setFailed(true);
    }
  };

  const handleManualRetry = (e) => {
    e.stopPropagation();
    setFailed(false);
    setAttempt((a) => a + 1);
  };

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 min-h-[260px] w-full max-w-md mx-auto rounded-xl bg-ink-900 border border-white/[0.1] p-6 text-center ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <AlertCircle className="w-8 h-8 text-vermilion-400" />
        <p className="text-sm font-medium text-paper-100">
          No se pudo cargar la página {pageIndex + 1}
        </p>
        <button
          onClick={handleManualRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-vermilion-500 hover:bg-vermilion-600 text-xs font-semibold text-paper-100 transition active:scale-[0.98]"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Reintentar página
        </button>
      </div>
    );
  }

  const effectiveSrc = withRetryParam(src, attempt);

  if (cropMargins) {
    return (
      <div className="overflow-hidden flex items-center justify-center">
        <img
          src={effectiveSrc}
          alt={alt}
          loading={loading}
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          style={{
            ...style,
            transform: 'scale(1.11)',
            transformOrigin: 'center center',
          }}
          className={className}
          draggable={false}
        />
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      onLoad={handleLoad}
      onError={handleError}
      style={style}
      className={className}
      draggable={false}
    />
  );
}
