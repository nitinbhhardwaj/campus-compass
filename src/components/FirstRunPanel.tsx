import React from 'react';

interface FirstRunPanelProps {
  onAddTask: () => void;
  onSetProteinGoal: () => void;
  onSetMonthlyBudget: () => void;
}

export const FirstRunPanel: React.FC<FirstRunPanelProps> = ({
  onAddTask,
  onSetProteinGoal,
  onSetMonthlyBudget,
}) => {
  return (
    <section
      className="block"
      aria-labelledby="first-run-heading"
      style={{
        marginTop: '28px',
        padding: '24px',
        border: '2px solid var(--ink)',
        borderRadius: '4px',
        background: 'var(--surface)',
      }}
    >
      <h2 id="first-run-heading" style={{ margin: '0 0 16px 0', fontSize: '20px' }}>
        Get started
      </h2>
      <ol
        style={{
          margin: 0,
          padding: 0,
          listStyle: 'none',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <li>
          <button
            type="button"
            className="chip active"
            onClick={onAddTask}
            style={{
              width: '100%',
              minHeight: '44px',
              justifyContent: 'flex-start',
              padding: '0 16px',
              fontSize: '14px',
              textAlign: 'left',
            }}
          >
            1. Add your first task
          </button>
        </li>
        <li>
          <button
            type="button"
            className="chip active"
            onClick={onSetProteinGoal}
            style={{
              width: '100%',
              minHeight: '44px',
              justifyContent: 'flex-start',
              padding: '0 16px',
              fontSize: '14px',
              textAlign: 'left',
            }}
          >
            2. Set your protein goal
          </button>
        </li>
        <li>
          <button
            type="button"
            className="chip active"
            onClick={onSetMonthlyBudget}
            style={{
              width: '100%',
              minHeight: '44px',
              justifyContent: 'flex-start',
              padding: '0 16px',
              fontSize: '14px',
              textAlign: 'left',
            }}
          >
            3. Set a monthly budget
          </button>
        </li>
      </ol>
    </section>
  );
};
