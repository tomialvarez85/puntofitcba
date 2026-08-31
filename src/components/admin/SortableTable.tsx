"use client";

import { useState, type ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Loader2 } from "lucide-react";

export type SortableColumn<T> = {
  header: string;
  cell: (item: T) => ReactNode;
  className?: string;
};

type SortableRowItem = { id: string; display_order: number };

type SortableTableProps<T extends SortableRowItem> = {
  items: T[];
  columns: SortableColumn<T>[];
  onReorder: (newOrder: { id: string; display_order: number }[]) => Promise<void>;
};

function sortByDisplayOrder<T extends SortableRowItem>(list: T[]): T[] {
  return [...list].sort((a, b) => a.display_order - b.display_order);
}

export default function SortableTable<T extends SortableRowItem>({ items, columns, onReorder }: SortableTableProps<T>) {
  const [orderedItems, setOrderedItems] = useState<T[]>(() => sortByDisplayOrder(items));
  const [previousItems, setPreviousItems] = useState(items);
  const [isSaving, setIsSaving] = useState(false);

  if (items !== previousItems) {
    setPreviousItems(items);
    setOrderedItems(sortByDisplayOrder(items));
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const persistOrder = async (next: T[]) => {
    setOrderedItems(next);
    setIsSaving(true);

    try {
      await onReorder(next.map((item, index) => ({ id: item.id, display_order: index + 1 })));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (isSaving) {
      return;
    }

    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = orderedItems.findIndex((item) => item.id === active.id);
    const newIndex = orderedItems.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    void persistOrder(arrayMove(orderedItems, oldIndex, newIndex));
  };

  const handlePositionChange = (itemId: string, rawValue: string) => {
    if (isSaving) {
      return;
    }

    const currentIndex = orderedItems.findIndex((item) => item.id === itemId);
    if (currentIndex === -1) {
      return;
    }

    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) {
      return;
    }

    const targetIndex = Math.min(Math.max(Math.round(parsed) - 1, 0), orderedItems.length - 1);
    if (targetIndex === currentIndex) {
      return;
    }

    void persistOrder(arrayMove(orderedItems, currentIndex, targetIndex));
  };

  return (
    <div className="space-y-3">
      {isSaving ? (
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          Guardando orden...
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-800/70 shadow-xl">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-700 text-sm">
            <thead className="bg-zinc-900/70 text-left text-zinc-400">
              <tr>
                <th className="w-20 px-4 py-3 font-medium">Orden</th>
                {columns.map((column) => (
                  <th key={column.header} className={`px-4 py-3 font-medium ${column.className ?? ""}`}>
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={orderedItems.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                <tbody className="divide-y divide-zinc-700">
                  {orderedItems.map((item, index) => (
                    <SortableRow
                      key={item.id}
                      item={item}
                      position={index + 1}
                      columns={columns}
                      disabled={isSaving}
                      onPositionChange={(value) => handlePositionChange(item.id, value)}
                    />
                  ))}
                </tbody>
              </SortableContext>
            </DndContext>
          </table>
        </div>
      </div>
    </div>
  );
}

type SortableRowProps<T extends SortableRowItem> = {
  item: T;
  position: number;
  columns: SortableColumn<T>[];
  disabled: boolean;
  onPositionChange: (value: string) => void;
};

function SortableRow<T extends SortableRowItem>({ item, position, columns, disabled, onPositionChange }: SortableRowProps<T>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const [positionInput, setPositionInput] = useState(String(position));
  const [previousPosition, setPreviousPosition] = useState(position);

  if (position !== previousPosition) {
    setPreviousPosition(position);
    setPositionInput(String(position));
  }

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const commitPosition = () => {
    if (positionInput.trim() !== String(position)) {
      onPositionChange(positionInput);
    }
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`hover:bg-zinc-700/70 ${isDragging ? "relative z-10 bg-zinc-700/90 shadow-lg" : ""}`}
    >
      <td className="px-4 py-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            disabled={disabled}
            aria-label="Arrastrar para reordenar"
            className="touch-none text-zinc-500 transition hover:text-zinc-300 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GripVertical size={16} />
          </button>
          <input
            type="number"
            min={1}
            value={positionInput}
            disabled={disabled}
            onChange={(event) => setPositionInput(event.target.value)}
            onBlur={commitPosition}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitPosition();
                event.currentTarget.blur();
              }
            }}
            className="w-14 rounded-md border border-zinc-600 bg-zinc-900 px-2 py-1 text-center text-xs text-white outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </td>
      {columns.map((column) => (
        <td key={column.header} className={`px-4 py-4 ${column.className ?? ""}`}>
          {column.cell(item)}
        </td>
      ))}
    </tr>
  );
}
