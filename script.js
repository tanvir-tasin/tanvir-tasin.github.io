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

const count = particleCount * 2; // One straight segment per drop
const positions = new Float32Array(count * 3);
const speeds = new Float32Array(count);
const lengths = new Float32Array(count);
const opacities = new Float32Array(count);
const vertexTypes = new Float32Array(count);
const tints = new Float32Array(count);
const tips = [];

const spreadX = 400; // How wide the effect spans
const spreadY = 300; // How tall the looping area is
const spreadZ = 50;  // Depth for 3D parallax effect

for (let i = 0; i < particleCount; i++) {
    const x = (Math.random() - 0.5) * spreadX;
    const y = Math.random() * spreadY;
    const z = (Math.random() - 0.5) * spreadZ;

    // Foreground drops fall faster and leave longer trails.
    const depth = z / spreadZ + 0.5;
    const speed = 30 + 27 * depth + Math.random() * 23;
    const length = 10 + 17 * depth + Math.random() * 23;
    const opacity = Math.random() * 0.3 + 0.1; // Base brightness

    // A minority of streaks carry the crimson accent, so it reads as
    // an occasional ember rather than a second color layer
    const tint = Math.random() < 0.18 ? Math.random() * 0.55 + 0.45 : 0.0;

    const start = i * 2;
    for (let j = 0; j < 2; j++) {
        const k = start + j;
        positions.set([x, y, z], k * 3);
        speeds[k] = speed;
        lengths[k] = length;
        opacities[k] = opacity;
        vertexTypes[k] = j;
        tints[k] = tint;
    }
    tips.push(start + 1);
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
        uPixelRatio: { value: renderer.getPixelRatio() },
        uTime: { value: 0.0 },
        uHeight: { value: spreadY },
        uDepth: { value: spreadZ },
        uFade: { value: 1.0 } // Dims the field as the hero scrolls away
    },
    vertexShader: `
        uniform float uPixelRatio;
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

            currentY += aLength * (1.0 - aVertexType);
            vec3 point = vec3(position.x, currentY, position.z);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);

            float shimmer = 0.95 + 0.12 * sin(2.2 * uTime + position.x);
            vAlpha = aOpacity * depthGain * edge * shimmer * aVertexType;
            vTint = aTint;
            #ifdef DROP_GLOW
                gl_PointSize = uPixelRatio * mix(3.0, 10.0, depth * depth);
            #endif
        }
    `,
    fragmentShader: `
        uniform float uFade;

        varying float vAlpha;
        varying float vTint;

        void main() {
            // Most streaks stay pure white; the tinted minority warms toward crimson
            vec3 color = mix(vec3(1.0), vec3(1.0, 0.42, 0.52), vTint);

            float alpha = vAlpha * uFade;
            #ifdef DROP_GLOW
                vec2 uv = gl_PointCoord * 2.0 - 1.0;
                float r2 = dot(uv, uv);
                alpha *= 1.5 * exp(-32.0 * r2) + 0.36 * exp(-4.5 * r2);
            #endif
            gl_FragColor = vec4(color, alpha);
        }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending // This creates the glowing light overlap effect
});

// Create the line segments and add to scene
const lines = new THREE.LineSegments(geometry, material);
scene.add(lines);

// Draw a soft halo only at the leading vertex of each streak. Share the
// position buffers and clock so the lights stay attached during parallax.
const heads = new THREE.BufferGeometry();
for (const [name, attribute] of Object.entries(geometry.attributes)) {
    heads.setAttribute(name, attribute);
}
heads.setIndex(tips);
const glow = material.clone();
glow.uniforms = material.uniforms;
glow.defines = { DROP_GLOW: 1 };
lines.add(new THREE.Points(heads, glow));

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

    // Tilt the entire rain layer, easing back to vertical on pointer exit.
    const ease = 1 - Math.exp(-5 * delta);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    lines.rotation.z = pointer.x * 0.12;
    lines.rotation.x = pointer.y * 0.045;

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
    function release() {
        pointer.tx = pointer.ty = 0;
    }
    document.documentElement.addEventListener('pointerleave', release);
    window.addEventListener('blur', release);
    window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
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
