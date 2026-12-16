import { useRef, useEffect, useCallback, useImperativeHandle, forwardRef, useState } from 'react';
import type { Person, NodePosition, UnionHitArea, Theme } from '../types';
import { getInitials, getGenderColor, getLineageMap } from '../treeUtils';
import {
  UserPlus,
  Heart,
  Users,
  Pencil,
  Trash2,
} from 'lucide-react';

export interface TreeCanvasHandle {
  fitToScreen: () => void;
  centerOnNode: (id: string) => void;
}

interface TreeCanvasProps {
  theme: Theme;
  canEdit: boolean;
  people: Person[];
  positions: Map<string, NodePosition>;
  selectedId: string | null;
  hoveredId: string | null;
  hideSpouses: boolean;
  highlightSet: Set<string> | null;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onAddChild: (parentId: string) => void;
  onAddSpouse: (personId: string) => void;
  onAddParent: (childId: string) => void;
  onEditPerson: (id: string) => void;
  onDeletePerson: (id: string) => void;
  nodeWidth: number;
  nodeHeight: number;
}

interface DragState {
  isDragging: boolean;
  startX: number;
  startY: number;
  startOffsetX: number;
  startOffsetY: number;
  moved: boolean;
}

interface ContextMenuState {
  x: number;
  y: number;
  personId: string;
}

