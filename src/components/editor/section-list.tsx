"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Copy, Eye, EyeOff, GripVertical, Trash2 } from "lucide-react";
import { getBlockDefinition } from "@/blocks/definitions";
import type { Block } from "@/lib/schema";
import { cn } from "@/lib/utils";

interface Props {
  blocks: Block[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (blocks: Block[]) => void;
  onDuplicate: (id: string) => void;
}

/** Drag handles reorder with a pointer; focus a handle and use Space, arrow keys, Space to reorder by keyboard. */
export function SectionList({ blocks, selectedId, onSelect, onChange, onDuplicate }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = blocks.findIndex((b) => b.id === e.active.id);
    const to = blocks.findIndex((b) => b.id === e.over!.id);
    onChange(arrayMove(blocks, from, to));
  };
  const label = (b: Block) => b.title || getBlockDefinition(b.type)?.label || b.type;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${label(blocks.find((b) => b.id === active.id)!)}.`,
          onDragOver: ({ over }) => (over ? `Over position ${blocks.findIndex((b) => b.id === over.id) + 1} of ${blocks.length}.` : ""),
          onDragEnd: ({ over }) => (over ? `Dropped at position ${blocks.findIndex((b) => b.id === over.id) + 1}.` : "Dropped."),
          onDragCancel: () => "Reordering cancelled.",
        },
      }}>
      <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-1.5" aria-label="Sections">
          {blocks.map((b) => (
            <Row key={b.id} block={b} label={label(b)} selected={b.id === selectedId} onSelect={() => onSelect(b.id)}
              onToggle={() => onChange(blocks.map((x) => (x.id === b.id ? { ...x, visible: !x.visible } : x)))}
              onDelete={() => { if (confirm(`Delete the "${label(b)}" section? Its content will be removed.`)) onChange(blocks.filter((x) => x.id !== b.id)); }}
              onDuplicate={() => onDuplicate(b.id)} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Row({ block, label, selected, onSelect, onToggle, onDelete, onDuplicate }: { block: Block; label: string; selected: boolean; onSelect: () => void; onToggle: () => void; onDelete: () => void; onDuplicate: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const def = getBlockDefinition(block.type);
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("group flex items-center gap-1 rounded-lg border bg-card px-1 py-1 text-sm", selected && "border-primary ring-1 ring-primary", isDragging && "z-10 shadow-lg", !block.visible && "opacity-60")}>
      <button type="button" className="cursor-grab rounded p-1 text-muted-foreground hover:bg-muted active:cursor-grabbing" aria-label={`Reorder ${label}`} {...attributes} {...listeners}>
        <GripVertical size={16} />
      </button>
      <button type="button" onClick={onSelect} className="min-w-0 flex-1 truncate rounded px-1 py-1 text-left">
        <span className="font-medium">{label}</span>
        {def && block.title && block.title !== def.label ? <span className="ml-1.5 text-xs text-muted-foreground">{def.label}</span> : null}
      </button>
      <button type="button" onClick={onToggle} className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label={block.visible ? `Hide ${label}` : `Show ${label}`} aria-pressed={!block.visible} title={block.visible ? "Hide" : "Show"}>
        {block.visible ? <Eye size={15} /> : <EyeOff size={15} />}
      </button>
      <button type="button" onClick={onDuplicate} className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label={`Duplicate ${label}`} title="Duplicate"><Copy size={15} /></button>
      <button type="button" onClick={onDelete} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" aria-label={`Delete ${label}`} title="Delete"><Trash2 size={15} /></button>
    </li>
  );
}
