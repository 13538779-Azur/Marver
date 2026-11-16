import { StateLight, StateLightShape, StateLightSize } from "./StateLight";

export function LightSlot({ config }: { 
  config?: { color: string; shape: StateLightShape; size?: StateLightSize } | null 
}) {
  if (!config) return null;
  return (
    <div className="flex items-center justify-end shrink-0">
      <StateLight color={config.color} shape={config.shape} size={config.size} />
    </div>
  );
}