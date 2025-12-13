interface HUDProps {
  playerName: string;
  collectiblesRemaining: number;
  totalCollectibles: number;
}

export function HUD({ playerName, collectiblesRemaining, totalCollectibles }: HUDProps) {
  const collected = totalCollectibles - collectiblesRemaining;

  return (
    <div className="w-full flex justify-between items-center px-4 py-2 bg-bg-primary">
      <div className="font-pixel text-white-cream text-sm">
        {playerName.toUpperCase()}
      </div>
      <div className="font-pixel text-white-cream text-sm">
        {collected}/{totalCollectibles}
      </div>
    </div>
  );
}
