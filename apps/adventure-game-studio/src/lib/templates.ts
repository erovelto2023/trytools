import type { Project } from '../types';
import { newCharacter, newRoom } from './defaults';
import { createDemoProject } from '../demo';
import { createSisterhoodProject } from '../sisterhood';
import { createWitchsPathProject } from '../witchsPath';

export function createBlankProject(): Project {
  const width = 640;
  const height = 360;
  const room = newRoom('First Room', width, height);
  const player = newCharacter('Player', true);
  player.startRoomId = room.id;
  player.startPos = { ...room.playerStart };
  return {
    version: 1,
    name: 'Untitled Adventure',
    author: '',
    resolution: { width, height },
    startRoomId: room.id,
    showScore: false,
    walkSpeed: 110,
    titleScreen: { subtitle: '', background: null, musicId: null, showAuthor: true },
    audio: [],
    cursors: {},
    depthScale: { enabled: false, min: 0.78, max: 1.08 },
    combinations: [],
    scripts: [],
    variables: [],
    journal: [],
    activities: [],
    quests: [],
    assets: [],
    textSpeed: 30,
    autoAdvance: false,
    reducedMotion: false,
    footstepSoundId: null,
    rooms: [room],
    characters: [player],
    items: [],
  };
}

export function createDemoTemplate(): Project {
  return createDemoProject();
}

export function createSisterhoodTemplate(): Project {
  return createSisterhoodProject();
}

export function createWitchsPathTemplate(): Project {
  return createWitchsPathProject();
}
