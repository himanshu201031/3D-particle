import React from 'react';
import { ShapeType, ParticleConfig } from '../types';

interface UIProps {
  currentShape: ShapeType;
  setShape: (s: ShapeType) => void;
  config: ParticleConfig;
  setConfig: React.Dispatch<React.SetStateAction<ParticleConfig>>;
  cameraEnabled: boolean;
  setCameraEnabled: (b: boolean) => void;
  loading: boolean;
  error: string | null;
}

export const UI: React.FC<UIProps> = ({
  currentShape,
  setShape,
  config,
  setConfig,
  cameraEnabled,
  setCameraEnabled,
  loading,
  error
}) => {
  const shapes = Object.values(ShapeType);

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfig(prev => ({ ...prev, color: e.target.value }));
  };

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none p-4 md:p-8 flex flex-col justify-between z-10">
      
      {/* Header */}
      <div className="pointer-events-auto flex items-start justify-between">
        <div>
            <h1 className="text-2xl md:text-4xl font-light tracking-tight text-white drop-shadow-lg">
            ZenParticles<span className="font-bold text-cyan-400">3D</span>
            </h1>
            <p className="text-white/60 text-xs md:text-sm mt-1 max-w-xs">
            Open hands to expand. Close hands to contract.
            </p>
        </div>
        
        {/* Camera Toggle */}
        <button 
          onClick={() => setCameraEnabled(!cameraEnabled)}
          className={`px-4 py-2 rounded-full text-sm font-semibold transition-all backdrop-blur-md border border-white/10 ${
            cameraEnabled 
              ? 'bg-red-500/80 hover:bg-red-600 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)]' 
              : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
        >
          {cameraEnabled ? 'Stop Camera' : 'Start Camera'}
        </button>
      </div>

      {/* Loading / Error States */}
      {(loading || error) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-auto">
            <div className="bg-black/80 backdrop-blur-md p-6 rounded-2xl border border-white/10 text-center max-w-sm">
                {loading && (
                    <div className="flex flex-col items-center gap-2">
                        <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-white">Initializing AI Vision...</p>
                    </div>
                )}
                {error && (
                    <div className="text-red-400">
                        <p className="font-bold mb-2">Error</p>
                        <p className="text-sm">{error}</p>
                        <button onClick={() => window.location.reload()} className="mt-4 px-4 py-1 bg-white/10 rounded hover:bg-white/20 text-sm text-white">Retry</button>
                    </div>
                )}
            </div>
        </div>
      )}

      {/* Footer / Controls */}
      <div className="pointer-events-auto self-center md:self-auto w-full md:w-auto flex flex-col gap-4">
        
        {/* Shape Selector */}
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
            {shapes.map((shape) => (
                <button
                    key={shape}
                    onClick={() => setShape(shape)}
                    className={`px-4 py-2 rounded-xl text-xs md:text-sm font-medium transition-all backdrop-blur-md border ${
                        currentShape === shape
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                        : 'bg-black/40 border-white/10 text-white/70 hover:bg-white/10'
                    }`}
                >
                    {shape}
                </button>
            ))}
        </div>

        {/* Sliders Panel */}
        <div className="bg-black/60 backdrop-blur-lg border border-white/10 rounded-2xl p-4 w-full md:w-80 shadow-2xl">
            <div className="space-y-4">
                
                {/* Color */}
                <div className="flex items-center justify-between">
                    <label className="text-xs text-white/70 uppercase tracking-wider">Color</label>
                    <input 
                        type="color" 
                        value={config.color} 
                        onChange={handleColorChange}
                        className="w-8 h-8 rounded-full border-none cursor-pointer bg-transparent"
                    />
                </div>

                {/* Particle Size */}
                <div>
                    <div className="flex justify-between mb-1">
                        <label className="text-xs text-white/70 uppercase tracking-wider">Size</label>
                        <span className="text-xs text-white/40">{config.size.toFixed(1)}</span>
                    </div>
                    <input 
                        type="range" 
                        min="0.1" 
                        max="3.0" 
                        step="0.1"
                        value={config.size}
                        onChange={(e) => setConfig(p => ({...p, size: parseFloat(e.target.value)}))}
                        className="w-full h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                    />
                </div>

                {/* Particle Count (Note: Requires regen, handled in parent) */}
                <div>
                    <div className="flex justify-between mb-1">
                        <label className="text-xs text-white/70 uppercase tracking-wider">Density</label>
                        <span className="text-xs text-white/40">{config.count}</span>
                    </div>
                    <input 
                        type="range" 
                        min="1000" 
                        max="10000" 
                        step="1000"
                        value={config.count}
                        onChange={(e) => setConfig(p => ({...p, count: parseInt(e.target.value)}))}
                        className="w-full h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                    />
                </div>

            </div>
        </div>
      </div>
    </div>
  );
};
