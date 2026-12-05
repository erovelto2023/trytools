import type {
  Action,
  AudioClip,
  Character,
  ChoiceOption,
  Hotspot,
  InteractionSet,
  Item,
  Room,
  Vec,
} from '../types';
import { uid } from '../ids';
import { centroid } from './geometry';
import { emptyCharacterSprites } from './sprites';

export const emptyInteractions = (): InteractionSet => ({
  look: [],
  interact: [],
  talk: [],
  use: {},
});

export const MODE_LABELS: Record<string, string> = {
  look: 'Look at',
  interact: 'Interact',
  talk: 'Talk to',
  use: 'Use item on',
};

export function newScriptGroup(name: string): import('../types').ScriptGroup {
  return { id: uid('script'), name, actions: [] };
}

export function newRoom(name: string, width: number, height: number): Room {
  const floor = Math.round(height * 0.62);
  return {
    id: uid('room'),
    name,
    description: '',
    background: null,
    placeholder: '#243447',
    width,
    height,
    musicId: null,
    ambienceId: null,
    walkable: [
      [
        { x: Math.round(width * 0.04), y: floor },
        { x: Math.round(width * 0.96), y: floor },
        { x: Math.round(width * 0.96), y: Math.round(height * 0.94) },
        { x: Math.round(width * 0.04), y: Math.round(height * 0.94) },
      ],
    ],
    walkBehind: [],
    hotspots: [],
    onEnter: [],
    playerStart: { x: Math.round(width / 2), y: Math.round(height * 0.86) },
  };
}

export function newHotspot(name: string, polygon: Vec[]): Hotspot {
  return {
    id: uid('hotspot'),
    name,
    polygon,
    walkTo: centroid(polygon),
    interactions: emptyInteractions(),
  };
}

export function newCharacter(name: string, isPlayer = false): Character {
  return {
    id: uid('char'),
    name,
    shirtColor: isPlayer ? '#2f9e8f' : '#9a5b3c',
    skinColor: '#e2b48d',
    hairColor: isPlayer ? '#3a2a20' : '#c9c4b8',
    height: 72,
    isPlayer,
    startRoomId: null,
    startPos: { x: 0, y: 0 },
    facing: 'down',
    speechColor: isPlayer ? '#7fe3d4' : '#f0b429',
    sprites: emptyCharacterSprites(),
    animationFps: 8,
    portrait: null,
    animations: [],
    talkAnimationId: null,
    wander: false,
    wanderRadius: 60,
    spriteOffsetX: 0,
    spriteOffsetY: 0,
    spriteSheet: null,
    frameWidth: 32,
    frameHeight: 64,
    interactions: emptyInteractions(),
    dialog: [],
  };
}

export function newChoiceOption(text = 'New choice'): ChoiceOption {
  return { id: uid('opt'), text, actions: [] };
}

export function newAudioClip(name: string, data: string, kind: AudioClip['kind'] = 'sound'): AudioClip {
  return { id: uid('audio'), name, data, kind };
}

export function newItem(name: string): Item {
  return {
    id: uid('item'),
    name,
    description: '',
    lookText: '',
    icon: null,
    color: '#c9a45c',
    startInInventory: false,
  };
}

export function newAction(type: Action['type']): Action {
  const id = uid('act');
  switch (type) {
    case 'say':
      return { id, type, speaker: 'narrator', text: '' };
    case 'giveItem':
      return { id, type, itemId: '' };
    case 'removeItem':
      return { id, type, itemId: '' };
    case 'setFlag':
      return { id, type, flag: '', value: true };
    case 'setVariable':
      return { id, type, variable: '', value: '' };
    case 'addVariable':
      return { id, type, variable: '', amount: 1 };
    case 'ifFlag':
      return { id, type, flag: '', value: true, then: [], otherwise: [] };
    case 'ifVariable':
      return { id, type, variable: '', operator: 'eq', value: '', then: [], otherwise: [] };
    case 'ifItem':
      return { id, type, itemId: '', then: [], otherwise: [] };
    case 'goToRoom':
      return { id, type, roomId: '', x: null, y: null };
    case 'addScore':
      return { id, type, amount: 10 };
    case 'wait':
      return { id, type, ms: 600 };
    case 'playSound':
      return { id, type, soundId: '', volume: 0.7 };
    case 'playMusic':
      return { id, type, musicId: '', fadeMs: 500 };
    case 'stopMusic':
      return { id, type, fadeMs: 500 };
    case 'moveCharacter':
      return { id, type, characterId: '', x: 0, y: 0 };
    case 'faceDirection':
      return { id, type, characterId: '', direction: 'down' };
    case 'animate':
      return { id, type, characterId: '', animationId: '', wait: true };
    case 'transition':
      return { id, type, style: 'fade', ms: 500 };
    case 'shake':
      return { id, type, intensity: 6, ms: 500 };
    case 'choice':
      return { id, type, prompt: 'What do you do?', options: [] };
    case 'runScript':
      return { id, type, scriptId: '' };
    case 'journal':
      return { id, type, entryId: '', mode: 'add' };
    case 'openActivity':
      return { id, type, activityId: '', onSuccess: [], onFailure: [], onCancel: [] };
    case 'setQuest':
      return { id, type, questId: '', state: 'active' };
    case 'advanceQuest':
      return { id, type, questId: '', stageId: '' };
    case 'completeObjective':
      return { id, type, questId: '', objectiveId: '' };
    case 'win':
      return {
        id,
        type,
        title: 'The End',
        text: 'You solved the adventure. Thanks for playing!',
      };
  }
}

export function findRoom(rooms: Room[], id: string | null | undefined): Room | undefined {
  return rooms.find((r) => r.id === id);
}
