import React, { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { ShapeType, ParticleConfig, GestureRef } from '../types';
import { generateParticles } from '../utils/geometry';

// Create a usable R3F component for the shader
const Particles = ({ 
  shape, 
  config, 
  gestureRef 
}: { 
  shape: ShapeType, 
  config: ParticleConfig, 
  gestureRef: GestureRef 
}) => {
  const meshRef = useRef<THREE.Points>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  
  // Logic Refs
  const lastPinchRef = useRef(0);
  const burstImpulseRef = useRef(0);

  // Define Shader Material inside useMemo
  const shaderMaterialArgs = useMemo(() => {
    return {
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(config.color) },
        uSize: { value: config.size },
        uPinch: { value: 0 }, // 0 = open, 1 = closed (fist)
        uSpread: { value: 1.0 }, // Expansion factor
        uMix: { value: 0 }, // Interpolation
        uBurst: { value: 0 }, // Burst impulse
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSize;
        uniform float uPinch;
        uniform float uSpread;
        uniform float uMix;
        uniform float uBurst;
        
        attribute vec3 targetPosition;
        attribute float randomness;
        
        varying float vDistance;

        // Simplex noise (simplified)
        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
        
        float snoise(vec3 v) {
          const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
          const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
          
          vec3 i  = floor(v + dot(v, C.yyy) );
          vec3 x0 = v - i + dot(i, C.xxx) ;
          
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min( g.xyz, l.zxy );
          vec3 i2 = max( g.xyz, l.zxy );
          
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          
          i = mod289(i);
          vec4 p = permute( permute( permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                  + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                  + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
                  
          float n_ = 0.142857142857;
          vec3  ns = n_ * D.wyz - D.xzx;
          
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_ );
          
          vec4 x = x_ *ns.x + ns.yyyy;
          vec4 y = y_ *ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          
          vec4 b0 = vec4( x.xy, y.xy );
          vec4 b1 = vec4( x.zw, y.zw );
          
          vec4 s0 = floor(b0)*2.0 + 1.0;
          vec4 s1 = floor(b1)*2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          
          vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
          vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
          
          vec3 p0 = vec3(a0.xy,h.x);
          vec3 p1 = vec3(a0.zw,h.y);
          vec3 p2 = vec3(a1.xy,h.z);
          vec3 p3 = vec3(a1.zw,h.w);
          
          vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;
          
          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                        dot(p2,x2), dot(p3,x3) ) );
        }

        void main() {
          // 1. Base interpolation
          vec3 pos = mix(position, targetPosition, uMix);
          
          // 2. Gesture: Pinch (Contraction)
          pos = mix(pos, pos * 0.2, uPinch * 0.9);

          // 3. Gesture: Spread (Expansion)
          float spreadFactor = 1.0 + (uSpread - 1.0) * 0.5;
          pos *= spreadFactor;
          
          // 4. Burst / Fireworks Effect
          if (uBurst > 0.01) {
            vec3 burstDir = normalize(pos + vec3(0.001, 0.001, 0.001));
            float explosionDistance = uBurst * (4.0 + randomness * 3.0);
            pos += burstDir * explosionDistance;
          }

          // 5. Noise / Aliveness
          vec3 noisePos = pos * 0.5 + uTime * 0.5;
          vec3 noiseOffset = vec3(
            snoise(noisePos + vec3(0.0, 0.0, randomness)),
            snoise(noisePos + vec3(10.0, 10.0, randomness)),
            snoise(noisePos + vec3(20.0, 20.0, randomness))
          );
          
          float excitement = max(1.0 - uPinch, min(uBurst, 1.0));
          pos += noiseOffset * 0.3 * excitement;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          
          // Size attenuation - Safe fallback
          gl_PointSize = uSize * (300.0 / -mvPosition.z);
          // Clamp point size
          gl_PointSize = clamp(gl_PointSize, 1.0, 100.0);
          
          vDistance = length(pos);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uBurst;
        varying float vDistance;
        
        void main() {
          // Circle shape
          vec2 coord = gl_PointCoord - vec2(0.5);
          float dist = length(coord);
          if (dist > 0.5) discard;
          
          float alpha = 1.0 - smoothstep(0.4, 0.5, dist);
          
          vec3 finalColor = uColor + (vDistance * 0.05);
          
          float burstFlash = smoothstep(0.0, 1.0, uBurst);
          finalColor = mix(finalColor, vec3(1.0, 1.0, 1.0), burstFlash * 0.8);

          gl_FragColor = vec4(finalColor, alpha);
        }
      `
    };
  }, []); // Static shader code
  
  // Buffers
  const { positions, randoms, targetPositions } = useMemo(() => {
    // Generate initial SPHERE
    const p = generateParticles(config.count, ShapeType.SPHERE);
    
    // Generate randomness
    const r = new Float32Array(config.count);
    for(let i=0; i<config.count; i++) r[i] = Math.random();
    
    return {
      positions: p,
      targetPositions: new Float32Array(p), // Copy for initial target
      randoms: r
    };
  }, [config.count]); 

  // Update Morph Targets
  useEffect(() => {
    if (!meshRef.current) return;
    
    // Generate new shape positions based on current prop
    const newTargets = generateParticles(config.count, shape);
    
    const geo = meshRef.current.geometry;
    
    // Safe attribute update
    if (geo.attributes.position && geo.attributes.targetPosition) {
        // Set old target as current position (start of morph)
        const posAttr = geo.attributes.position;
        const targetAttr = geo.attributes.targetPosition;
        
        (posAttr.array as Float32Array).set(targetAttr.array as Float32Array);
        posAttr.needsUpdate = true;
        
        // Set new shape as target
        (targetAttr.array as Float32Array).set(newTargets);
        targetAttr.needsUpdate = true;

        // Reset mix uniform to 0 and animate to 1
        if (shaderRef.current) {
            shaderRef.current.uniforms.uMix.value = 0;
        }
    }
  }, [shape, config.count]); 

  useFrame((state, delta) => {
    if (!shaderRef.current || !meshRef.current) return;

    // Cap delta for stability
    const safeDelta = Math.min(delta, 0.05) || 0.016;

    // 1. Animate Morphing
    if (shaderRef.current.uniforms.uMix.value < 1) {
        shaderRef.current.uniforms.uMix.value += safeDelta * 2.0; 
        if (shaderRef.current.uniforms.uMix.value > 1) shaderRef.current.uniforms.uMix.value = 1;
    }

    // 2. Logic Update
    const { pinchStrength, handsDistance, hasHands } = gestureRef.current;
    
    // Detect Burst
    const pinchDelta = pinchStrength - lastPinchRef.current;
    const pinchVelocity = pinchDelta / safeDelta; 
    lastPinchRef.current = pinchStrength;

    if (pinchVelocity > 3.0) {
        burstImpulseRef.current = 2.5;
    }
    burstImpulseRef.current = THREE.MathUtils.lerp(burstImpulseRef.current, 0, safeDelta * 2.5);

    // Smooth uniforms
    const smoothing = 0.1;
    const targetPinch = hasHands ? pinchStrength : 0;
    const targetSpread = hasHands ? THREE.MathUtils.mapLinear(handsDistance, 0, 1, 0.5, 2.5) : 1.0;

    const u = shaderRef.current.uniforms;
    u.uTime.value += safeDelta;
    u.uColor.value.set(config.color);
    u.uSize.value = config.size;
    
    u.uPinch.value = THREE.MathUtils.lerp(u.uPinch.value, targetPinch, smoothing);
    u.uSpread.value = THREE.MathUtils.lerp(u.uSpread.value, targetSpread, smoothing);
    u.uBurst.value = burstImpulseRef.current;

    // Rotate
    meshRef.current.rotation.y += safeDelta * 0.05;
  });

  return (
    <points ref={meshRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
            attach="attributes-targetPosition"
            count={targetPositions.length / 3}
            array={targetPositions}
            itemSize={3}
        />
        <bufferAttribute
          attach="attributes-randomness"
          count={randoms.length}
          array={randoms}
          itemSize={1}
        />
      </bufferGeometry>
      <shaderMaterial
        ref={shaderRef}
        attach="material"
        args={[shaderMaterialArgs]}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

interface VisualizerProps {
  shape: ShapeType;
  config: ParticleConfig;
  gestureRef: GestureRef;
}

export const Visualizer: React.FC<VisualizerProps> = (props) => {
  return (
    <div className="w-full h-full absolute top-0 left-0 -z-10 bg-black">
      <Canvas dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[0, 0, 8]} fov={60} />
        <Particles {...props} />
        <OrbitControls 
          enableZoom={false} 
          enablePan={false} 
          autoRotate 
          autoRotateSpeed={0.5} 
        />
      </Canvas>
    </div>
  );
};