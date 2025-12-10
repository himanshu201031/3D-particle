import { ShapeType } from '../types';
import * as THREE from 'three';

// Helper to get random point in sphere
const randomInSphere = (radius: number) => {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  const r = Math.cbrt(Math.random()) * radius;
  const sinPhi = Math.sin(phi);
  return new THREE.Vector3(
    r * sinPhi * Math.cos(theta),
    r * sinPhi * Math.sin(theta),
    r * Math.cos(phi)
  );
};

export const generateParticles = (count: number, shape: ShapeType): Float32Array => {
  const positions = new Float32Array(count * 3);
  const tempVec = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    let x = 0, y = 0, z = 0;

    switch (shape) {
      case ShapeType.HEART: {
        // Parametric Heart
        // x = 16sin^3(t)
        // y = 13cos(t) - 5cos(2t) - 2cos(3t) - cos(4t)
        // Rotate locally and spread volume
        const t = Math.random() * Math.PI * 2;
        const r = Math.random(); // volume factor
        
        // Base 2D heart
        let hx = 16 * Math.pow(Math.sin(t), 3);
        let hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        
        // Add 3D volume
        const thickness = 2; 
        const zVar = (Math.random() - 0.5) * thickness * 2;

        x = hx * 0.15;
        y = hy * 0.15;
        z = zVar;
        break;
      }

      case ShapeType.FLOWER: {
        // Polar rose / flower
        const k = 5; // Petals
        const theta = Math.random() * Math.PI * 2;
        const radius = Math.cos(k * theta) * 2 + 1; // Vary radius
        const spread = (Math.random() - 0.5) * 0.5;
        
        x = (radius + Math.random() * 0.5) * Math.cos(theta);
        y = (radius + Math.random() * 0.5) * Math.sin(theta);
        z = (Math.random() - 0.5) * 1; 
        break;
      }

      case ShapeType.SATURN: {
        const isRing = Math.random() > 0.3; // 70% particles in ring
        if (isRing) {
           const theta = Math.random() * Math.PI * 2;
           const inner = 3; 
           const outer = 6;
           const dist = inner + Math.random() * (outer - inner);
           x = Math.cos(theta) * dist;
           z = Math.sin(theta) * dist; // flat on XZ plane
           y = (Math.random() - 0.5) * 0.2; // Thin ring
        } else {
            // Planet body
            const p = randomInSphere(2.5);
            x = p.x; y = p.y; z = p.z;
        }
        break;
      }

      case ShapeType.BUDDHA: {
        // Approximate meditating figure with stacked spheres
        const r = Math.random();
        
        if (r < 0.25) { // Head
           const p = randomInSphere(0.8);
           x = p.x; y = p.y + 2.2; z = p.z;
        } else if (r < 0.6) { // Torso
           const p = randomInSphere(1.4);
           x = p.x * 1.2; y = p.y; z = p.z * 0.8;
        } else { // Legs/Base (Wide oval)
           const p = randomInSphere(1.8);
           x = p.x * 1.5; y = (p.y * 0.6) - 1.5; z = p.z * 1.2;
        }
        break;
      }

      case ShapeType.FIREWORKS: {
        // Just a tight bundle that will explode via shader physics
        // We set initial positions to center, shader does the expansion
        const p = randomInSphere(0.2);
        x = p.x; y = p.y; z = p.z;
        break;
      }

      case ShapeType.SPHERE:
      default: {
        const p = randomInSphere(3);
        x = p.x; y = p.y; z = p.z;
        break;
      }
    }

    // Apply randomness/jitter
    positions[idx] = x;
    positions[idx + 1] = y;
    positions[idx + 2] = z;
  }

  return positions;
};
