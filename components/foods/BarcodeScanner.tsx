"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useT } from "@/components/i18n/DictionaryProvider";
import { IconX } from "@/components/ui/Icons";

type ImageSource = HTMLVideoElement | ImageBitmap | HTMLImageElement;
type Detector = { detect: (v: ImageSource) => Promise<Array<{ rawValue: string }>> };
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

/**
 * The fallback decoder loads its WebAssembly file from a public CDN by default, which our Content-Security-Policy
 * blocks. scripts/build-data.ts copies that file to public/data, so it comes from our own site instead.
 * (The version in the address makes sure a visitor never keeps an old decoder after an update.)
 */
const wasmLocation = (version: string) => (file: string, prefix: string) => (file.endsWith(".wasm") ? `/data/${file}?v=${version}` : prefix + file);
let wasmReady = false;

async function createDetector(): Promise<Detector> {
  const native = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (native) return new native({ formats: FORMATS });
  const mod = await import("barcode-detector/ponyfill");
  if (!wasmReady) {
    mod.prepareZXingModule({ overrides: { locateFile: wasmLocation(mod.ZXING_WASM_VERSION) } });
    wasmReady = true;
  }
  return new mod.BarcodeDetector({ formats: FORMATS as never }) as unknown as Detector;
}

/**
 * Camera barcode scanner with photo-upload fallback. Uses the browser's built-in BarcodeDetector
 * when it exists (Chrome/Android) and a small WebAssembly fallback everywhere else (e.g. iPhone Safari).
 * Images never leave the device.
 */
export function BarcodeScanner({ onDetect, onClose }: { onDetect: (code: string) => void; onClose: () => void }) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "denied" | "unsupported">("starting");
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const doneRef = useRef(false);
  // the parent passes new functions on every render; the camera must not restart because of that
  const detected = useEffectEvent((code: string) => onDetect(code));
  const close = useEffectEvent(() => onClose());

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let stream: MediaStream | null = null;
    const stopCamera = () => stream?.getTracks().forEach((tr) => tr.stop());

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setStatus("unsupported");
          return;
        }
        const detector = await createDetector();
        if (stopped) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
          audio: false,
        });
        const video = videoRef.current;
        // closed while the browser was still asking for permission: switch the camera off again
        if (stopped || !video) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play();
        setStatus("scanning");
        const tick = async () => {
          if (stopped || doneRef.current) return;
          try {
            const codes = await detector.detect(video);
            if (stopped) return;
            const hit = codes.find((c) => /^\d{8,14}$/.test(c.rawValue));
            if (hit) {
              doneRef.current = true;
              detected(hit.rawValue);
              return;
            }
          } catch {
            /* a frame that cannot be decoded is normal */
          }
          timer = window.setTimeout(tick, 180);
        };
        tick();
      } catch (e) {
        if (stopped) return;
        stopCamera();
        const name = (e as { name?: string })?.name;
        setStatus(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unsupported");
      }
    })();

    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", esc);
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      stopCamera();
      document.removeEventListener("keydown", esc);
    };
  }, []);

  const onPhotoChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    setPhotoMsg(t("scan.photoChecking"));
    try {
      const detector = await createDetector();
      const bitmap = await createImageBitmap(file);
      try {
        const codes = await detector.detect(bitmap);
        const hit = codes.find((c) => /^\d{8,14}$/.test(c.rawValue));
        if (hit) {
          doneRef.current = true;
          onDetect(hit.rawValue);
          return;
        }
        setPhotoMsg(t("scan.photoNotFound"));
      } finally {
        bitmap.close();
      }
    } catch {
      setPhotoMsg(t("scan.photoNotFound"));
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t("scan.title")} className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-line bg-paper shadow-lift">
        <div className="flex items-center justify-between border-b border-line bg-cream px-4 py-3">
          <h2 className="font-display text-lg font-semibold text-ink">{t("scan.title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="rounded-lg border border-line bg-paper p-1.5 text-ink hover:bg-stone">
            <IconX />
          </button>
        </div>
        <div className="relative aspect-[4/3] bg-black">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          {status === "scanning" && (
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              <div className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2 bg-accent" />
            </div>
          )}
        </div>
        <div className="space-y-3 border-t border-line px-4 py-3.5">
          <p className="font-sans text-sm text-ink-soft" role="status">
            {photoMsg ?? (
              <>
                {status === "starting" && t("scan.starting")}
                {status === "scanning" && t("scan.hint")}
                {status === "denied" && t("scan.denied")}
                {status === "unsupported" && t("scan.unsupported")}
              </>
            )}
          </p>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={onPhotoChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-lg border border-line bg-cream px-4 py-2 font-sans text-xs font-semibold text-brand-deep transition hover:border-brand hover:bg-brand-soft"
            >
              {t("scan.uploadPhoto")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
