import React, { useState, useRef, useEffect } from 'react';
import { Visualizer } from './components/Visualizer';
import { HandTracker } from './components/HandTracker';
import { UI } from './components/UI';
import { ShapeType, ParticleConfig, GestureRef } from './types';

function App() {
  const [shape, setShape] = useState<ShapeType>(ShapeType.HEART);
  const [config, setConfig] = useState<ParticleConfig>({
    count: 5000,
    size: 1.2,
    noiseStrength: 0.5,
    color: '#00ffff'
  });
  
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mutable ref for high-frequency gesture data (avoids React re-renders)
  const gestureRef = useRef<GestureRef['current']>({
    hasHands: false,
    pinchStrength: 0,
    handsDistance: 0.5,
    centerX: 0,
    centerY: 0
  });

  // Basic fallback: Mouse interaction simulation if camera is off
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (cameraEnabled) return; // Ignore mouse if camera is on
      
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;
      
      // Simulate "distance" based on mouse X (spread)
      // Simulate "pinch" based on mouse Y (clench at bottom)
      gestureRef.current = {
        hasHands: true,
        pinchStrength: Math.max(0, -y), // Bottom of screen = closed
        handsDistance: (x + 1) / 2, // Left to right = close to far
        centerX: 0, 
        centerY: 0
      };
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [cameraEnabled]);

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden">
      
      {/* 3D Scene */}
      <Visualizer 
        shape={shape} 
        config={config} 
        gestureRef={gestureRef} 
      />

      {/* Logic Layer */}
      <HandTracker 
        enabled={cameraEnabled} 
        gestureRef={gestureRef}
        onCameraReady={() => setCameraReady(true)}
        onCameraError={(err) => {
            console.error("App Camera Error:", err);
            // Show error in UI
            setError(err);
        }}
      />

      {/* UI Overlay */}
      <UI 
        currentShape={shape} 
        setShape={setShape} 
        config={config} 
        setConfig={setConfig}
        cameraEnabled={cameraEnabled}
        setCameraEnabled={(val) => {
            setCameraEnabled(val);
            if(val) {
                setError(null); 
                setCameraReady(false);
            }
        }}
        loading={cameraEnabled && !cameraReady && !error}
        error={error}
      />
    </div>
  );
}

export default App;