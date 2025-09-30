// Underwater view - Carsten Nicolai inspired minimalism
let waterParticles = [];
let surfaceWaves = [];
const NUM_WATER_PARTICLES = 1200;
const NUM_SURFACE_WAVES = 80;

// Global burst control - only one wave bursts at a time
let currentBurstWave = null;
let nextBurstTime = 240; // 4 seconds at 60fps
let burstStartTime = 0;

// Global flow for wave correlation
let globalPhase = 0;

// Invisible interference objects
let interferenceObjects = [];

function setup() {
  createCanvas(windowWidth, windowHeight);

  // Initialize water particles
  for (let i = 0; i < NUM_WATER_PARTICLES; i++) {
    waterParticles.push(new WaterParticle());
  }

  // Initialize surface wave lines
  for (let i = 0; i < NUM_SURFACE_WAVES; i++) {
    surfaceWaves.push(new SurfaceWave(i));
  }

  // Sort waves by depth (far to near) for proper layering
  surfaceWaves.sort((a, b) => a.depthLayer - b.depthLayer);

  // Initialize invisible interference objects (5-10 objects)
  let numInterference = int(random(5, 10));
  for (let i = 0; i < numInterference; i++) {
    interferenceObjects.push(new InterferenceObject());
  }
}

function draw() {
  // Black background
  background(0);

  // Update global flow phase
  globalPhase += 0.005;

  // Update interference objects
  for (let obj of interferenceObjects) {
    obj.update();
  }

  // Global burst control - trigger new burst every 8 seconds (4s fade in + 4s fade out)
  if (frameCount >= nextBurstTime) {
    currentBurstWave = surfaceWaves[int(random(NUM_SURFACE_WAVES))];
    burstStartTime = frameCount;
    nextBurstTime = frameCount + 480; // Next burst in 8 seconds
  }

  // Calculate burst intensity (0 to 1)
  let burstIntensity = 0;
  if (currentBurstWave !== null) {
    let elapsed = frameCount - burstStartTime;
    if (elapsed < 240) {
      // Fade in over 4 seconds
      burstIntensity = elapsed / 240;
    } else if (elapsed < 480) {
      // Fade out over 4 seconds
      burstIntensity = (480 - elapsed) / 240;
    } else {
      currentBurstWave = null;
      burstIntensity = 0;
    }
  }

  // Draw surface wave distortions
  for (let wave of surfaceWaves) {
    let intensity = (wave === currentBurstWave) ? burstIntensity : 0;
    wave.update(intensity, interferenceObjects);
    wave.display();
  }

  // Draw subtle grid overlay
  drawGrid();
}

function drawGrid() {
  push();
  stroke(255, 255, 255, 8);
  strokeWeight(0.5);

  let gridSize = 50;

  // Vertical lines
  for (let x = 0; x < width; x += gridSize) {
    line(x, 0, x, height);
  }

  // Horizontal lines
  for (let y = 0; y < height; y += gridSize) {
    line(0, y, width, y);
  }

  pop();
}

// Water particle floating in the pool
class WaterParticle {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = random(width);
    this.y = random(height);
    this.size = random(0.3, 1.5);
    this.noiseOffsetX = random(1000);
    this.noiseOffsetY = random(1000);
    this.alpha = random(30, 80);
  }

  update() {
    // Use Perlin noise for organic flow
    let noiseScale = 0.003;
    let time = frameCount * 0.01;

    let nx = noise(this.x * noiseScale, this.y * noiseScale, time + this.noiseOffsetX);
    let ny = noise(this.x * noiseScale + 1000, this.y * noiseScale, time + this.noiseOffsetY);

    // Slower, more gentle movement
    this.x += (nx - 0.5) * 0.5;
    this.y += (ny - 0.5) * 0.5;

    // Wrap around
    if (this.x < 0) this.x = width;
    if (this.x > width) this.x = 0;
    if (this.y < 0) this.y = height;
    if (this.y > height) this.y = 0;
  }

  display() {
    push();
    noStroke();
    fill(255, 255, 255, this.alpha);
    circle(this.x, this.y, this.size);
    pop();
  }
}

