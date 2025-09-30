// Underwater view - Carsten Nicolai inspired minimalism
let waterParticles = [];
let surfaceWaves = [];
const NUM_WATER_PARTICLES = 1200;
const NUM_SURFACE_WAVES = 80;

// Global burst control - only one wave bursts at a time
let currentBurstWave = null;
let nextBurstTime = 240; // 4 seconds at 60fps
let burstStartTime = 0;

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
}

function draw() {
  // Black background
  background(0);

  // Global burst control - trigger new burst every 8 seconds (4s fade in + 4s fade out)
  if (frameCount >= nextBurstTime) {
    currentBurstWave = int(random(NUM_SURFACE_WAVES));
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
  for (let i = 0; i < surfaceWaves.length; i++) {
    let intensity = (i === currentBurstWave) ? burstIntensity : 0;
    surfaceWaves[i].update(intensity);
    surfaceWaves[i].display();
  }

  // Draw water particles
  for (let particle of waterParticles) {
    particle.update();
    particle.display();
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
    this.phase = random(TWO_PI);
    this.baseFrequency = 0.01 + random(0.02);
    this.amplitude = random(20, 60);
    this.waveCount1 = random(0.005, 0.02);
    this.waveCount2 = random(0.02, 0.05);
    this.burstIntensity = 0;
  }

  update(intensity) {
    this.burstIntensity = intensity;

    // Update phase with normal speed regardless of burst
    this.phase += this.baseFrequency;
  }

  display() {
    push();
    noFill();

    // Interpolate between normal and bright based on intensity
    let baseAlphaMin = 80;
    let baseAlphaMax = 180;
    let brightAlphaMin = 200;
    let brightAlphaMax = 255;
    let baseWeight = 1.5;
    let brightWeight = 3;

    let alphaMin = lerp(baseAlphaMin, brightAlphaMin, this.burstIntensity);
    let alphaMax = lerp(baseAlphaMax, brightAlphaMax, this.burstIntensity);
    let weight = lerp(baseWeight, brightWeight, this.burstIntensity);

    let alpha = map(sin(this.phase), -1, 1, alphaMin, alphaMax);

    stroke(255, 255, 255, alpha);
    strokeWeight(weight);

    // Draw wavy line representing water surface distortion
    beginShape();
    for (let x = 0; x <= width; x += 5) {
      let wave1 = sin(x * this.waveCount1 + this.phase) * this.amplitude;
      let wave2 = sin(x * this.waveCount2 - this.phase * 1.5) * (this.amplitude * 0.4);
      let wave3 = sin(x * this.waveCount1 * 3 + this.phase * 2) * (this.amplitude * 0.2);
      let y = this.y + wave1 + wave2 + wave3;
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

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  // Recalculate wave positions
  for (let i = 0; i < surfaceWaves.length; i++) {
    surfaceWaves[i].y = map(i, 0, NUM_SURFACE_WAVES, 0, height);
  }
}