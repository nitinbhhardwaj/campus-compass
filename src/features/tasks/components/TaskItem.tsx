import React from 'react';
import { Task } from '../../../types/task';
import { isTaskCompletedOnDate, isTaskOverdue, computeStreak } from '../logic/taskLogic';
import { formatShortDate } from '../../../lib/dateUtils';
import { isExampleItem } from '../../../lib/exampleData';

interface TaskItemProps {
  task: Task;
  today: string;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

export const TaskItem: React.FC<TaskItemProps> = ({
  task,
  today,
  onToggle,
  onEdit,
  onDelete,
}) => {
  const isCompleted = isTaskCompletedOnDate(task, today);
  const overdue = isTaskOverdue(task, today);
  const isRecurring = task.recurrence !== 'none';
  const streak = isRecurring ? computeStreak(task, today) : 0;

  // Determine time badge matching mockup rail slot (Now, 5:30, Night, Late, etc.)
  const timeSlot = overdue
    ? 'Late'
    : task.priority === 1
    ? 'Now'
    : task.category === 'gym'
    ? '5:30'
    : task.category === 'skincare'
    ? 'Night'
    : task.category === 'chore'
    ? 'Day'
    : `P${task.priority}`;

  const categoryLabel = task.category.charAt(0).toUpperCase() + task.category.slice(1);

  return (
    <li className={task.priority === 1 ? 'p1' : ''}>
      <span className="time">{timeSlot}</span>
      <div className="t">
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {task.title}
          {isExampleItem(task.id) && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 5px',
                borderRadius: '4px',
                border: '1px solid var(--border)',
                background: 'var(--paper)',
                color: 'var(--muted)',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              Example
            </span>
          )}
        </strong>
        {overdue ? (
          <span className="late">{formatShortDate(task.dueDate)} · overdue</span>
        ) : (
          <span>
            {categoryLabel}
            {isRecurring
              ? ` · ${task.recurrence === 'daily' ? 'Daily' : 'Weekly'}${streak > 0 ? ` · ${streak} day streak` : ''}`
              : ` · due ${task.dueDate === today ? 'today' : formatShortDate(task.dueDate)}`}
          </span>
        )}
      </div>

      {/* Accessible edit & delete actions on the rail */}
      <div className="task-actions">
        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={`Edit ${task.title}`}
          className="task-action-btn"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(task.id)}
          aria-label={`Delete ${task.title}`}
          className="task-action-btn delete"
        >
          ×
        </button>
      </div>

      <input
        className="chk"
        type="checkbox"
        checked={isCompleted}
        onChange={() => onToggle(task.id)}
        aria-label={isCompleted ? `Mark ${task.title} incomplete` : `Mark ${task.title} done`}
      />
    </li>
  );
};
