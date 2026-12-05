import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Hotspot, Room, RoomTool, Vec } from '../types';
import { useProject } from '../store';
import { centroid, distance, pointInPolygon, polygonPoints } from '../lib/geometry';
import { newHotspot } from '../lib/defaults';
import { Button, UiIcon, isTypingTarget } from './common';
import { optimizeImageDataUrl } from '../lib/assets';
import { compactProjectAssets, resolveAsset } from '../lib/assetRegistry';

type ToolDef = { id: RoomTool; label: string; key: string; hint: string };

const TOOLS: ToolDef[] = [
  { id: 'select', label: 'Select', key: 'V', hint: 'Drag hotspots or their vertices. Drag the gold target to move the walk-to point.' },
  { id: 'hotspot', label: 'Hotspot', key: 'H', hint: 'Click to place points around a clickable area. Press Enter or click the first point to close.' },
  { id: 'walkable', label: 'Walkable', key: 'W', hint: 'Draw the floor the player can walk on. Press Enter or click the first point to close.' },
  { id: 'walkbehind', label: 'Walk-behind', key: 'B', hint: 'Draw background scenery that should cover characters, such as a pillar or counter. Set its baseline in the inspector.' },
  { id: 'start', label: 'Start', key: 'S', hint: 'Click to set where the player appears when entering this room.' },
];

type Drag =
  | {
      kind: 'move';
      hotspotId: string;
      startPoint: Vec;
      original: Vec[];
      originalWalk: Vec;
      started: boolean;
    }
  | {
      kind: 'vertex';
      hotspotId: string;
      index: number;
      originalHotspot: Vec[];
      walkTo: Vec;
      started: boolean;
    }
  | { kind: 'walkto'; hotspotId: string; polygon: Vec[]; started: boolean };

type DragPreview = { hotspotId: string; polygon: Vec[]; walkTo: Vec } | null;

function clampPoint(p: Vec, width: number, height: number): Vec {
  return { x: Math.max(0, Math.min(width, Math.round(p.x))), y: Math.max(0, Math.min(height, Math.round(p.y))) };
}

