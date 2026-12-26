export interface Player {
  play(): void;
  pause(): void;
  seek(t: number): void;
  time(): number;
  duration(): number;
  rate(n: number): void;
  dispose(): void;
}
declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
  }
}
let api: Promise<void> | undefined;
function youtube() {
  if (window.YT?.Player) return Promise.resolve();
  return (api ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    window.onYouTubeIframeAPIReady = () => resolve();
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = undefined;
      reject();
    };
    document.head.append(script);
  }));
}
export function connect(
  host: HTMLElement,
  id: string,
  url: string | undefined,
  ready: (player: Player) => void,
  state: (s: "playing" | "paused" | "ended" | "error") => void,
) {
  let dead = false,
    dispose = () => {};
  if (url) {
    const a = document.createElement("video");
    a.src = url;
    a.playsInline = true;
    if (id === "local") host.replaceChildren(a);
    a.onplaying = () => state("playing");
    a.onpause = () => {
      if (!a.ended) state("paused");
    };
    a.onended = () => state("ended");
    a.onerror = () => state("error");
    dispose = () => {
      a.onended = a.onpause = a.onplaying = a.onerror = null;
      a.pause();
      a.removeAttribute("src");
      a.load();
    };
    ready({
      play: () => {
        a.play().catch((e) => {
          if (e.name !== "AbortError" && !dead) state("error");
        });
      },
      pause: () => a.pause(),
      time: () => a.currentTime,
      duration: () => a.duration || 0,
      seek: (t) => (a.currentTime = t),
      rate: (n) => (a.playbackRate = n),
      dispose,
    });
  } else {
    const timer = setTimeout(() => {
      if (!dead) state("error");
    }, 16000);
    let player: YT.Player | undefined;
    dispose = () => {
      clearTimeout(timer);
      player?.destroy();
    };
    youtube()
      .then(() => {
        if (dead) return;
        const target = document.createElement("div");
        host.replaceChildren(target);
        player = new YT.Player(target, {
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: {
            origin: location.origin,
            playsinline: 1,
            start: 0,
            rel: 0,
          },
          events: {
            onReady: ({ target: a }) => {
              clearTimeout(timer);
              if (dead) return;
              ready({
                play: () => a.playVideo(),
                pause: () => a.pauseVideo(),
                seek: (t) => a.seekTo(t, true),
                time: () => a.getCurrentTime() || 0,
                duration: () => a.getDuration() || 0,
                rate: (n) => a.setPlaybackRate(n),
                dispose,
              });
            },
            onError: () => {
              if (!dead) state("error");
            },
            onStateChange: (e) => {
              if (!dead && [0, 1, 2].includes(e.data))
                state(
                  e.data === 0 ? "ended" : e.data === 1 ? "playing" : "paused",
                );
            },
          },
        });
      })
      .catch(() => {
        if (!dead) state("error");
      });
  }
  return () => {
    dead = true;
    dispose();
  };
}
