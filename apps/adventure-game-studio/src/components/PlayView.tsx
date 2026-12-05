import React, { useEffect, useRef, useState } from 'react';
import { useProject } from '../store';
import { Button } from './common';

export function PlayView() {
  const { project, setPlay, playRoomId } = useProject();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<QuestForgeGameInstance | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    const runtime = window.QuestForgeRuntime;
    if (!canvas) return;
    if (!runtime) {
      setError('The game runtime did not load. Reload the studio and try again.');
      return;
    }
    const game = runtime.mount(canvas, project, {
      startRoomId: playRoomId || undefined,
      skipTitle: true,
    });
    gameRef.current = game;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && event.shiftKey) setPlay(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      game.destroy();
      gameRef.current = null;
    };
  }, [project, setPlay, playRoomId]);

  return (
    <div className="play-mode">
      <header className="play-bar">
        <div className="play-title">
          <span className="live-dot" />
          <strong>{project.name}</strong>
          <span className="muted small">{playRoomId ? 'starting in the current room' : 'live preview'}</span>
        </div>
        <div className="play-actions">
          <Button size="sm" variant="ghost" onClick={() => gameRef.current?.restart()}>
            Restart
          </Button>
          <Button size="sm" variant="ghost" onClick={() => gameRef.current?.showTitle?.()}>
            Title
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (gameRef.current) gameRef.current.debug = !gameRef.current.debug;
            }}
          >
            Debug
          </Button>
          <Button size="sm" variant="primary" onClick={() => setPlay(false)}>
            Exit to studio <kbd>Shift+Esc</kbd>
          </Button>
        </div>
      </header>
      <div className="play-stage">
        {error ? (
          <div className="play-error">{error}</div>
        ) : (
          <canvas ref={canvasRef} aria-label="Adventure game preview" />
        )}
      </div>
    </div>
  );
}
