import { uid } from '../ids';
import type { Action, Room } from '../types';

function regenerateActions(actions: Action[]): Action[] {
  return actions.map((action) => {
    const next = { ...action, id: uid('act') } as Action;
    if (next.type === 'ifFlag' || next.type === 'ifItem') {
      next.then = regenerateActions(next.then);
      next.otherwise = regenerateActions(next.otherwise);
    } else if (next.type === 'choice') {
      next.options = next.options.map((option) => ({
        ...option,
        id: uid('opt'),
        actions: regenerateActions(option.actions),
      }));
    }
    return next;
  });
}

function regenerateInteractions(room: Room): void {
  for (const hotspot of room.hotspots) {
    const interactions = hotspot.interactions;
    interactions.look = regenerateActions(interactions.look);
    interactions.interact = regenerateActions(interactions.interact);
    interactions.talk = regenerateActions(interactions.talk);
    for (const itemId of Object.keys(interactions.use)) {
      interactions.use[itemId] = regenerateActions(interactions.use[itemId]);
    }
  }
  if (room.onEnter) room.onEnter = regenerateActions(room.onEnter);
}

export function duplicateRoom(project: Room[], sourceId: string): Room | null {
  const index = project.findIndex((room) => room.id === sourceId);
  if (index < 0) return null;
  const copy = structuredClone(project[index]);
  copy.id = uid('room');
  copy.name = `${copy.name} copy`;
  copy.hotspots = copy.hotspots.map((hotspot) => ({ ...hotspot, id: uid('hotspot') }));
  regenerateInteractions(copy);
  project.splice(index + 1, 0, copy);
  return copy;
}

export function moveRoom(rooms: Room[], roomId: string, offset: -1 | 1): boolean {
  const index = rooms.findIndex((room) => room.id === roomId);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= rooms.length) return false;
  const [room] = rooms.splice(index, 1);
  rooms.splice(target, 0, room);
  return true;
}

export function createExitHotspot(
  project: { rooms: Room[] },
  roomId: string,
  destinationRoomId: string,
  name: string,
): string | null {
  const room = project.rooms.find((item) => item.id === roomId);
  const destination = project.rooms.find((item) => item.id === destinationRoomId);
  if (!room || !destination || room.id === destination.id) return null;

  const width = room.width ?? 640;
  const height = room.height ?? 360;
  const x = Math.max(30, width - 110);
  const y = Math.max(70, Math.round(height * 0.42));
  const hotspot = {
    id: uid('hotspot'),
    name: name || `Exit to ${destination.name}`,
    polygon: [
      { x, y },
      { x: x + 58, y },
      { x: x + 58, y: y + 96 },
      { x, y: y + 96 },
    ],
    walkTo: { x: x + 29, y: Math.min(height - 12, y + 112) },
    interactions: {
      look: [
        {
          id: uid('act'),
          type: 'say' as const,
          speaker: 'narrator',
          text: `${name || 'The way onward'} leads to ${destination.name}.`,
        },
      ],
      interact: [
        { id: uid('act'), type: 'transition' as const, style: 'wipe' as const, ms: 420 },
        {
          id: uid('act'),
          type: 'goToRoom' as const,
          roomId: destination.id,
          x: null,
          y: null,
        },
      ],
      talk: [],
      use: {},
    },
  };
  room.hotspots.push(hotspot);
  return hotspot.id;
}
