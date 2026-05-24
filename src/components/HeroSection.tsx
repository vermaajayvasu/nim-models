import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ChevronDown } from "lucide-react";
import WireframeSphere from "./WireframeSphere";

export default function HeroSection({ onScrollDown }: { onScrollDown: () => void }) {
  const heroRef = useRef<HTMLDivElement>(null);
  const [opacity, setOpacity] = useState(1);
  const [translateY, setTranslateY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!heroRef.current) return;
      const scrollY = window.scrollY;
      const heroHeight = heroRef.current.offsetHeight;
      const progress = Math.min(scrollY / heroHeight, 1);
      setOpacity(1 - progress);
      setTranslateY(progress * -100);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      ref={heroRef}
      className="relative w-full h-[60vh] flex flex-col items-center justify-center overflow-hidden"
      style={{
        opacity,
        transform: `translateY(${translateY}px)`,
        pointerEvents: opacity < 0.1 ? "none" : "auto",
      }}
    >
      {/* 3D Canvas */}
      <div className="absolute inset-0 z-0">
        <Canvas
          camera={{ position: [0, 0, 8], fov: 45 }}
          style={{ background: "transparent" }}
          gl={{ alpha: true, antialias: true }}
          dpr={[1, 2]}
        >
          <Suspense fallback={null}>
            <WireframeSphere />
          </Suspense>
        </Canvas>
      </div>

      {/* Text Overlay */}
      <div className="absolute bottom-[15%] left-0 right-0 z-10 flex flex-col items-center text-center px-4">
        <h1
          className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight drop-shadow-lg"
          style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif" }}
        >
          NVIDIA NIM CHAT
        </h1>
        <p className="mt-4 text-base sm:text-lg text-gray-400 max-w-md">
          Access powerful open-source AI models instantly.
        </p>
      </div>

      {/* Scroll Indicator */}
      <button
        onClick={onScrollDown}
        className="absolute bottom-6 z-10 text-gray-500 hover:text-[#76b900] transition-colors duration-300 animate-bounce cursor-pointer"
        aria-label="Scroll down"
      >
        <ChevronDown className="w-6 h-6" />
      </button>
    </div>
  );
}
