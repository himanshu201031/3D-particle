export enum ShapeType {
  SPHERE = 'SPHERE',
  HEART = 'HEART',
  FLOWER = 'FLOWER',
  SATURN = 'SATURN',
  BUDDHA = 'BUDDHA',
  FIREWORKS = 'FIREWORKS'
}

export interface ParticleConfig {
  count: number;
  size: number;
  noiseStrength: number;
  color: string;
}

export interface GestureData {
  hasHands: boolean;
  pinchStrength: number; // 0 (open) to 1 (closed)
  handsDistance: number; // Normalized 0 to 1
  centerX: number; // -1 to 1
  centerY: number; // -1 to 1
}

export type GestureRef = {
  current: GestureData;
};
