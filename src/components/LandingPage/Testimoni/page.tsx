"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Star,
} from "lucide-react";
import { formatPosisiLabel } from "@/services/formasiService";

interface PublicTestimonialItem {
  id: string;
  nama: string;
  asalInstansi: string;
  posisi: string;
  subPosisi?: string;
  avatar: string;
  rating: number;
  text: string;
  month?: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

function TestimonialCard({
  item,
  fullText = false,
  isExpanded = false,
  onToggleExpand,
}: {
  item: PublicTestimonialItem;
  fullText?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}) {
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useEffect(() => {
    if (fullText || isExpanded) {
      setIsTruncated(false);
      return;
    }

    const el = textRef.current;
    if (!el) return;

    const checkTruncation = () => {
      setIsTruncated(el.scrollHeight > el.clientHeight + 1);
    };

    checkTruncation();
    const observer = new ResizeObserver(checkTruncation);
    observer.observe(el);
    return () => observer.disconnect();
  }, [item.text, fullText, isExpanded]);

  const filledStars = Math.max(1, Math.min(5, Math.round(item.rating || 5)));
  const posisiText = formatPosisiLabel(item.posisi, item.subPosisi);
  const showClamp = !fullText && !isExpanded;

  return (
    <article className="min-w-0 h-full flex flex-col justify-between rounded-2xl bg-white border border-slate-200/85 p-6 sm:p-7 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.12)] hover:shadow-[0_14px_34px_-14px_rgba(2,132,199,0.2)] hover:border-sky-200 transition-all duration-300 overflow-hidden">
      <div className="min-w-0">
        {/* Quote Icon */}
        <div aria-hidden="true" className="mb-3.5 select-none leading-none">
          <svg
            width="32"
            height="24"
            viewBox="0 0 34 26"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="text-[#0088FF]"
          >
            <path
              d="M14.2 14.4C14.2 20.6 9.8 25.1 3.6 25.8L2.2 22.1C5.9 21.1 8 18.8 8.3 15.2H1.8C0.8 15.2 0 14.4 0 13.4V2.4C0 1.4 0.8 0.6 1.8 0.6H12.4C13.4 0.6 14.2 1.4 14.2 2.4V14.4ZM34 14.4C34 20.6 29.6 25.1 23.4 25.8L22 22.1C25.7 21.1 27.8 18.8 28.1 15.2H21.6C20.6 15.2 19.8 14.4 19.8 13.4V2.4C19.8 1.4 20.6 0.6 21.6 0.6H32.2C33.2 0.6 34 1.4 34 2.4V14.4Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Feedback Quote Text */}
        <p
          ref={textRef}
          className={`text-[#334155] text-sm sm:text-[15px] leading-relaxed font-medium break-words [overflow-wrap:anywhere] ${
            showClamp ? "line-clamp-5" : ""
          }`}
        >
          &ldquo;{item.text}&rdquo;
        </p>

        {!fullText && (isTruncated || isExpanded) && onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#0088FF] hover:text-[#0369A1] transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                <span>Tampilkan lebih ringkas</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>Baca selengkapnya</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Divider + Profile + Stars */}
      <div className="mt-6 pt-5 border-t border-slate-100 space-y-3 min-w-0">
        <div className="flex items-start gap-3.5 min-w-0">
          <img
            src={item.avatar}
            alt={item.nama}
            className="w-12 h-12 rounded-full object-cover border border-slate-200/80 bg-slate-100 shrink-0 mt-0.5"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="text-sm font-extrabold text-[#0B1B3D] truncate">
              {item.nama}
            </h3>
            <p className="text-xs text-[#64748B] font-medium truncate">
              {item.asalInstansi}
            </p>
            {posisiText && (
              <span className="inline-block max-w-full truncate px-2 py-0.5 mt-1 rounded-md text-[11px] font-semibold bg-[#EBF5FF] text-[#0088FF]">
                {posisiText}
              </span>
            )}
          </div>
        </div>

        <div
          className="flex items-center justify-between pl-[62px]"
          aria-label={`Rating ${item.rating} dari 5`}
        >
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-4 h-4 ${
                  star <= filledStars
                    ? "fill-amber-400 text-amber-400"
                    : "fill-slate-200 text-slate-200"
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-slate-500 tabular-nums">
            {Number(item.rating || 5).toFixed(1)}
          </span>
        </div>
      </div>
    </article>
  );
}

export default function Testimoni() {
  const [items, setItems] = useState<PublicTestimonialItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(3);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/feedback/public`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => {
        if (!active) return;
        setItems(Array.isArray(json) ? json : []);
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
        setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncVisibleCount = () => {
      const width = window.innerWidth;
      if (width < 768) setVisibleCount(1);
      else if (width < 1024) setVisibleCount(2);
      else setVisibleCount(3);
    };

    syncVisibleCount();
    window.addEventListener("resize", syncVisibleCount);
    return () => window.removeEventListener("resize", syncVisibleCount);
  }, []);

  const maxIndex = Math.max(0, items.length - visibleCount);
  const safeIndex = Math.min(activeIndex, maxIndex);
  const hasSlider = maxIndex > 0;
  const hasAnyExpanded = Object.values(expandedIds).some(Boolean);

  const handlePrev = useCallback(() => {
    if (maxIndex <= 0) return;
    setActiveIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  }, [maxIndex]);

  const handleNext = useCallback(() => {
    if (maxIndex <= 0) return;
    setActiveIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  }, [maxIndex]);

  useEffect(() => {
    if (!hasSlider || isPaused || hasAnyExpanded) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 5000);
    return () => clearInterval(timer);
  }, [hasSlider, isPaused, hasAnyExpanded, maxIndex]);

  if (!loaded || items.length === 0) {
    return null;
  }

  const translatePercent = (safeIndex * 100) / visibleCount;

  return (
    <section
      className="relative bg-linear-to-b from-white via-[#F8FAFC] to-white py-14 sm:py-18 lg:py-20 border-t border-slate-100 overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-12">
        {/* ================= CENTERED HEADER ================= */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-3">
          <div className="inline-flex items-center justify-center gap-3">
            <span className="w-7 h-[2px] bg-[#0088FF] rounded-full" />
            <span className="text-xs font-bold tracking-[0.18em] text-[#0088FF] uppercase">
              TESTIMONI PESERTA MAGANG
            </span>
            <span className="w-7 h-[2px] bg-[#0088FF] rounded-full" />
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B1B3D] tracking-[-0.02em] leading-tight">
            Kata Mereka{" "}
            <span className="text-[#0088FF]">Tentang SITANJAK.</span>
          </h2>

          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Pengalaman dan kesan peserta magang selama menjalani program di
            Balai Besar POM di Palembang.
          </p>
        </div>

        {/* ================= SLIDER VIEWPORT ================= */}
        <div
          className="-mx-3 overflow-hidden"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            const endX = e.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (startX === null || endX === null || !hasSlider) return;
            const diff = startX - endX;
            if (diff > 40) handleNext();
            else if (diff < -40) handlePrev();
          }}
        >
          <div
            className={`flex transition-transform duration-500 ease-out ${
              !hasSlider && items.length < visibleCount ? "justify-center" : ""
            }`}
            style={{ transform: `translateX(-${translatePercent}%)` }}
          >
            {items.map((item) => (
              <div
                key={item.id}
                className="w-full md:w-1/2 lg:w-1/3 shrink-0 px-3 py-2"
              >
                <TestimonialCard
                  item={item}
                  isExpanded={Boolean(expandedIds[item.id])}
                  onToggleExpand={() =>
                    setExpandedIds((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </div>

        {/* ================= CAROUSEL CONTROLS ================= */}
        {hasSlider && (
          <div className="flex items-center justify-center gap-4 mt-8">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Testimoni sebelumnya"
              className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#0088FF]/40 text-slate-600 hover:text-[#0088FF] flex items-center justify-center shadow-2xs transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2">
              {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Slide testimoni ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? "w-6 bg-[#0088FF]"
                      : "w-2 bg-slate-200 hover:bg-slate-300"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Testimoni berikutnya"
              className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#0088FF]/40 text-slate-600 hover:text-[#0088FF] flex items-center justify-center shadow-2xs transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
