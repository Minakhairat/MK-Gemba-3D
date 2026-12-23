import React, { useEffect, useRef, useState } from 'react';
import { ChapterMenu } from './components/ChapterMenu';
import { LandscapeViewport } from './components/LandscapeViewport';
import { LeanPassportModal } from './components/LeanPassportModal';
import { MiniGameModal } from './components/MiniGameModal';
import { ShiftResultModal } from './components/ShiftResultModal';
import { TycoonHud } from './components/TycoonHud';
import { UpgradeShopModal } from './components/UpgradeShopModal';
import { useTycoonStore } from './store/useTycoonStore';
import { TycoonFactory3D, type FloorMoveInput } from './three/TycoonFactory3D';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const { screen } = useTycoonStore();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const moveInputRef = useRef<FloorMoveInput>({ moveX: 0, moveY: 0, sprint: false });

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <LandscapeViewport>
      {(isRotated90) => (
        <div className="relative h-full w-full overflow-hidden bg-[#080C14]">
          {screen === 'menu' ? (
            <ChapterMenu
              canInstallPwa={Boolean(deferredPrompt)}
              onInstallPwa={() => {
                void handleInstallPwa();
              }}
            />
          ) : (
            <>
              <TycoonFactory3D isRotated90={isRotated90} moveInputRef={moveInputRef} />
              <TycoonHud isRotated90={isRotated90} moveInputRef={moveInputRef} />
              <MiniGameModal />
              <ShiftResultModal />
            </>
          )}
          <UpgradeShopModal />
          <LeanPassportModal />
        </div>
      )}
    </LandscapeViewport>
  );
};

export default App;