export function RoomEditor({ roomId }: { roomId: string }) {
  const { project, selection, select, update, beginHistory, toast, setPlay } = useProject();
  const room = project.rooms.find((r) => r.id === roomId) || project.rooms[0];
  const [tool, setTool] = useState<RoomTool>('select');
  const [draft, setDraft] = useState<Vec[]>([]);
  const [cursor, setCursor] = useState<Vec | null>(null);
  const [viewport, setViewport] = useState({ w: 960, h: 600 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const previewRef = useRef<DragPreview>(null);
  const [dragPreview, setDragPreview] = useState<DragPreview>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const width = room?.width ?? project.resolution.width;
  const height = room?.height ?? project.resolution.height;
  const scale = Math.max(0.18, Math.min((viewport.w - 40) / width, (viewport.h - 40) / height));

  const selectedHotspot: Hotspot | undefined =
    room && selection.kind === 'hotspot' && selection.roomId === room.id
      ? room.hotspots.find((h) => h.id === selection.hotspotId)
      : undefined;

  const activeTool = TOOLS.find((t) => t.id === tool) || TOOLS[0];
  const draftColor = tool === 'walkable' ? '#4fd1c5' : tool === 'walkbehind' ? '#c084fc' : '#f0b429';

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => setViewport({ w: element.clientWidth, h: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setDraft([]);
    setCursor(null);
    dragRef.current = null;
    previewRef.current = null;
    setDragPreview(null);
  }, [room?.id]);

  const mutateRoom = useCallback(
    (mutate: (target: Room) => void, history = true) => {
      if (!room) return;
      update(
        (p) => {
          const target = p.rooms.find((r) => r.id === room.id);
          if (target) mutate(target);
        },
        { history },
      );
    },
    [room, update],
  );

  const deleteHotspot = useCallback(
    (hotspotId: string) => {
      if (!room) return;
      mutateRoom((target) => {
        target.hotspots = target.hotspots.filter((h) => h.id !== hotspotId);
      });
      select({ kind: 'room', roomId: room.id });
      toast('Hotspot deleted', 'info');
    },
    [mutateRoom, room, select, toast],
  );

  const finishDraft = useCallback(() => {
    if (!room || draft.length < 3) return;
    if (tool === 'hotspot') {
      const hotspot = newHotspot(`Hotspot ${room.hotspots.length + 1}`, draft);
      mutateRoom((target) => {
        target.hotspots.push(hotspot);
      });
      select({ kind: 'hotspot', roomId: room.id, hotspotId: hotspot.id });
      toast('Hotspot created — add its interactions in the inspector', 'success');
    } else if (tool === 'walkable') {
      mutateRoom((target) => {
        target.walkable.push(draft);
      });
      toast('Walkable area added', 'success');
    } else if (tool === 'walkbehind') {
      const baseline = Math.max(...draft.map((point) => point.y));
      mutateRoom((target) => {
        target.walkBehind = [...(target.walkBehind || []), { polygon: draft, baseline }];
      });
      toast('Walk-behind added — tune its baseline in the inspector', 'success');
    }
    setDraft([]);
  }, [draft, mutateRoom, room, select, toast, tool]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (event.key === 'Escape') {
        setDraft([]);
        return;
      }
      if (event.key === 'Enter' && draft.length >= 3) {
        event.preventDefault();
        finishDraft();
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedHotspot) {
        event.preventDefault();
        deleteHotspot(selectedHotspot.id);
        return;
      }
      const key = event.key.toLowerCase();
      const toolMatch = TOOLS.find((t) => t.key.toLowerCase() === key);
      if (toolMatch && !event.ctrlKey && !event.metaKey) {
        setTool(toolMatch.id);
        setDraft([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [draft, finishDraft, selectedHotspot, deleteHotspot]);

  if (!room) return null;

  const toGame = (event: React.PointerEvent<SVGSVGElement>): Vec => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * width),
      y: Math.round(((event.clientY - rect.top) / Math.max(1, rect.height)) * height),
    };
  };

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    const point = clampPoint(toGame(event), width, height);
    setCursor(point);

    if (tool === 'hotspot' || tool === 'walkable' || tool === 'walkbehind') {
      if (draft.length >= 3 && distance(point, draft[0]) <= 10) {
        finishDraft();
        return;
      }
      const last = draft[draft.length - 1];
      if (last && distance(point, last) < 2) return;
      setDraft((current) => [...current, point]);
      return;
    }

    if (tool === 'start') {
      mutateRoom((target) => {
        target.playerStart = point;
      });
      select({ kind: 'room', roomId: room.id });
      toast(`Player start set to ${point.x}, ${point.y}`, 'success');
      return;
    }

    if (selectedHotspot) {
      if (distance(point, selectedHotspot.walkTo) <= 10) {
        dragRef.current = {
          kind: 'walkto',
          hotspotId: selectedHotspot.id,
          polygon: selectedHotspot.polygon.map((v) => ({ ...v })),
          started: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
      const vertexIndex = selectedHotspot.polygon.findIndex((v) => distance(v, point) <= 9);
      if (vertexIndex >= 0) {
        dragRef.current = {
          kind: 'vertex',
          hotspotId: selectedHotspot.id,
          index: vertexIndex,
          originalHotspot: selectedHotspot.polygon.map((v) => ({ ...v })),
          walkTo: { ...selectedHotspot.walkTo },
          started: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
      if (pointInPolygon(point, selectedHotspot.polygon)) {
        dragRef.current = {
          kind: 'move',
          hotspotId: selectedHotspot.id,
          startPoint: point,
          original: selectedHotspot.polygon.map((v) => ({ ...v })),
          originalWalk: { ...selectedHotspot.walkTo },
          started: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
    }

    const hit = [...room.hotspots].reverse().find((h) => pointInPolygon(point, h.polygon));
    if (hit) {
      select({ kind: 'hotspot', roomId: room.id, hotspotId: hit.id });
      dragRef.current = {
        kind: 'move',
        hotspotId: hit.id,
        startPoint: point,
        original: hit.polygon.map((v) => ({ ...v })),
        originalWalk: { ...hit.walkTo },
        started: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    select({ kind: 'room', roomId: room.id });
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const point = clampPoint(toGame(event), width, height);
    setCursor(point);
    const drag = dragRef.current;
    if (!drag) return;
    if (!drag.started) {
      beginHistory();
      drag.started = true;
    }
    let next: DragPreview = null;
    if (drag.kind === 'move') {
      const dx = point.x - drag.startPoint.x;
      const dy = point.y - drag.startPoint.y;
      const polygon = drag.original.map((v) => clampPoint({ x: v.x + dx, y: v.y + dy }, width, height));
      const walkTo = clampPoint(
        { x: drag.originalWalk.x + dx, y: drag.originalWalk.y + dy },
        width,
        height,
      );
      next = { hotspotId: drag.hotspotId, polygon, walkTo };
    } else if (drag.kind === 'vertex') {
      const polygon = drag.originalHotspot.map((v) => ({ ...v }));
      polygon[drag.index] = point;
      next = { hotspotId: drag.hotspotId, polygon, walkTo: drag.walkTo };
    } else if (drag.kind === 'walkto') {
      next = { hotspotId: drag.hotspotId, polygon: drag.polygon, walkTo: point };
    }
    previewRef.current = next;
    setDragPreview(next);
  };

  const commitDrag = () => {
    const drag = dragRef.current;
    const preview = previewRef.current;
    if (drag?.started && preview) {
      mutateRoom((target) => {
        const hotspot = target.hotspots.find((h) => h.id === preview.hotspotId);
        if (hotspot) {
          hotspot.polygon = preview.polygon;
          hotspot.walkTo = preview.walkTo;
        }
      }, false);
    }
    dragRef.current = null;
    previewRef.current = null;
    setDragPreview(null);
  };

  const endDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // pointer capture may already be released
      }
    }
    commitDrag();
  };

  const uploadBackground = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await optimizeImageDataUrl(file);
      update((p) => {
        const target = p.rooms.find((r) => r.id === room.id);
        if (target) target.background = dataUrl;
        compactProjectAssets(p);
      });
      toast('Background updated', 'success');
    } catch {
      toast('Could not read that image', 'error');
    }
  };

  const startCenter = room.playerStart;
  const draftLast = draft[draft.length - 1];
  const npcs = project.characters.filter((c) => c.startRoomId === room.id);
  const selectedPolygon =
    selectedHotspot && dragPreview?.hotspotId === selectedHotspot.id
      ? dragPreview.polygon
      : selectedHotspot?.polygon;
  const selectedWalkTo =
    selectedHotspot && dragPreview?.hotspotId === selectedHotspot.id
      ? dragPreview.walkTo
      : selectedHotspot?.walkTo;

  return (
    <div className="room-editor">
      <div className="editor-bar">
        <div className="tool-group" role="toolbar" aria-label="Room tools" title={activeTool.hint}>
          {TOOLS.map((item) => (
            <button
              key={item.id}
              className={`tool ${tool === item.id ? 'active' : ''}`}
              onClick={() => {
                setTool(item.id);
                setDraft([]);
              }}
              title={`${item.label} (${item.key})`}
            >
              <span>{item.label}</span>
              <kbd>{item.key}</kbd>
            </button>
          ))}
        </div>
        <span className="bar-hint">{activeTool.hint}</span>
        <Button size="sm" variant="ghost" onClick={() => setPlay(true, room.id)} title="Play starting in this room">
          <span className="play-glyph"><UiIcon name="play" size={11} /></span> From here
        </Button>
        <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
          Background…
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            void uploadBackground(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      <div className="stage-scroll" ref={wrapRef}>
        <div
          className="room-frame"
          style={{ width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            width={Math.max(1, Math.round(width * scale))}
            height={Math.max(1, Math.round(height * scale))}
            className={`room-svg tool-${tool}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={() => {
              setCursor(null);
              if (dragRef.current?.started) commitDrag();
              else dragRef.current = null;
            }}
            onDoubleClick={() => {
              if (draft.length >= 3) finishDraft();
            }}
            onContextMenu={(event) => event.preventDefault()}
          >
            <rect x={0} y={0} width={width} height={height} fill={room.placeholder || '#243447'} />
            {room.background ? (
              <image href={resolveAsset(project, room.background) ?? ''} x={0} y={0} width={width} height={height} preserveAspectRatio="none" />
            ) : (
              <g pointerEvents="none">
                <text
                  x={width / 2}
                  y={height / 2 - 4}
                  textAnchor="middle"
                  fontSize={14}
                  fill="rgba(255,255,255,0.5)"
                  fontFamily="system-ui, sans-serif"
                >
                  No background yet
                </text>
                <text
                  x={width / 2}
                  y={height / 2 + 16}
                  textAnchor="middle"
                  fontSize={10}
                  fill="rgba(255,255,255,0.32)"
                  fontFamily="system-ui, sans-serif"
                >
                  Use “Background…” to import a picture
                </text>
              </g>
            )}

            <g pointerEvents="none">
              {room.walkable.map((polygon, index) => (
                <polygon
                  key={`walk-${index}`}
                  points={polygonPoints(polygon)}
                  fill="rgba(79, 209, 197, 0.1)"
                  stroke="rgba(79, 209, 197, 0.65)"
                  strokeWidth={1}
                  strokeDasharray="6 4"
                />
              ))}
            </g>

            <g pointerEvents="none">
              {(room.walkBehind ?? []).map((mask, index) => {
                const xs = mask.polygon.map((point) => point.x);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                return (
                  <g key={`behind-${index}`}>
                    <polygon
                      points={polygonPoints(mask.polygon)}
                      fill="rgba(192, 132, 252, 0.13)"
                      stroke="rgba(192, 132, 252, 0.8)"
                      strokeWidth={1}
                      strokeDasharray="5 4"
                    />
                    <line
                      x1={minX}
                      y1={mask.baseline}
                      x2={maxX}
                      y2={mask.baseline}
                      stroke="#c084fc"
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                    />
                    <text
                      x={(minX + maxX) / 2}
                      y={mask.baseline - 4}
                      textAnchor="middle"
                      fontSize={8}
                      fontFamily="system-ui, sans-serif"
                      fill="#e9d5ff"
                      stroke="rgba(6, 10, 16, 0.9)"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      BEHIND {index + 1}
                    </text>
                  </g>
                );
              })}
            </g>

            <g pointerEvents="none">
              {room.hotspots.map((hotspot) => {
                const preview = dragPreview?.hotspotId === hotspot.id ? dragPreview.polygon : hotspot.polygon;
                const center = centroid(preview);
                const active = selectedHotspot?.id === hotspot.id;
                return (
                  <g key={hotspot.id}>
                    <polygon
                      points={polygonPoints(preview)}
                      fill={active ? 'rgba(240, 180, 41, 0.22)' : 'rgba(86, 160, 230, 0.12)'}
                      stroke={active ? '#f0b429' : 'rgba(120, 185, 245, 0.75)'}
                      strokeWidth={active ? 1.6 : 1}
                    />
                    <text
                      x={center.x}
                      y={center.y}
                      textAnchor="middle"
                      fontSize={10}
                      fontFamily="system-ui, sans-serif"
                      fill="#f6fafd"
                      stroke="rgba(6, 10, 16, 0.9)"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {hotspot.name}
                    </text>
                  </g>
                );
              })}
            </g>

            <g pointerEvents="none">
              {npcs.map((character) => (
                <g key={character.id}>
                  <circle
                    cx={character.startPos.x}
                    cy={character.startPos.y}
                    r={9}
                    fill="rgba(79, 209, 197, 0.18)"
                    stroke="#4fd1c5"
                    strokeWidth={1}
                    strokeDasharray="3 2"
                  />
                  <text
                    x={character.startPos.x}
                    y={character.startPos.y + 3}
                    textAnchor="middle"
                    fontSize={8}
                    fill="#4fd1c5"
                    fontFamily="system-ui, sans-serif"
                  >
                    {character.name.charAt(0)}
                  </text>
                  <text
                    x={character.startPos.x + 13}
                    y={character.startPos.y + 3}
                    fontSize={8}
                    fill="rgba(215, 235, 245, 0.75)"
                    fontFamily="system-ui, sans-serif"
                  >
                    {character.name}
                  </text>
                </g>
              ))}
            </g>

            <g pointerEvents="none">
              <circle cx={startCenter.x} cy={startCenter.y} r={10} fill="rgba(240, 180, 41, 0.16)" stroke="#f0b429" strokeWidth={1.4} />
              <circle cx={startCenter.x} cy={startCenter.y} r={3} fill="#f0b429" />
              <text
                x={startCenter.x}
                y={startCenter.y - 15}
                textAnchor="middle"
                fontSize={8}
                fill="#f0b429"
                stroke="rgba(6, 10, 16, 0.9)"
                strokeWidth={3}
                paintOrder="stroke"
                fontFamily="system-ui, sans-serif"
              >
                START
              </text>
            </g>

            {selectedHotspot && selectedPolygon && selectedWalkTo && (
              <g pointerEvents="none">
                <line
                  x1={centroid(selectedPolygon).x}
                  y1={centroid(selectedPolygon).y}
                  x2={selectedWalkTo.x}
                  y2={selectedWalkTo.y}
                  stroke="#f0b429"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={selectedWalkTo.x}
                  cy={selectedWalkTo.y}
                  r={8}
                  fill="rgba(240, 180, 41, 0.16)"
                  stroke="#f0b429"
                  strokeWidth={1.3}
                />
                <circle cx={selectedWalkTo.x} cy={selectedWalkTo.y} r={2.4} fill="#f0b429" />
                <text
                  x={selectedWalkTo.x}
                  y={selectedWalkTo.y - 12}
                  textAnchor="middle"
                  fontSize={8}
                  fill="#f0b429"
                  stroke="rgba(6, 10, 16, 0.9)"
                  strokeWidth={3}
                  paintOrder="stroke"
                  fontFamily="system-ui, sans-serif"
                >
                  WALK TO
                </text>
                {selectedPolygon.map((vertex, index) => (
                  <rect
                    key={`v-${index}`}
                    x={vertex.x - 3.5}
                    y={vertex.y - 3.5}
                    width={7}
                    height={7}
                    fill="#ffffff"
                    stroke="#0b0f14"
                    strokeWidth={1}
                  />
                ))}
              </g>
            )}

            {draft.length > 0 && (
              <g pointerEvents="none">
                <polyline
                  points={polygonPoints(draft)}
                  fill={
                    tool === 'walkable'
                      ? 'rgba(79, 209, 197, 0.12)'
                      : tool === 'walkbehind'
                        ? 'rgba(192, 132, 252, 0.14)'
                        : 'rgba(240, 180, 41, 0.14)'
                  }
                  stroke={draftColor}
                  strokeWidth={1.5}
                />
                {cursor && draftLast && (
                  <line
                    x1={draftLast.x}
                    y1={draftLast.y}
                    x2={cursor.x}
                    y2={cursor.y}
                    stroke={draftColor}
                    strokeWidth={1}
                    strokeDasharray="2 3"
                  />
                )}
                {draft.map((point, index) => (
                  <circle
                    key={`draft-${index}`}
                    cx={point.x}
                    cy={point.y}
                    r={index === 0 ? 4.5 : 2.5}
                    fill={index === 0 ? '#f0b429' : '#ffffff'}
                    stroke="#0b0f14"
                    strokeWidth={1}
                  />
                ))}
                {cursor && (
                  <g>
                    <circle cx={cursor.x} cy={cursor.y} r={4} fill="none" stroke="#ffffff" strokeWidth={1} />
                    <text
                      x={cursor.x + 10}
                      y={cursor.y - 8}
                      fontSize={9}
                      fill="#ffffff"
                      stroke="rgba(6, 10, 16, 0.9)"
                      strokeWidth={3}
                      paintOrder="stroke"
                      fontFamily="system-ui, sans-serif"
                    >
                      {draft.length >= 3 ? 'Click first point or press Enter to close' : 'Click to place points'}
                    </text>
                  </g>
                )}
              </g>
            )}
          </svg>
        </div>
      </div>

      <div className="editor-foot">
        <span className="legend">
          <span className="legend-item"><i className="swatch swatch-teal" /> walkable</span>
          <span className="legend-item"><i className="swatch swatch-blue" /> hotspot</span>
          <span className="legend-item"><i className="swatch swatch-violet" /> walk-behind</span>
          <span className="legend-item"><i className="swatch swatch-gold" /> start / walk-to</span>
        </span>
        <span className="legend meta">
          {width}×{height} · {room.hotspots.length} hotspots · {room.walkable.length} walkable areas ·{' '}
          {(room.walkBehind ?? []).length} walk-behinds · {Math.round(scale * 100)}%
        </span>
      </div>
    </div>
  );
}
