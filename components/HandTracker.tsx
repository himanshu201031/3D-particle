import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { GestureRef } from '../types';

interface HandTrackerProps {
  gestureRef: GestureRef;
  enabled: boolean;
  onCameraReady?: () => void;
  onCameraError?: (err: string) => void;
}

export const HandTracker: React.FC<HandTrackerProps> = ({ 
  gestureRef, 
  enabled,
  onCameraReady,
  onCameraError 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>();
  const activeStreamRef = useRef<MediaStream | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  // Initialize MediaPipe HandLandmarker
  useEffect(() => {
    let mounted = true;
    const initLandmarker = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
        );
        
        if (!mounted) return;

        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 2
        });
        
        if (mounted) {
            landmarkerRef.current = landmarker;
            setIsReady(true);
        }
      } catch (e) {
        console.error("Failed to load hand tracker:", e);
        if (mounted && onCameraError) onCameraError("Failed to load AI model. Please check connection.");
      }
    };

    if (enabled && !landmarkerRef.current) {
        initLandmarker();
    }
    
    return () => { mounted = false; };
  }, [enabled, onCameraError]);

  // Start Webcam
  useEffect(() => {
    let mounted = true;

    const startCamera = async () => {
      if (!enabled || !isReady || !videoRef.current) return;

      // Stop any existing stream first
      if (activeStreamRef.current) {
          activeStreamRef.current.getTracks().forEach(track => track.stop());
          activeStreamRef.current = null;
      }

      try {
        let stream: MediaStream;
        
        try {
            stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 },
                    frameRate: { ideal: 30 }
                } 
            });
        } catch (e) {
            console.warn("Ideal constraints failed, fallback to basic.");
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        
        if (!mounted) {
            stream.getTracks().forEach(track => track.stop());
            return;
        }

        activeStreamRef.current = stream;

        if (videoRef.current) {
            const video = videoRef.current;
            video.srcObject = stream;
            
            // Wait for metadata to load before playing
            video.onloadedmetadata = async () => {
                if (!mounted) return;
                try {
                    await video.play();
                    if (onCameraReady) onCameraReady();
                    
                    // Reset timestamp
                    lastVideoTimeRef.current = -1;
                    
                    // Start loop
                    if (requestRef.current) cancelAnimationFrame(requestRef.current);
                    predictWebcam();
                } catch(e) {
                    console.error("Video play failed:", e);
                }
            };
        }
      } catch (err) {
        console.error("Camera startup error:", err);
        let msg = "Camera access error.";
        if (err instanceof DOMException) {
             if (err.name === "NotReadableError") msg = "Camera in use by another app.";
             else if (err.name === "NotAllowedError") msg = "Camera permission denied.";
        }
        if (mounted && onCameraError) onCameraError(msg);
      }
    };

    if (enabled && isReady) {
        startCamera();
    }

    return () => {
       mounted = false;
       if (activeStreamRef.current) {
         activeStreamRef.current.getTracks().forEach(track => track.stop());
         activeStreamRef.current = null;
       }
       if (videoRef.current) {
           videoRef.current.srcObject = null;
       }
       if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [enabled, isReady]);


  const predictWebcam = () => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    const canvas = canvasRef.current;

    if (!video || !landmarker || !video.videoWidth) {
        requestRef.current = requestAnimationFrame(predictWebcam);
        return;
    }

    // Match canvas size to video
    if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
    }

    if (video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;
        
        try {
            const startTimeMs = performance.now();
            const results = landmarker.detectForVideo(video, startTimeMs);

            const ctx = canvas?.getContext('2d');
            if (ctx && canvas) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                // Draw in the mirrored space
                ctx.save();
                ctx.scale(-1, 1);
                ctx.translate(-canvas.width, 0);
            }

            if (results.landmarks && results.landmarks.length > 0) {
                
                let totalPinch = 0;
                let handCount = results.landmarks.length;
                let centerX = 0;
                let centerY = 0;

                results.landmarks.forEach((landmarks) => {
                    // Draw Skeleton
                    if (ctx) {
                        ctx.fillStyle = "#22d3ee"; // Cyan
                        for (const p of landmarks) {
                            ctx.beginPath();
                            ctx.arc(p.x * canvas!.width, p.y * canvas!.height, 3, 0, 2 * Math.PI);
                            ctx.fill();
                        }
                    }

                    const thumbTip = landmarks[4];
                    const indexTip = landmarks[8];
                    const wrist = landmarks[0];

                    const dist = Math.sqrt(
                        Math.pow(thumbTip.x - indexTip.x, 2) + 
                        Math.pow(thumbTip.y - indexTip.y, 2)
                    );
                    
                    // Map distance to 0-1 pinch (0.02 is closed, 0.15 is open)
                    const pinch = Math.max(0, Math.min(1, 1 - (dist / 0.12)));
                    totalPinch += pinch;

                    centerX += wrist.x;
                    centerY += wrist.y;
                });

                let handsDist = 0.5; 
                if (handCount === 2) {
                    const h1 = results.landmarks[0][0]; 
                    const h2 = results.landmarks[1][0]; 
                    const d = Math.sqrt(Math.pow(h1.x - h2.x, 2) + Math.pow(h1.y - h2.y, 2));
                    handsDist = d; 
                }

                gestureRef.current = {
                    hasHands: true,
                    pinchStrength: totalPinch / handCount,
                    handsDistance: handsDist,
                    centerX: (centerX / handCount - 0.5) * 2,
                    centerY: (centerY / handCount - 0.5) * -2 
                };

                if (ctx) ctx.restore();

            } else {
                gestureRef.current.hasHands = false;
                if (ctx) ctx.restore();
            }
        } catch (e) {
            // Ignore frame errors
        }
    }

    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  return (
    <div className={`fixed bottom-4 right-4 w-48 h-36 rounded-2xl overflow-hidden border border-white/20 bg-black/80 shadow-2xl transition-all duration-500 z-50 ${enabled ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}>
      
      {/* Video Feed */}
      <video 
        ref={videoRef} 
        autoPlay
        playsInline 
        muted 
        className="absolute top-0 left-0 w-full h-full object-cover transform scale-x-[-1]" 
      />
      
      {/* Skeleton Overlay */}
      <canvas 
        ref={canvasRef}
        className="absolute top-0 left-0 w-full h-full object-cover pointer-events-none"
      />

      <div className="absolute top-2 left-2 text-[10px] uppercase font-bold tracking-wider text-white/70 bg-black/60 px-2 py-0.5 rounded backdrop-blur-sm border border-white/10 z-20">
        Camera Input
      </div>
    </div>
  );
};