const TreeCanvas = forwardRef<TreeCanvasHandle, TreeCanvasProps>((props, ref) => {
  const {
    theme,
    canEdit,
    people,
    positions,
    selectedId,
    hoveredId,
    hideSpouses,
    highlightSet,
    onSelect,
    onHover,
    onAddChild,
    onAddSpouse,
    onAddParent,
    onEditPerson,
    onDeletePerson,
    nodeWidth,
    nodeHeight,
  } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const viewRef = useRef({ scale: 1, offsetX: 0, offsetY: 0 });
  const dragRef = useRef<DragState>({ isDragging: false, startX: 0, startY: 0, startOffsetX: 0, startOffsetY: 0, moved: false });
  const pinchRef = useRef({ dist: 0, scale: 1 });
  const unionHitsRef = useRef<UnionHitArea[]>([]);
  const imageCacheRef = useRef<
    Map<string, { img: HTMLImageElement; status: 'loading' | 'loaded' | 'error' }>
  >(new Map());
  const drawRef = useRef<() => void>(() => {});
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const themeRef = useRef(theme);
  const peopleRef = useRef(people);
  const positionsRef = useRef(positions);
  const selectedRef = useRef(selectedId);
  const hoveredRef = useRef(hoveredId);
  const hideSpousesRef = useRef(hideSpouses);
  const highlightRef = useRef(highlightSet);

  themeRef.current = theme;
  peopleRef.current = people;
  positionsRef.current = positions;
  selectedRef.current = selectedId;
  hoveredRef.current = hoveredId;
  hideSpousesRef.current = hideSpouses;
  highlightRef.current = highlightSet;

  const getP = useCallback((id: string) => peopleRef.current.find((p) => p.id === id), []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width;
    const h = canvas.height;
    const { scale, offsetX, offsetY } = viewRef.current;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const positionsMap = positionsRef.current;
    const ppl = peopleRef.current;
    const activeIds = new Set(positionsMap.keys());
    const isDark = themeRef.current === 'dark';

    const palette = isDark
      ? {
          unionLine: 'rgba(148, 163, 184, 0.6)',
          unionDotFill: 'rgba(15, 23, 42, 0.9)',
          unionDotStroke: 'rgba(148, 163, 184, 0.8)',
          childLine: 'rgba(148, 163, 184, 0.5)',
          singleParentLine: 'rgba(148, 163, 184, 0.4)',
          cardFill: 'rgba(30, 41, 59, 0.95)',
          cardFillMarriedIn: 'rgba(30, 41, 59, 0.92)',
          cardBorder: 'rgba(255, 255, 255, 0.12)',
          cardBorderHover: 'rgba(255, 255, 255, 0.4)',
          cardBorderSelected: '#38bdf8',
          cardBorderHighlight: 'rgba(250, 204, 21, 0.6)',
          cardShadowSelected: 'rgba(56, 189, 248, 0.6)',
          cardShadowHover: 'rgba(255, 255, 255, 0.2)',
          cardShadowDefault: null as string | null,
          nameText: '#f1f5f9',
          lifespanText: 'rgba(148, 163, 184, 0.9)',
          birthPlaceText: 'rgba(100, 116, 139, 0.8)',
          spouseLabel: 'rgba(168, 85, 247, 0.8)',
          descendantStar: 'rgba(250, 204, 21, 0.9)',
        }
      : {
          unionLine: 'rgba(100, 116, 139, 0.6)',
          unionDotFill: 'rgba(255, 255, 255, 0.95)',
          unionDotStroke: 'rgba(100, 116, 139, 0.85)',
          childLine: 'rgba(100, 116, 139, 0.5)',
          singleParentLine: 'rgba(100, 116, 139, 0.45)',
          cardFill: 'rgba(255, 255, 255, 0.98)',
          cardFillMarriedIn: 'rgba(248, 250, 252, 0.98)',
          cardBorder: 'rgba(15, 23, 42, 0.12)',
          cardBorderHover: 'rgba(14, 165, 233, 0.55)',
          cardBorderSelected: '#0284c7',
          cardBorderHighlight: 'rgba(234, 179, 8, 0.75)',
          cardShadowSelected: 'rgba(14, 165, 233, 0.4)',
          cardShadowHover: 'rgba(15, 23, 42, 0.16)',
          cardShadowDefault: 'rgba(15, 23, 42, 0.08)',
          nameText: '#0f172a',
          lifespanText: 'rgba(71, 85, 105, 0.95)',
          birthPlaceText: 'rgba(100, 116, 139, 0.9)',
          spouseLabel: 'rgba(147, 51, 234, 0.9)',
          descendantStar: 'rgba(217, 119, 6, 0.95)',
        };

    unionHitsRef.current = [];

    // Track which children already have lines drawn from a union
    const childrenDrawnFromUnion = new Set<string>();

    // Draw spouse unions and their children
    const drawUnion = (p1Id: string, p2Id: string) => {
      const p1 = positionsMap.get(p1Id);
      const p2 = positionsMap.get(p2Id);
      if (!p1 || !p2) return;

      const x1 = p1.x + nodeWidth / 2;
      const y1 = p1.y + nodeHeight / 2;
      const x2 = p2.x + nodeWidth / 2;
      const y2 = p2.y + nodeHeight / 2;

      const ux = (x1 + x2) / 2;
      const uy = (y1 + y2) / 2;

      ctx.strokeStyle = palette.unionLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(ux, uy);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = palette.unionDotFill;
      ctx.strokeStyle = palette.unionDotStroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ux, uy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      unionHitsRef.current.push({ x: ux, y: uy, r: 14, parentIds: [p1Id, p2Id] });

      const children = ppl.filter((c) => {
        const hasP1 = c.parents.includes(p1Id);
        const hasP2 = c.parents.includes(p2Id);
        return hasP1 && hasP2;
      });

      children.forEach((child) => {
        if (!activeIds.has(child.id)) return;
        childrenDrawnFromUnion.add(child.id);
        const cp = positionsMap.get(child.id);
        if (!cp) return;
        const cx = cp.x + nodeWidth / 2;
        const cy = cp.y;

        ctx.strokeStyle = palette.childLine;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ctx.lineTo(ux, cy - 40);
        ctx.lineTo(cx, cy - 40);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      });
    };

    const drawnUnions = new Set<string>();
    ppl.forEach((p) => {
      if (!activeIds.has(p.id)) return;
      p.spouses.forEach((sid) => {
        if (!activeIds.has(sid)) return;
        const key = [p.id, sid].sort().join('|');
        if (drawnUnions.has(key)) return;
        drawnUnions.add(key);
        drawUnion(p.id, sid);
      });
    });

    // Draw parent-child lines for anyone not already drawn from a union
    // (single parents, or when one spouse is hidden)
    ppl.forEach((p) => {
      if (!activeIds.has(p.id)) return;
      if (p.parents.length === 0) return;
      if (childrenDrawnFromUnion.has(p.id)) return;

      const visibleParents = p.parents.filter((pid) => activeIds.has(pid));
      if (visibleParents.length === 0) return;

      const parentPos = positionsMap.get(visibleParents[0]);
      const childPos = positionsMap.get(p.id);
      if (!parentPos || !childPos) return;

      const px = parentPos.x + nodeWidth / 2;
      const py = parentPos.y + nodeHeight;
      const cx = childPos.x + nodeWidth / 2;
      const cy = childPos.y;

      ctx.strokeStyle = palette.singleParentLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + 30);
      ctx.lineTo(cx, py + 30);
      ctx.lineTo(cx, cy);
      ctx.stroke();
    });

    const { bloodline, marriedInSpouses } = getLineageMap(ppl);

    positionsMap.forEach((pos, id) => {
      const person = getP(id);
      if (!person) return;

      const isHovered = hoveredRef.current === id;
      const isSelected = selectedRef.current === id;
      const isHighlighted = highlightRef.current?.has(id) ?? false;
      const isMarriedIn = marriedInSpouses.has(id) && !bloodline.has(id);

      const x = pos.x;
      const y = pos.y;

      ctx.save();

      if (isSelected) {
        ctx.shadowColor = palette.cardShadowSelected;
        ctx.shadowBlur = 20;
      } else if (isHovered) {
        ctx.shadowColor = palette.cardShadowHover;
        ctx.shadowBlur = 12;
      } else if (palette.cardShadowDefault) {
        ctx.shadowColor = palette.cardShadowDefault;
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
      }

      const cardRadius = 12;
      ctx.fillStyle = isMarriedIn ? palette.cardFillMarriedIn : palette.cardFill;
      ctx.strokeStyle = isSelected
        ? palette.cardBorderSelected
        : isHovered
        ? palette.cardBorderHover
        : isHighlighted
        ? palette.cardBorderHighlight
        : palette.cardBorder;
      ctx.lineWidth = isSelected ? 2.5 : 1.5;

      roundRect(ctx, x, y, nodeWidth, nodeHeight, cardRadius);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      const avatarSize = 52;
      const avatarX = x + 10;
      const avatarY = y + (nodeHeight - avatarSize) / 2;

      ctx.save();
      roundRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 26);
      ctx.clip();

      let drewPhoto = false;
      if (person.avatarUrl) {
        const cache = imageCacheRef.current;
        let entry = cache.get(person.avatarUrl);
        if (!entry) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          entry = { img, status: 'loading' };
          cache.set(person.avatarUrl, entry);
          img.onload = () => {
            entry!.status = 'loaded';
            drawRef.current();
          };
          img.onerror = () => {
            entry!.status = 'error';
            drawRef.current();
          };
          img.src = person.avatarUrl;
        }

        if (entry.status === 'loaded' && entry.img.naturalWidth > 0 && entry.img.naturalHeight > 0) {
          try {
            drawImageCover(ctx, entry.img, avatarX, avatarY, avatarSize, avatarSize);
            drewPhoto = true;
          } catch {
            drewPhoto = false;
          }
        }
      }

      if (!drewPhoto) {
        const grad = ctx.createLinearGradient(avatarX, avatarY, avatarX + avatarSize, avatarY + avatarSize);
        grad.addColorStop(0, getGenderColor(person.gender));
        grad.addColorStop(1, adjustColor(getGenderColor(person.gender), -30));
        ctx.fillStyle = grad;
        ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getInitials(person), avatarX + avatarSize / 2, avatarY + avatarSize / 2);
      }

      ctx.restore();

      ctx.strokeStyle = getGenderColor(person.gender);
      ctx.lineWidth = 2;
      roundRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 26);
      ctx.stroke();

      const textX = avatarX + avatarSize + 12;
      const textW = nodeWidth - avatarSize - 22;

      ctx.fillStyle = palette.nameText;
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const fullName = `${person.firstName} ${person.lastName}`;
      ctx.fillText(truncate(ctx, fullName, textW), textX, y + 18);

      const lifespan = formatLifespan(person.birthDate, person.deathDate);
      ctx.fillStyle = palette.lifespanText;
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncate(ctx, lifespan, textW), textX, y + 40);

      if (person.birthPlace) {
        ctx.fillStyle = palette.birthPlaceText;
        ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(truncate(ctx, person.birthPlace, textW), textX, y + 58);
      }

      if (isMarriedIn) {
        ctx.fillStyle = palette.spouseLabel;
        ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('SPOUSE', textX, y + nodeHeight - 14);
      }

      // Asterisk for descendants (has parents in the tree = not 1st generation)
      if (person.parents && person.parents.length > 0) {
        ctx.fillStyle = palette.descendantStar;
        ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText('*', x + nodeWidth - 8, y + 4);
      }

      ctx.restore();
    });

    ctx.restore();
  }, [getP, nodeWidth, nodeHeight]);

  drawRef.current = draw;

  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    draw();
  }, [draw]);

  useEffect(() => {
    resize();
    const ro = new ResizeObserver(() => resize());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [resize]);

  useEffect(() => { draw(); }, [draw, theme, people, positions, selectedId, hoveredId, hideSpouses, highlightSet]);

  const screenToWorld = useCallback((sx: number, sy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = viewRef.current;
    return {
      x: (sx - rect.left - offsetX) / scale,
      y: (sy - rect.top - offsetY) / scale,
    };
  }, []);

  const hitTestNode = useCallback((wx: number, wy: number): string | null => {
    const positionsMap = positionsRef.current;
    let hit: string | null = null;
    positionsMap.forEach((pos, id) => {
      if (hit) return;
      if (wx >= pos.x && wx <= pos.x + nodeWidth && wy >= pos.y && wy <= pos.y + nodeHeight) {
        hit = id;
      }
    });
    return hit;
  }, [nodeWidth, nodeHeight]);

  const hitTestUnion = useCallback((wx: number, wy: number): UnionHitArea | null => {
    for (const u of unionHitsRef.current) {
      const dx = wx - u.x;
      const dy = wy - u.y;
      if (Math.sqrt(dx * dx + dy * dy) <= u.r) return u;
    }
    return null;
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) {
      dragRef.current = {
        isDragging: true,
        startX: e.clientX,
        startY: e.clientY,
        startOffsetX: viewRef.current.offsetX,
        startOffsetY: viewRef.current.offsetY,
        moved: false,
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const drag = dragRef.current;
    if (drag.isDragging) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
      viewRef.current.offsetX = drag.startOffsetX + dx;
      viewRef.current.offsetY = drag.startOffsetY + dy;
      draw();
    } else {
      const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);
      const hit = hitTestNode(wx, wy);
      onHover(hit);
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.cursor = hit ? 'pointer' : 'grab';
      }
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const drag = dragRef.current;
    if (drag.isDragging && !drag.moved) {
      const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);
      const hit = hitTestNode(wx, wy);
      if (hit) {
        onSelect(hit);
      } else {
        const union = hitTestUnion(wx, wy);
        if (union) {
          onSelect(union.parentIds[0]);
        } else {
          onSelect(null);
        }
      }
    }
    dragRef.current.isDragging = false;
  };

  const handleMouseLeave = () => {
    dragRef.current.isDragging = false;
    onHover(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const delta = -e.deltaY * 0.001;
    const newScale = Math.max(0.15, Math.min(3, viewRef.current.scale * (1 + delta)));
    const oldScale = viewRef.current.scale;

    const worldX = (mx - viewRef.current.offsetX) / oldScale;
    const worldY = (my - viewRef.current.offsetY) / oldScale;

    viewRef.current.scale = newScale;
    viewRef.current.offsetX = mx - worldX * newScale;
    viewRef.current.offsetY = my - worldY * newScale;
    draw();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestNode(wx, wy);
    if (hit) {
      setContextMenu({ x: e.clientX, y: e.clientY, personId: hit });
    }
  };

  const closeContextMenu = () => setContextMenu(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      dragRef.current = {
        isDragging: true,
        startX: t.clientX,
        startY: t.clientY,
        startOffsetX: viewRef.current.offsetX,
        startOffsetY: viewRef.current.offsetY,
        moved: false,
      };
    } else if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      pinchRef.current.dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchRef.current.scale = viewRef.current.scale;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && dragRef.current.isDragging) {
      const t = e.touches[0];
      const dx = t.clientX - dragRef.current.startX;
      const dy = t.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
      viewRef.current.offsetX = dragRef.current.startOffsetX + dx;
      viewRef.current.offsetY = dragRef.current.startOffsetY + dy;
      draw();
    } else if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const ratio = dist / pinchRef.current.dist;
      const newScale = Math.max(0.15, Math.min(3, pinchRef.current.scale * ratio));
      viewRef.current.scale = newScale;
      draw();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const drag = dragRef.current;
    if (drag.isDragging && !drag.moved && e.changedTouches.length === 1) {
      const t = e.changedTouches[0];
      const { x: wx, y: wy } = screenToWorld(t.clientX, t.clientY);
      const hit = hitTestNode(wx, wy);
      if (hit) onSelect(hit);
      else onSelect(null);
    }
    dragRef.current.isDragging = false;
  };

  useImperativeHandle(ref, () => ({
    fitToScreen: () => {
      const positionsMap = positionsRef.current;
      const canvas = canvasRef.current;
      if (!canvas || positionsMap.size === 0) return;
      const rect = canvas.getBoundingClientRect();
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      positionsMap.forEach((p) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x + nodeWidth);
        maxY = Math.max(maxY, p.y + nodeHeight);
      });
      const padding = 80;
      const treeW = maxX - minX + padding * 2;
      const treeH = maxY - minY + padding * 2;
      const scaleX = rect.width / treeW;
      const scaleY = rect.height / treeH;
      const scale = Math.min(scaleX, scaleY, 1);
      viewRef.current.scale = scale;
      viewRef.current.offsetX = (rect.width - (maxX - minX) * scale) / 2 - minX * scale;
      viewRef.current.offsetY = (rect.height - (maxY - minY) * scale) / 2 - minY * scale;
      draw();
    },
    centerOnNode: (id: string) => {
      const pos = positionsRef.current.get(id);
      const canvas = canvasRef.current;
      if (!pos || !canvas) return;
      const rect = canvas.getBoundingClientRect();
      const { scale } = viewRef.current;
      viewRef.current.offsetX = rect.width / 2 - (pos.x + nodeWidth / 2) * scale;
      viewRef.current.offsetY = rect.height / 2 - (pos.y + nodeHeight / 2) * scale;
      draw();
    },
  }));

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ cursor: 'grab' }}
      />
      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={closeContextMenu}
            onContextMenu={(e) => { e.preventDefault(); closeContextMenu(); }}
          />
          <div
            className="fixed z-50 glass-panel-light rounded-xl shadow-2xl py-2 w-52 animate-fade-in"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <ContextMenuItem icon={<UserPlus size={16} />} label="Add Child" onClick={() => { onAddChild(contextMenu.personId); closeContextMenu(); }} />
            <ContextMenuItem icon={<Heart size={16} />} label="Add Spouse" onClick={() => { onAddSpouse(contextMenu.personId); closeContextMenu(); }} />
            <ContextMenuItem icon={<Users size={16} />} label="Add Parent" onClick={() => { onAddParent(contextMenu.personId); closeContextMenu(); }} />
            <div className="h-px bg-slate-200 dark:bg-slate-700 my-1" />
            <ContextMenuItem icon={<Pencil size={16} />} label="Edit" onClick={() => { onEditPerson(contextMenu.personId); closeContextMenu(); }} />
            <ContextMenuItem icon={<Trash2 size={16} />} label="Delete" danger onClick={() => { onDeletePerson(contextMenu.personId); closeContextMenu(); }} />
          </div>
        </>
      )}
    </div>
  );
});

function ContextMenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${
        danger
          ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50'
      }`}
    >
      <span className="w-4 h-4 flex items-center justify-center">{icon}</span>
      {label}
    </button>
  );
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 0 && ctx.measureText(t + '...').width > maxWidth) {
    t = t.slice(0, -1);
  }
  return t + '...';
}

function formatLifespan(birth: string, death?: string): string {
  if (!birth) return '';
  const b = parseYearStr(birth);
  if (death) {
    const d = parseYearStr(death);
    return `${b} - ${d}`;
  }
  return `b. ${b}`;
}

function parseYearStr(val: string): string {
  const m = val.match(/\b(1\d{3}|2\d{3})\b/);
  return m ? m[1] : val;
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

TreeCanvas.displayName = 'TreeCanvas';
export default TreeCanvas;
