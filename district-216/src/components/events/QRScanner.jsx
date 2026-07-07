import React, { useEffect, useRef, useState } from 'react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Camera, X, AlertCircle, Keyboard } from 'lucide-react';
import { motion } from 'framer-motion';

export default function QRScanner({ onScan, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const scanIntervalRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    // Load jsQR library from CDN
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
    script.async = true;
    script.onload = () => {
      if (!manualMode) {
        startCamera();
      }
    };
    document.body.appendChild(script);

    return () => {
      stopCamera();
      document.body.removeChild(script);
    };
  }, [manualMode]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setScanning(true);
        setError(null);
        
        // Start scanning
        scanIntervalRef.current = setInterval(() => {
          scanQRCode();
        }, 300);
      }
    } catch (err) {
      console.error('Camera access error:', err);
      setError('Unable to access camera. Please check permissions or use manual entry.');
      setManualMode(true);
    }
  };

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    setScanning(false);
  };

  const scanQRCode = () => {
    if (!videoRef.current || !canvasRef.current || !window.jsQR) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(imageData.data, imageData.width, imageData.height);

      if (code) {
        console.log('QR Code detected:', code.data);
        stopCamera();
        onScan(code.data);
      }
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (manualCode.trim()) {
      onScan(manualCode.trim());
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg">
        <Card className="bg-[#0f0a2e] border-white/[0.08] p-6">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#3210FC]" />
              <h2 className="text-xl font-bold text-white">
                {manualMode ? 'Enter Check-In Code' : 'Scan QR Code'}
              </h2>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {error && (
            <div className="bg-red-600/20 border border-red-600/50 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-2 text-red-400">
                <AlertCircle className="w-5 h-5" />
                <p className="text-sm">{error}</p>
              </div>
            </div>
          )}

          {!manualMode && !error ? (
            <>
              <div className="relative bg-black rounded-lg overflow-hidden mb-4">
                <video 
                  ref={videoRef} 
                  className="w-full h-auto"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />
                
                {/* Scanning Overlay */}
                {scanning && (
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute inset-0 border-2 border-[#3210FC]">
                      <div className="absolute top-0 left-0 w-12 h-12 border-t-4 border-l-4 border-white"></div>
                      <div className="absolute top-0 right-0 w-12 h-12 border-t-4 border-r-4 border-white"></div>
                      <div className="absolute bottom-0 left-0 w-12 h-12 border-b-4 border-l-4 border-white"></div>
                      <div className="absolute bottom-0 right-0 w-12 h-12 border-b-4 border-r-4 border-white"></div>
                    </div>
                    
                    {/* Scanning line animation */}
                    <div className="absolute left-0 right-0 h-1 bg-[#3210FC] shadow-lg shadow-[#3210FC] animate-scan"></div>
                  </div>
                )}
              </div>

              <div className="bg-white/[0.05] border border-white/[0.08] rounded-lg p-4 text-center mb-4">
                <p className="text-[#727CFF] text-sm">
                  Position the QR code within the frame
                </p>
              </div>

              <Button
                variant="outline"
                onClick={() => {
                  stopCamera();
                  setManualMode(true);
                }}
                className="w-full border-white/[0.08] text-[#727CFF]"
              >
                <Keyboard className="w-4 h-4 mr-2" />
                Enter Code Manually
              </Button>
            </>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">
                  Check-In Code
                </label>
                <Input
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Enter or paste code here"
                  className="bg-white/[0.05] border-white/[0.08] text-white text-lg text-center"
                  autoFocus
                />
              </div>

              <div className="bg-white/[0.05] border border-white/[0.08] rounded-lg p-4 text-center">
                <p className="text-[#727CFF] text-sm">
                  Ask guest to show their QR code and enter the code manually
                </p>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setManualMode(false);
                    setError(null);
                    startCamera();
                  }}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  <Camera className="w-4 h-4 mr-2" />
                  Use Camera
                </Button>
                <Button
                  type="submit"
                  disabled={!manualCode.trim()}
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  Check In
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      <style jsx>{`
        @keyframes scan {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
        .animate-scan {
          animation: scan 2s ease-in-out infinite;
        }
      `}</style>
    </motion.div>
  );
}