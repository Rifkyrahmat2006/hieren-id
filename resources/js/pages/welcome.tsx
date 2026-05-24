import { Head } from '@inertiajs/react';
import { useEffect, useRef, type CSSProperties } from 'react';

import {
    AnimationMixer,
    Box3,
    // Clock deprecated in recent three.js - avoid importing it
    DirectionalLight,
    HemisphereLight,
    PerspectiveCamera,
    Scene,
    SRGBColorSpace,
    Object3D,
    Vector3,
    WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import backgroundImage from '../../../latar-belakang.jpeg';
import houseImage from '../../../rumah.png';
import Navbar from '../components/Navbar';
import WindTurbine3D from '../components/WindTurbine3D';

const windModelUrl = new URL('../../../3D-wind.glb', import.meta.url).href;

export default function Welcome() {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const windmillRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const stage = stageRef.current;

        if (!stage) {
            return undefined;
        }

        const handlePointerMove = (event: PointerEvent) => {
            const rect = stage.getBoundingClientRect();
            const normalizedX = (event.clientX - rect.left) / rect.width - 0.5;
            const normalizedY = (event.clientY - rect.top) / rect.height - 0.5;

            stage.style.setProperty('--pointer-x', `${normalizedX}`);
            stage.style.setProperty('--pointer-y', `${normalizedY}`);
        };

        const handlePointerLeave = () => {
            stage.style.setProperty('--pointer-x', '0');
            stage.style.setProperty('--pointer-y', '0');
        };

        stage.addEventListener('pointermove', handlePointerMove);
        stage.addEventListener('pointerleave', handlePointerLeave);

        return () => {
            stage.removeEventListener('pointermove', handlePointerMove);
            stage.removeEventListener('pointerleave', handlePointerLeave);
        };
    }, []);

    useEffect(() => {
        const container = windmillRef.current;

        if (!container) {
            return undefined;
        }

        const scene = new Scene();
        const camera = new PerspectiveCamera(35, 1, 0.1, 100);
        camera.position.set(0, 0.25, 4.8);

        const renderer = new WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false,
        });
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        container.appendChild(renderer.domElement);

        scene.add(new HemisphereLight(0xfff6df, 0x1f2937, 2.4));

        const keyLight = new DirectionalLight(0xffe8be, 4.5);
        keyLight.position.set(3, 6, 5);
        scene.add(keyLight);

        const loader = new GLTFLoader();
        // lightweight replacement for THREE.Clock using performance.now()
        let lastTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const clock = {
            getDelta: () => {
                const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
                const delta = (now - lastTime) / 1000;
                lastTime = now;
                return delta;
            },
        } as { getDelta: () => number };

        let animationFrame = 0;
        let mixer: AnimationMixer | null = null;
        let pivot: Object3D | null = null;
        let spinSpeed = 0; // radians per second
        const maxSpin = 8;
        let lastScrollY = typeof window !== 'undefined' ? window.scrollY : 0;

        const resizeRenderer = () => {
            const width = Math.max(1, container.clientWidth);
            const height = Math.max(1, container.clientHeight);

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            renderer.setPixelRatio(dpr);
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        };

        const frameModel = (model: Object3D) => {
            const bounds = new Box3().setFromObject(model);
            const size = new Vector3();
            const center = new Vector3();

            bounds.getSize(size);
            bounds.getCenter(center);

            const largestSide = Math.max(size.x, size.y, size.z) || 1;
            const targetSize = 2.2;
            const scale = targetSize / largestSide;

            model.scale.setScalar(scale);
            model.position.sub(center.multiplyScalar(scale));
            model.position.y -= size.y * scale * 0.14;

            camera.position.set(0, 0.2, 4.8);
            camera.lookAt(0, 0, 0);
            resizeRenderer();
        };

        const render = () => {
            const delta = clock.getDelta();

            if (mixer) {
                mixer.update(delta);
            }

            if (pivot) {
                // Apply spin from scroll with simple damping
                pivot.rotation.z += spinSpeed * delta;
                // exponential decay toward 0
                spinSpeed *= Math.exp(-delta * 3);
                // clamp very small values to 0
                if (Math.abs(spinSpeed) < 0.0001) spinSpeed = 0;
            }

            renderer.render(scene, camera);
            animationFrame = window.requestAnimationFrame(render);
        };

        resizeRenderer();

        const handleResize = () => {
            resizeRenderer();
        };

        window.addEventListener('resize', handleResize);

        loader.load(
            windModelUrl,
            (gltf) => {
                // create pivot so we can rotate the whole model (blades) independently
                pivot = new Object3D();
                pivot.add(gltf.scene);
                scene.add(pivot);
                frameModel(gltf.scene);

                if (gltf.animations.length > 0) {
                    mixer = new AnimationMixer(gltf.scene);
                    mixer.clipAction(gltf.animations[0]).play();
                }
            },
            undefined,
            () => {
                renderer.render(scene, camera);
            },
        );

        // Scroll / wheel handlers to control spin
        const handleWheel = (e: WheelEvent) => {
            // Scrolling down (deltaY > 0) -> clockwise spin (positive)
            const delta = Math.sign(e.deltaY || 0);
            spinSpeed += delta * 2.5; // tweak sensitivity
            spinSpeed = Math.max(-maxSpin, Math.min(maxSpin, spinSpeed));
        };

        const handleScroll = () => {
            const y = window.scrollY;
            const diff = y - lastScrollY;
            if (diff !== 0) {
                spinSpeed += Math.sign(diff) * Math.min(Math.abs(diff) * 0.02, 2);
                spinSpeed = Math.max(-maxSpin, Math.min(maxSpin, spinSpeed));
            }
            lastScrollY = y;
        };

        window.addEventListener('wheel', handleWheel, { passive: true });
        window.addEventListener('scroll', handleScroll, { passive: true });

        animationFrame = window.requestAnimationFrame(render);

        return () => {
            window.cancelAnimationFrame(animationFrame);
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('wheel', handleWheel as EventListener);
            window.removeEventListener('scroll', handleScroll as EventListener);

            mixer?.stopAllAction();
            scene.clear();

            if (renderer.domElement.parentNode === container) {
                container.removeChild(renderer.domElement);
            }

            renderer.dispose();
        };
    }, []);

    return (
        <>
            <Head title="Hieren ID" />
            <Navbar />

            <div className="relative min-h-screen bg-[#080b10] pt-20 text-white">
                <div
                    ref={stageRef}
                    className="relative min-h-[calc(100svh-5rem)]"
                    style={
                        {
                            '--pointer-x': '0',
                            '--pointer-y': '0',
                        } as CSSProperties
                    }
                >
                    <div className="absolute inset-0">
                        <img
                            src={backgroundImage}
                            alt="Latar belakang"
                            className="h-full w-full object-cover object-center transition-transform duration-150 ease-out will-change-transform transform-[scale(1.12)_translate3d(calc(var(--pointer-x)*-72px),calc(var(--pointer-y)*-56px),0)]"
                        />
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,244,216,0.28),transparent_32%),linear-gradient(110deg,rgba(6,8,12,0.88)_5%,rgba(6,8,12,0.42)_45%,rgba(6,8,12,0.1)_100%)]" />
                        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.05)_0%,transparent_24%,rgba(0,0,0,0.3)_100%)]" />
                    </div>

                    <section className="relative z-10 flex min-h-[calc(100svh-5rem)] flex-col justify-between px-6 py-8 sm:px-10 lg:px-16 lg:py-12">
                        <div className="max-w-xl pt-6 sm:pt-10 lg:pt-16">
                            <p className="mb-4 inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/8 px-4 py-2 text-xs font-medium uppercase tracking-[0.35em] text-white/75 backdrop-blur-md">
                                Hieren ID
                            </p>
                            <h1 className="max-w-2xl text-4xl font-semibold tracking-[-0.04em] text-white sm:text-5xl lg:text-7xl">
                                Ruang visual yang bergerak halus saat cursor
                                bergeser.
                            </h1>
                            <p className="mt-5 max-w-lg text-sm leading-7 text-white/72 sm:text-base">
                                Background bergerak halus mengikuti cursor,
                                sementara rumah dan animasi 3D tetap statis.
                                Anda bisa geser posisi tiap elemen sendiri agar
                                komposisinya presisi.
                            </p>
                        </div>

                        <div className="max-w-md pb-2 text-xs leading-6 text-white/58 sm:text-sm">
                            Model 3D kincir diposisikan fixed di atas rumah
                            supaya mudah Anda sesuaikan di tahap berikutnya.
                        </div>
                    </section>


                    <div className="pointer-events-none absolute inset-0 z-20 bg-transparent">
                        <div className="absolute right-12 bottom-56 aspect-square w-[min(60vw,300px)] bg-transparent lg:w-[min(70vw,620px)]">
                            <WindTurbine3D rpm={30} />                        
                        </div>
                        <div className="absolute right-0 bottom-0 w-[min(140vw,1000px)] lg:w-[min(135vw,990px)] bg-transparent">
                            <img
                                src={houseImage}
                                alt="Rumah"
                                className="w-full select-none object-contain drop-shadow-[0_24px_60px_rgba(0,0,0,0.42)]"
                                draggable={false}
                            />
                        </div>

                    </div>
                </div>
            </div>

            <section className="bg-black text-white min-h-screen">
                <div className="max-w-4xl mx-auto py-24 px-6">
                    <h2 className="text-3xl font-semibold">Bagian Kedua</h2>
                    <p className="mt-4 text-sm text-white/80">
                        Ini adalah bagian kedua dengan background hitam sehingga halaman
                        dapat di-scroll ke bawah. Sesuaikan konten di sini sesuai kebutuhan.
                    </p>
                </div>
            </section>
        </>
    );
}