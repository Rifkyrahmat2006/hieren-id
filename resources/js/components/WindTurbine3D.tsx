import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Box3, Group, Vector3, MeshStandardMaterial } from 'three';

// Model path: three levels up from `resources/js/components` -> project `hieren-id` root
const windModelUrl = new URL('../../../3D-wind.glb', import.meta.url).href;

function TurbineModel({ rpm = 2 }: { rpm?: number }) {
    const group = useRef<Group | null>(null);
    const gltf = useLoader(GLTFLoader, windModelUrl);

    // normalize & center model
    useEffect(() => {
        if (!gltf || !gltf.scene) return;

        const bounds = new Box3().setFromObject(gltf.scene as any);
        const size = new Vector3();
        bounds.getSize(size);
        const largest = Math.max(size.x, size.y, size.z) || 1;
        const target = 2.2;
        const s = target / largest;
        gltf.scene.scale.setScalar(s);

        const center = new Vector3();
        bounds.getCenter(center);
        gltf.scene.position.sub(center.multiplyScalar(s));

        // enable shadows on meshes
        gltf.scene.traverse((obj: any) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = false;
                // ensure a standard material to receive lights well
                if (!obj.material) obj.material = new MeshStandardMaterial();
            }
        });
    }, [gltf]);

    // rotation using useFrame for smooth continuous motion
    // We'll support temporary scroll-driven speed/direction overrides (3x faster)
    const baseRPM = rpm;
    // Flip default sign if model appears reversed; negative makes it rotate opposite
    const defaultSign = -1; // invert to match expected visual direction
    const defaultSignedRPM = baseRPM * defaultSign;

    const targetSignedRPM = useRef<number>(defaultSignedRPM);
    const currentSignedRPM = useRef<number>(defaultSignedRPM);
    const lastInputTime = useRef<number>(0);
    // Faster decay back to idle when scrolling stops
    const DECAY_MS = 300; // ms
    // detect wheel direction flips and add small pause before reversing
    const lastWheelSign = useRef<number>(0);
    const reversePending = useRef<boolean>(false);
    const pauseUntil = useRef<number>(0);
    const PAUSE_MS = 180; // ms
    const WHEEL_THRESHOLD = 2; // ignore tiny deltas from touchpads
    const lastScrollY = useRef<number>(
        typeof window !== 'undefined' ? window.scrollY : 0,
    );

    // wheel / scroll handlers
    useEffect(() => {
        const onWheel = (e: WheelEvent) => {
            const now = performance.now();
            lastInputTime.current = now;
            const delta = e.deltaY || 0;
            const mag = Math.abs(delta);
            const sign = Math.sign(delta || 0);

            // ignore very small touchpad noise
            if (mag < WHEEL_THRESHOLD) return;

            // if direction flipped from previous wheel, introduce a pause before reversing
            if (sign < 0) {
                if (lastWheelSign.current > 0) {
                    // flip: pause, then reverse
                    reversePending.current = true;
                    pauseUntil.current = now + PAUSE_MS;
                    targetSignedRPM.current = 0; // slow to pause
                } else {
                    // same upward direction
                    targetSignedRPM.current = -defaultSignedRPM * 3;
                }
            } else if (sign > 0) {
                // scrolling down: cancel any pending reverse and speed up forward
                reversePending.current = false;
                targetSignedRPM.current = defaultSignedRPM * 3;
            }

            lastWheelSign.current = sign;
        };

        const onScroll = () => {
            const now = performance.now();
            const currentScrollY = window.scrollY;
            const diff = currentScrollY - lastScrollY.current;

            lastScrollY.current = currentScrollY;

            // ignore tiny/noisy scroll position changes
            if (Math.abs(diff) < 1) {
                return;
            }

            lastInputTime.current = now;

            if (diff > 0) {
                // scrolling down: speed up forward and cancel reverse pause
                reversePending.current = false;
                lastWheelSign.current = 1;
                targetSignedRPM.current = defaultSignedRPM * 3;
                return;
            }

            // scrolling up: if we were going down, briefly pause before reversing
            if (lastWheelSign.current > 0) {
                reversePending.current = true;
                pauseUntil.current = now + PAUSE_MS;
                targetSignedRPM.current = 0;
            } else {
                targetSignedRPM.current = -defaultSignedRPM * 3;
            }

            lastWheelSign.current = -1;
        };

        window.addEventListener('wheel', onWheel, { passive: true });
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => {
            window.removeEventListener('wheel', onWheel as EventListener);
            window.removeEventListener('scroll', onScroll as EventListener);
        };
    }, [defaultSignedRPM]);

    useFrame((state, delta) => {
        const now = performance.now();
        if (now - lastInputTime.current > DECAY_MS) {
            // decay target back to default
            targetSignedRPM.current = defaultSignedRPM;
            reversePending.current = false;
            lastWheelSign.current = 0;
        }

        // If a reverse is pending and pause elapsed, apply reverse boost
        if (reversePending.current && now >= pauseUntil.current) {
            targetSignedRPM.current = -defaultSignedRPM * 3;
            reversePending.current = false;
            lastInputTime.current = now;
            lastWheelSign.current = -1;
        }

        // choose faster smoothing when returning to idle for snappier feel
        const returning =
            Math.abs(targetSignedRPM.current - defaultSignedRPM) < 1e-6;
        const lerpFactor = returning
            ? 1 - Math.exp(-delta * 18) // faster when returning
            : 1 - Math.exp(-delta * 6); // smoother while being driven by input

        currentSignedRPM.current +=
            (targetSignedRPM.current - currentSignedRPM.current) * lerpFactor;

        const radPerSec = (currentSignedRPM.current * Math.PI * 2) / 60;
        if (group.current) {
            group.current.rotation.y += radPerSec * delta;
        }
    });

    return <primitive ref={group} object={gltf.scene} />;
}

