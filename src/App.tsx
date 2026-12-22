import React, { useEffect, useRef, useState } from 'react';
import { CareerHub } from './components/CareerHub';
import { LandscapeViewport } from './components/LandscapeViewport';
import { MissionBriefing } from './components/MissionBriefing';
import { MissionDebriefModal } from './components/MissionDebriefModal';
import { OperatorDialogueModal } from './components/OperatorDialogueModal';
import { TacticalHud } from './components/TacticalHud';
import { WarRoomModal } from './components/WarRoomModal';
import { useGameStore } from './store/useGameStore';
import { FactoryScene3D, type MobileControlState } from './three/FactoryScene3D';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const { screen, missions, activeMissionId } = useGameStore();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const mobileInputRef = useRef<MobileControlState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    ads: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    triggerAction: false,
  });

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

  const activeMission = missions.find((m) => m.id === activeMissionId) ?? missions[0];

  return (
    <LandscapeViewport>
      {(isRotated90) => {
        if (screen === 'hub') {
          return (
            <CareerHub
              canInstallPwa={Boolean(deferredPrompt)}
              onInstallPwa={() => {
                void handleInstallPwa();
              }}
            />
          );
        }

        if (screen === 'briefing') {
          return <MissionBriefing mission={activeMission} />;
        }

        return (
          <div className="relative h-full w-full overflow-hidden bg-[#080C14]">
            <FactoryScene3D mission={activeMission} mobileInputRef={mobileInputRef} />
            <TacticalHud
              mission={activeMission}
              mobileInputRef={mobileInputRef}
              isRotated90={isRotated90}
            />
            <WarRoomModal mission={activeMission} />
            <OperatorDialogueModal mission={activeMission} />
            <MissionDebriefModal mission={activeMission} />
          </div>
        );
      }}
    </LandscapeViewport>
  );
};

export default App;
