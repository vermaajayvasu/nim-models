import { useState, useEffect } from "react";
import { Settings, Hexagon } from "lucide-react";

interface HeaderProps {
  onSettingsClick: () => void;
}

export default function Header({ onSettingsClick }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 h-16 flex items-center justify-between px-6 lg:px-12 transition-all duration-300 ${
        scrolled
          ? "bg-black/80 backdrop-blur-md border-b border-white/10"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5">
        <div className="relative">
          <Hexagon className="w-7 h-7 text-[#76b900]" strokeWidth={1.5} />
          <div className="absolute inset-0 w-7 h-7 bg-[#76b900]/20 blur-md rounded-full" />
        </div>
        <span
          className="text-white text-sm font-bold tracking-[0.2em] hidden sm:block"
          style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif" }}
        >
          NIM CHAT
        </span>
      </div>

      {/* Right */}
      <button
        onClick={onSettingsClick}
        className="relative w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[#76b900]/50 flex items-center justify-center text-gray-400 hover:text-[#76b900] transition-all duration-200 cursor-pointer group"
      >
        <Settings className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
        <div className="absolute inset-0 rounded-full bg-[#76b900]/10 opacity-0 group-hover:opacity-100 transition-opacity blur-sm" />
      </button>
    </header>
  );
}
