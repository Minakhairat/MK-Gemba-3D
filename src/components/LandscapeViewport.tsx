import React, { useEffect, useState } from 'react';

interface LandscapeViewportProps {
  children: (isRotated90: boolean) => React.ReactNode;
}

/**
 * Forces a 90-degree horizontal landscape viewport on mobile phones held in portrait,
 * while also attempting native Screen Orientation lock when supported.
 * Desktop screens remain completely untouched.
 */
export const LandscapeViewport: React.FC<LandscapeViewportProps> = ({ children }) => {
  const [isRotated90, setIsRotated90] = useState(false);

  useEffect(() => {
    const evaluate = () => {
      const isTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches;
      const isMobilePortrait = isTouch && window.innerHeight > window.innerWidth && window.innerWidth <= 920;
      setIsRotated90(isMobilePortrait);
    };

    evaluate();
    window.addEventListener('resize', evaluate);
    window.addEventListener('orientationchange', evaluate);
    return () => {
      window.removeEventListener('resize', evaluate);
      window.removeEventListener('orientationchange', evaluate);
    };
  }, []);

  if (!isRotated90) {
    return <div className="relative h-[100dvh] w-screen overflow-hidden">{children(false)}</div>;
  }

  // Exact +90deg clockwise viewport rotation covering 100% of a portrait mobile screen
  return (
    <div
      id="mk-forced-landscape-root"
      style={{
        position: 'fixed',
        top: 0,
        left: '100vw',
        width: '100dvh',
        height: '100dvw',
        transformOrigin: 'top left',
        transform: 'rotate(90deg)',
        overflow: 'hidden',
      }}
    >
      {children(true)}
    </div>
  );
};

/**
 * Best-effort native fullscreen + landscape orientation lock triggered on user tap.
 */
export async function requestNativeLandscapeLock(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen optional (iOS Safari ignores it; CSS 90deg fallback handles layout seamlessly)
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // CSS 90deg forced landscape fallback remains active automatically
  }
}
