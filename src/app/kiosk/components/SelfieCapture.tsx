// src/app/kiosk/components/SelfieCapture.tsx
'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Camera } from 'lucide-react';

export interface SelfieCaptureHandle {
  snap: () => string | null;
}

interface SelfieCaptureProps {
  onCameraError?: (msg: string) => void;
}

export const SelfieCapture = forwardRef<SelfieCaptureHandle, SelfieCaptureProps>(
  function SelfieCapture({ onCameraError }, ref) {
    const [enabled, setEnabled] = useState(false);
    const [ready, setReady] = useState(false);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      let stream: MediaStream | null = null;
      if (!enabled) {
        setReady(false);
        return;
      }

      async function startCam() {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: 320, height: 240 },
            audio: false,
          });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            setReady(true);
          }
        } catch {
          setReady(false);
          setEnabled(false);
          onCameraError?.('Camera unavailable — continuing with PIN-only check-in.');
        }
      }

      startCam();
      return () => {
        stream?.getTracks().forEach((t) => t.stop());
      };
    }, [enabled, onCameraError]);

    useImperativeHandle(ref, () => ({
      snap() {
        if (!enabled || !ready || !videoRef.current || !canvasRef.current) {
          return null;
        }
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(videoRef.current, 0, 0, 240, 180);
        return canvasRef.current.toDataURL('image/jpeg', 0.6);
      },
    }));

    return (
      <div className="rounded-xl border border-line bg-surface p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <Camera className="h-3.5 w-3.5 text-accent" />
            PRO Selfie Snapshot Proof
          </span>
          <button
            type="button"
            onClick={() => setEnabled((v) => !v)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              enabled
                ? 'bg-accent text-accent-ink'
                : 'border border-line bg-card text-ink hover:border-accent'
            }`}
          >
            {enabled ? 'Camera On' : 'Enable Camera'}
          </button>
        </div>

        {enabled && (
          <div className="mt-2 overflow-hidden rounded-lg bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-32 w-full object-cover"
            />
            <canvas ref={canvasRef} width={240} height={180} className="hidden" />
          </div>
        )}
      </div>
    );
  }
);
