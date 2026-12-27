import { save } from '@/systems/SaveManager';

/** True when the player (or desktop default) has the High graphics profile on. */
export function highGraphics(): boolean {
  return save.settings.graphics === 'high';
}
