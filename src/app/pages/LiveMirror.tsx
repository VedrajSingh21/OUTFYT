import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Camera, CameraOff, X } from 'lucide-react';

export function LiveMirror() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const stop = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; stop(); };
  }, []);

  async function toggleCamera() {
    if (active) { stop(); setActive(false); return; }
    setPending(true);
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      if (!mountedRef.current) { stream.getTracks().forEach(track => track.stop()); return; }
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setActive(true);
    } catch {
      if (mountedRef.current) setError('Camera unavailable or permission denied.');
    } finally { if (mountedRef.current) setPending(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#FAFAFA] flex flex-col font-sans items-center px-6 py-8 overflow-auto">
      <header className="w-full max-w-xl flex justify-between items-center mb-6">
        <div><h1 className="text-2xl font-bold text-gray-900">Live Mirror</h1><p className="text-sm text-gray-500">Private local preview</p></div>
        <button aria-label="Close mirror" onClick={() => { stop(); navigate('/app/dashboard'); }} className="p-3 rounded-full bg-white shadow-sm"><X /></button>
      </header>
      <div className="relative w-full max-w-sm aspect-[3/4] bg-gray-900 rounded-3xl overflow-hidden shadow-lg">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
        {!active && <div className="absolute inset-0 flex justify-center items-center text-white"><CameraOff className="w-12 h-12" /></div>}
      </div>
      <p className="max-w-md text-center text-sm text-gray-600 mt-5">Camera stays on your device. No microphone or AI streaming. Live AI feedback is disabled until a secure, consent-based integration is available.</p>
      {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
      <button disabled={pending} onClick={toggleCamera} className="mt-5 flex gap-2 items-center px-6 py-3 rounded-full bg-[#7C6CFF] text-white font-bold disabled:opacity-50"><Camera />{pending ? 'Requesting camera…' : active ? 'Turn camera off' : 'Enable local camera'}</button>
    </div>
  );
}