// Water surface wave distortion (looking up from underwater)
class SurfaceWave {
  constructor(index) {
    this.index = index;
    this.y = map(index, 0, NUM_SURFACE_WAVES, 0, height);
    this.phaseOffset = random(TWO_PI);
    this.baseFrequency = 0.01 + random(0.02);
    this.amplitude = random(10, 30);
    this.waveCount1 = random(0.003, 0.01);
    this.waveCount2 = random(0.01, 0.025);
    this.burstIntensity = 0;

    // Random depth layer (0 = far/dim, 1 = near/bright)
    this.depthLayer = random();

    // Correlation factor - how much this wave follows global flow
    this.correlationFactor = random(0.6, 0.9);
  }

  update(intensity, interferenceObjects) {
    this.burstIntensity = intensity;

    // Update individual phase offset
    this.phaseOffset += this.baseFrequency;

    // Calculate interference influence
    this.interferenceInfluence = 0;
    for (let obj of interferenceObjects) {
      let distance = abs(this.y - obj.y);
      if (distance < obj.radius) {
        let influence = map(distance, 0, obj.radius, 1, 0);
        this.interferenceInfluence += influence * obj.strength;
      }
    }
  }

  display() {
    push();

    // Use additive blending so overlapping waves add brightness
    blendMode(ADD);

    noFill();

    // Calculate depth-based brightness (far = dim, near = bright)
    let depthFactor = map(this.depthLayer, 0, 1, 0.3, 1.0);

    // Base alpha values adjusted by depth (lower values for additive blending)
    let baseAlphaMin = 30 * depthFactor;
    let baseAlphaMax = 60 * depthFactor;
    let brightAlphaMin = 80 * depthFactor;
    let brightAlphaMax = 150 * depthFactor;

    // Weight also affected by depth
    let baseWeight = 1.5 * depthFactor;
    let brightWeight = 3 * depthFactor;

    // Interpolate between normal and bright based on burst intensity
    let alphaMin = lerp(baseAlphaMin, brightAlphaMin, this.burstIntensity);
    let alphaMax = lerp(baseAlphaMax, brightAlphaMax, this.burstIntensity);
    let weight = lerp(baseWeight, brightWeight, this.burstIntensity);

    let currentPhase = globalPhase * this.correlationFactor + this.phaseOffset * (1 - this.correlationFactor);
    let alpha = map(sin(currentPhase), -1, 1, alphaMin, alphaMax);

    stroke(255, 255, 255, alpha);
    strokeWeight(weight);

    // Draw wavy line representing water surface distortion
    beginShape();
    for (let x = 0; x <= width; x += 5) {
      // Mix global phase with individual offset for correlation
      let phase = globalPhase * this.correlationFactor + this.phaseOffset * (1 - this.correlationFactor);

      // Add interference distortion (more subtle)
      let interferenceOffset = this.interferenceInfluence * sin(x * 0.02 + phase * 2) * 5;

      let wave1 = sin(x * this.waveCount1 + phase) * this.amplitude;
      let wave2 = sin(x * this.waveCount2 - phase * 1.5) * (this.amplitude * 0.4);
      let wave3 = sin(x * this.waveCount1 * 3 + phase * 2) * (this.amplitude * 0.2);
      let y = this.y + wave1 + wave2 + wave3 + interferenceOffset;
      vertex(x, y);
    }
    endShape();

    pop();
  }
}

function mousePressed() {
  // Create ripple effect in water
  for (let i = 0; i < 50; i++) {
    let p = new WaterParticle();
    p.x = mouseX + randomGaussian(0, 30);
    p.y = mouseY + randomGaussian(0, 30);
    waterParticles.push(p);
  }

  // Limit total particles
  if (waterParticles.length > NUM_WATER_PARTICLES * 2) {
    waterParticles.splice(0, waterParticles.length - NUM_WATER_PARTICLES);
  }
}

// Invisible interference object that affects waves
class InterferenceObject {
  constructor() {
    this.y = random(height);
    this.vy = random(-0.3, 0.3);
    this.radius = random(150, 400);
    this.strength = random(0.2, 0.4);
    this.phaseSpeed = random(-0.02, 0.02);
  }

  update() {
    this.y += this.vy;

    // Wrap around screen
    if (this.y < -this.radius) {
      this.y = height + this.radius;
    } else if (this.y > height + this.radius) {
      this.y = -this.radius;
    }
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  // Recalculate wave positions
  for (let i = 0; i < surfaceWaves.length; i++) {
    surfaceWaves[i].y = map(i, 0, NUM_SURFACE_WAVES, 0, height);
  }
}