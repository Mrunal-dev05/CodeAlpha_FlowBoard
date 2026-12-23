"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TaskItem } from "@/types/project";

interface CalendarViewProps {
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarView({ tasks, onSelectTask }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const { cells, label } = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const grid: Array<{ date: Date | null; key: string }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      grid.push({ date: null, key: `pad-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      grid.push({ date: d, key: d.toISOString().slice(0, 10) });
    }
    return {
      cells: grid,
      label: cursor.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      }),
    };
  }, [cursor]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      const key = task.dueDate.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [tasks]);

  return (
    <div className="rounded-organic border border-[var(--fb-border)] bg-[var(--fb-surface)] p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading text-base font-semibold">{label}</h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
            }
            className="p-1.5 rounded-lg border border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
            }
            className="p-1.5 rounded-lg border border-[var(--fb-border)] hover:bg-[var(--fb-surface-alt)]"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px bg-[var(--fb-border)] rounded-xl overflow-hidden border border-[var(--fb-border)]">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="bg-[var(--fb-surface-alt)] px-2 py-2 text-center text-xs font-medium text-[var(--fb-text-muted)]"
          >
            {day}
          </div>
        ))}

        {cells.map((cell) => {
          const dayTasks = cell.date ? tasksByDay.get(cell.key) ?? [] : [];
          return (
            <div
              key={cell.key}
              className="min-h-[104px] bg-[var(--fb-surface)] p-2 space-y-1"
            >
              {cell.date && (
                <span className="text-xs font-medium text-[var(--fb-text-muted)]">
                  {cell.date.getDate()}
                </span>
              )}
              {dayTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="block w-full truncate rounded-md bg-mint/70 dark:bg-forest/50 px-1.5 py-1 text-left text-[11px] font-medium text-forest dark:text-mint hover:opacity-85"
                >
                  {task.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
