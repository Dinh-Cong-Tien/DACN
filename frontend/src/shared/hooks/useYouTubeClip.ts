import { useCallback, useEffect, useRef, useState } from "react";

/** Phần tối thiểu của YouTube IFrame Player API đang dùng */
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
}
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    o: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onError?: (e: { data: number }) => void;
        onStateChange?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
/** Nạp https://www.youtube.com/iframe_api một lần cho cả app */
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise)
    apiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT!);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => {
        apiPromise = null;
        reject(new Error("Không tải được YouTube player"));
      };
      document.head.appendChild(s);
    });
  return apiPromise;
}

/**
 * Phát một đoạn [from, to] (giây) của video YouTube rồi tự dừng — dùng cho bài nghe chép chính tả qua video.
 * Gắn `mountRef` (callback ref) vào một <div>; div gắn lại (vd. màn tổng kết → luyện lại) thì tạo player mới; videoId rỗng → không tạo player.
 */
export function useYouTubeClip(videoId?: string | null) {
  const [node, mountRef] = useState<HTMLDivElement | null>(null);
  const player = useRef<YTPlayer | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const clear = () => window.clearInterval(timer.current);

  useEffect(() => {
    setReady(false);
    setFailed(false);
    if (!videoId || !node) return;
    let alive = true;
    const host = document.createElement("div");
    node.replaceChildren(host);
    loadYouTubeApi()
      .then((YT) => {
        if (!alive) return;
        player.current = new YT.Player(host, {
          videoId,
          playerVars: { controls: 0, disablekb: 1, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, cc_load_policy: 0, fs: 0 },
          events: {
            onReady: () => alive && setReady(true),
            // 2/5/100/101/150: id sai, video bị gỡ hoặc chủ kênh chặn nhúng
            onError: () => alive && setFailed(true),
          },
        });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      clear();
      try {
        player.current?.destroy();
      } catch {
        /* player chưa tạo xong */
      }
      player.current = null;
    };
  }, [videoId, node]);

  /** Phát từ `from` tới `to` (giây); hết đoạn gọi onEnd. Trả false nếu player chưa sẵn sàng. */
  const play = useCallback((from: number, to: number, rate: number, onEnd: () => void) => {
    const p = player.current;
    if (!p || !ready || failed) return false;
    clear();
    p.setPlaybackRate(rate);
    p.seekTo(Math.max(0, from - 0.05), true);
    p.playVideo();
    timer.current = window.setInterval(() => {
      if (p.getCurrentTime() >= to) {
        clear();
        p.pauseVideo();
        onEnd();
      }
    }, 80);
    return true;
  }, [ready, failed]);

  const stop = useCallback(() => {
    clear();
    try {
      player.current?.pauseVideo(); // trước onReady player chưa có pauseVideo
    } catch {
      /* chưa sẵn sàng */
    }
  }, []);

  /** Thời điểm đang phát (giây) — để tô sáng câu đang nghe khi phát liên tục */
  const now = useCallback(() => {
    try {
      return player.current?.getCurrentTime() ?? 0;
    } catch {
      return 0;
    }
  }, []);

  return { mountRef, ready, failed, play, stop, now };
}