export default function WindTurbine3D({ rpm = 2 }: { rpm?: number }) {
    return (
        <div className="h-full w-full">
            <Canvas
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'block',
                    pointerEvents: 'none',
                }}
                shadows
                gl={{
                    antialias: true,
                    alpha: true,
                    powerPreference: 'high-performance',
                }}
                dpr={[1, 2]}
            >
                <ambientLight intensity={1} />
                <directionalLight
                    castShadow
                    intensity={2}
                    position={[3, 3, 10]}
                    shadow-bias={-0.0010}
                    shadow-normalBias={0.03}
                    shadow-mapSize-width={2048}
                    shadow-mapSize-height={2048}
                    shadow-camera-left={-5}
                    shadow-camera-right={5}
                    shadow-camera-top={5}
                    shadow-camera-bottom={-5}
                    shadow-camera-near={0.5}
                    shadow-camera-far={30}
                />

                {/* HemisphereLight(skyColor, groundColor, intensity) */}
                <hemisphereLight args={[0xfff6df, 0x111111, 0.4]} />

                <Suspense fallback={null}>
                    <TurbineModel rpm={rpm} />

                    {/* shadow catcher to avoid self-shadow artifacts on the model */}
                    <mesh
                        rotation={[-Math.PI / 2, 0, 0]}
                        position={[0, -1.05, 0]}
                        receiveShadow
                        renderOrder={-1}
                    >
                        <shadowMaterial opacity={0.14} />
                    </mesh>
                </Suspense>
            </Canvas>
        </div>
    );
}

// Notes:
// - Requires `@react-three/fiber` and `three` installed in the project.
// - Canvas background is transparent (`gl.alpha: true`) so React UI can remain overlayed above it.
// - No OrbitControls used.
// - Rotation is implemented in `useFrame` and uses an `rpm` prop (default 5 RPM).
// - For best results install `@react-three/fiber` and ensure `three` is available.
