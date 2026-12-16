"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ChevronLeft, ChevronRight, Megaphone, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/dates";
import type { Notice } from "@/types/notice";

// A notice is shown at least this long before the next one slides in
const DEFAULT_INTERVAL_MS = 6000;

// Long notices scroll sideways at this speed and rest briefly at each end
const SCROLL_SPEED_PX_PER_SEC = 50;
const END_PAUSE_MS = 1000;

const scrollCycleMs = (overflowPx: number) =>
  END_PAUSE_MS * 2 + (overflowPx / SCROLL_SPEED_PX_PER_SEC) * 1000;

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const getReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface NoticeSlideProps {
  notice: Notice;
  active: boolean;
  paused: boolean;
  reducedMotion: boolean;
  onOpen: (notice: Notice) => void;
  /** Reports how long this notice needs to be read (0 if it fits without scrolling) */
  onCycle: (id: string, ms: number) => void;
}

/** One notice. If the text is wider than the bar, it scrolls sideways. */
function NoticeSlide({ notice, active, paused, reducedMotion, onOpen, onCycle }: NoticeSlideProps) {
  const boxRef = useRef<HTMLButtonElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const animRef = useRef<Animation | null>(null);
  const pausedRef = useRef(paused);
  const [overflow, setOverflow] = useState(0);

  // Pause or resume the scrolling together with the rest of the ticker
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) animRef.current?.pause();
    else animRef.current?.play();
  }, [paused]);

  // How far the text sticks out past the bar (re-measured when the bar is resized)
  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;

    const measure = () => {
      const extra = reducedMotion ? 0 : Math.max(0, Math.ceil(text.scrollWidth - box.clientWidth));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOverflow(extra);
      onCycle(notice.id, extra > 0 ? scrollCycleMs(extra) : 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [notice.id, notice.title, notice.body, reducedMotion, onCycle]);

  // Slide the text to its end, rest, then start over
  useEffect(() => {
    const text = textRef.current;
    if (!text || !active || overflow <= 0 || reducedMotion) return;

    const total = scrollCycleMs(overflow);
    const rest = END_PAUSE_MS / total;
    const end = `translateX(-${overflow}px)`;

    const animation = text.animate(
      [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(0)", offset: rest },
        { transform: end, offset: 1 - rest },
        { transform: end, offset: 1 },
      ],
      { duration: total, iterations: Infinity, easing: "linear" },
    );
    if (pausedRef.current) animation.pause();
    animRef.current = animation;

    return () => {
      animation.cancel();
      animRef.current = null;
    };
  }, [active, overflow, reducedMotion]);

  return (
    <button
      ref={boxRef}
      type="button"
      tabIndex={active ? 0 : -1}
      onClick={() => onOpen(notice)}
      className="min-h-10 w-full shrink-0 overflow-hidden text-left text-sm"
    >
      <span
        ref={textRef}
        className={reducedMotion ? "block truncate" : "inline-block whitespace-nowrap"}
      >
        <span className="font-medium">{notice.title}</span>
        <span className="opacity-80"> – {notice.body}</span>
      </span>
    </button>
  );
}

interface NoticeTickerProps {
  notices: Notice[];
  intervalMs?: number;
}

export function NoticeTicker({ notices, intervalMs = DEFAULT_INTERVAL_MS }: NoticeTickerProps) {
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const [index, setIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [openNotice, setOpenNotice] = useState<Notice | null>(null);

  // Time each long notice needs to scroll fully, by notice id
  const cycleMs = useRef<Record<string, number>>({});
  const registerCycle = useCallback((id: string, ms: number) => {
    cycleMs.current[id] = ms;
  }, []);

  const count = notices.length;
  const current = count > 0 ? index % count : 0; // safe if the list shrinks
  const currentId = count > 0 ? notices[current].id : "";
  const paused = userPaused || hovering || reducedMotion || openNotice !== null;

  const go = useCallback((delta: number) => setIndex((i) => (i + delta + count) % count), [count]);

  // Move on after the interval, or after a long notice has finished scrolling
  useEffect(() => {
    if (paused || count < 2) return;
    const delay = Math.max(intervalMs, cycleMs.current[currentId] ?? 0);
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), delay);
    return () => window.clearTimeout(id);
  }, [paused, count, current, currentId, intervalMs]);

  if (count === 0) return null;

  const urgent = notices[current].priority === "urgent";

  return (
    <>
      <section
        aria-label="Notices"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onFocus={() => setHovering(true)}
        onBlur={() => setHovering(false)}
        className={`flex items-center gap-2 border-b px-4 py-1.5 md:px-6 ${
          urgent
            ? "border-destructive/30 bg-destructive/10"
            : "border-border bg-secondary text-secondary-foreground"
        }`}
      >
        <Megaphone className="size-4 shrink-0" aria-hidden />

        <div className="min-w-0 flex-1 overflow-hidden">
          <div
            className="flex transition-transform duration-500 ease-in-out motion-reduce:transition-none"
            style={{ transform: `translateX(-${current * 100}%)` }}
          >
            {notices.map((n, i) => (
              <NoticeSlide
                key={n.id}
                notice={n}
                active={i === current}
                paused={paused}
                reducedMotion={reducedMotion}
                onOpen={setOpenNotice}
                onCycle={registerCycle}
              />
            ))}
          </div>
        </div>

        {count > 1 && (
          <div className="flex shrink-0 items-center gap-0.5">
            <span className="mr-1 hidden text-xs tabular-nums opacity-80 sm:inline">
              {current + 1}/{count}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden size-8 sm:inline-flex"
              aria-label="Previous notice"
              onClick={() => go(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-10 sm:size-8"
              aria-label={userPaused ? "Resume notices" : "Pause notices"}
              aria-pressed={userPaused}
              onClick={() => setUserPaused((p) => !p)}
            >
              {userPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden size-8 sm:inline-flex"
              aria-label="Next notice"
              onClick={() => go(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </section>

      <Dialog open={openNotice !== null} onOpenChange={(o) => !o && setOpenNotice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openNotice?.title}</DialogTitle>
            <DialogDescription>
              {openNotice ? `Posted ${formatDate(openNotice.publishedAt, "dd MMM yyyy")}` : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="whitespace-pre-wrap wrap-break-words text-sm">{openNotice?.body}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}