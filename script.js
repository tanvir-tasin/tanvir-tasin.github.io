import * as THREE from 'https://cdn.skypack.dev/three@0.136.0';

const container = document.getElementById('canvas-container');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1. Scene Setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
camera.position.z = 120; // Pull camera back to see the spread

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(container.clientWidth, container.clientHeight);
// Cap the pixel ratio — 1500 line segments at 3x on a phone is wasted work
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// 2. Geometry Setup (Creating vertices for lines)
const particleCount = 1500; // Total number of light streaks
const geometry = new THREE.BufferGeometry();

// We need 2 vertices per line (start and end) -> x, y, z
const positions = new Float32Array(particleCount * 2 * 3);
const speeds = new Float32Array(particleCount * 2);
const lengths = new Float32Array(particleCount * 2);
const opacities = new Float32Array(particleCount * 2);
const vertexTypes = new Float32Array(particleCount * 2); // 0 = trail top, 1 = solid bottom
const tints = new Float32Array(particleCount * 2);       // 0 = white, 1 = warm crimson

const spreadX = 400; // How wide the effect spans
const spreadY = 300; // How tall the looping area is
const spreadZ = 50;  // Depth for 3D parallax effect

for (let i = 0; i < particleCount; i++) {
    const x = (Math.random() - 0.5) * spreadX;
    const y = Math.random() * spreadY;
    const z = (Math.random() - 0.5) * spreadZ;

    const speed = Math.random() * 50 + 30; // Animation speed
    const length = Math.random() * 40 + 10; // Length of the trail
    const opacity = Math.random() * 0.3 + 0.1; // Base brightness

    // A minority of streaks carry the crimson accent, so it reads as
    // an occasional ember rather than a second color layer
    const tint = Math.random() < 0.18 ? Math.random() * 0.55 + 0.45 : 0.0;

    const index = i * 2;

    // Top Vertex (The fading trail)
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
    speeds[index] = speed;
    lengths[index] = length;
    opacities[index] = opacity;
    vertexTypes[index] = 0.0;
    tints[index] = tint;

    // Bottom Vertex (The bright leading edge)
    positions[(index + 1) * 3] = x;
    positions[(index + 1) * 3 + 1] = y;
    positions[(index + 1) * 3 + 2] = z;
    speeds[index + 1] = speed;
    lengths[index + 1] = length;
    opacities[index + 1] = opacity;
    vertexTypes[index + 1] = 1.0;
    tints[index + 1] = tint;
}

// Bind data to the geometry
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
geometry.setAttribute('aLength', new THREE.BufferAttribute(lengths, 1));
geometry.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));
geometry.setAttribute('aVertexType', new THREE.BufferAttribute(vertexTypes, 1));
geometry.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

// 3. Custom GLSL Shaders
const material = new THREE.ShaderMaterial({
    uniforms: {
        uTime: { value: 0.0 },
        uHeight: { value: spreadY },
        uDepth: { value: spreadZ },
        uFade: { value: 1.0 } // Dims the field as the hero scrolls away
    },
    vertexShader: `
        uniform float uTime;
        uniform float uHeight;
        uniform float uDepth;

        attribute float aSpeed;
        attribute float aLength;
        attribute float aOpacity;
        attribute float aVertexType;
        attribute float aTint;

        varying float vAlpha;
        varying float vTint;

        void main() {
            // Calculate downward motion with wrapping modulo
            float yOffset = mod(position.y - (uTime * aSpeed), uHeight);

            // Re-center coordinates so they fall across the camera view
            float currentY = yOffset - (uHeight / 2.0);

            // Streaks nearer the camera read brighter, which is what sells the depth
            float depth = (position.z / uDepth) + 0.5;   // 0.0 far .. 1.0 near
            float depthGain = mix(0.55, 1.25, depth);

            // Fade each streak in and out at the wrap points so lines never
            // pop into existence at the top or clip out at the bottom.
            // t = 0.0 at the bottom of the field, 1.0 at the top.
            float t = yOffset / uHeight;
            float edge = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.88, 1.0, t));

            // Apply length to the top vertex to stretch the line
            if (aVertexType == 0.0) {
                currentY += aLength;
                vAlpha = 0.0; // Completely transparent at the tail
            } else {
                vAlpha = aOpacity * depthGain * edge; // Solid at the leading edge
            }

            vTint = aTint;

            vec3 newPosition = vec3(position.x, currentY, position.z);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uFade;

        varying float vAlpha;
        varying float vTint;

        void main() {
            // Most streaks stay pure white; the tinted minority warms toward crimson
            vec3 color = mix(vec3(1.0), vec3(1.0, 0.42, 0.52), vTint);

            // Render the line color with the interpolated alpha gradient
            gl_FragColor = vec4(color, vAlpha * uFade);
        }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending // This creates the glowing light overlap effect
});

// Create the line segments and add to scene
const lines = new THREE.LineSegments(geometry, material);
scene.add(lines);

// 4. Animation Loop
const clock = new THREE.Clock();

// Accumulate time by delta rather than reading elapsed time directly, so
// pausing the loop offscreen doesn't jump the field forward on resume
let elapsed = 0;

// Pointer parallax, eased toward the target each frame
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

let heroVisible = true;
let frameId = null;

function render() {
    const delta = Math.min(clock.getDelta(), 0.05); // Clamp after a tab switch
    elapsed += delta;

    // Pass the elapsed time to the GPU shader
    material.uniforms.uTime.value = elapsed;

    // Ease the pointer, then tilt the field toward it
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    // Subtle slow rotation for depth, offset by the pointer tilt
    lines.rotation.y = Math.sin(elapsed * 0.1) * 0.05 + pointer.x * 0.08;
    lines.rotation.x = pointer.y * 0.04;

    // Dim the field as the hero leaves the viewport
    const heroHeight = container.clientHeight || 1;
    const scrolled = Math.min(1, Math.max(0, window.scrollY / heroHeight));
    material.uniforms.uFade.value = 1.0 - scrolled * 0.85;

    renderer.render(scene, camera);
}

function animate() {
    frameId = requestAnimationFrame(animate);
    render();
}

function start() {
    if (frameId === null) {
        clock.getDelta(); // Discard the gap accumulated while paused
        animate();
    }
}

function stop() {
    if (frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
    }
}

if (prefersReducedMotion) {
    // Draw the field once and leave it still
    renderer.render(scene, camera);
} else {
    start();

    // Only run the loop while the hero is actually on screen
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
            (entries) => {
                heroVisible = entries[0].isIntersecting;
                heroVisible ? start() : stop();
            },
            { threshold: 0 }
        );
        observer.observe(container);
    }

    // And pause when the tab is hidden
    document.addEventListener('visibilitychange', () => {
        document.hidden || !heroVisible ? stop() : start();
    });

    // Pointer parallax — normalized to -1..1 across the viewport
    window.addEventListener('pointermove', (e) => {
        pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
}

// 5. Handle Window Resize
let resizeTimer = null;

window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;

        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);

        if (prefersReducedMotion) renderer.render(scene, camera);
    }, 120);
});
