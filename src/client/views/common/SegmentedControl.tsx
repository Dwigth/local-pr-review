import type { SegmentOption } from '../../../types';

interface SegmentedControlProps<TValue extends string> {
  label: string;
  options: SegmentOption<TValue>[];
  value: TValue;
  onChange: (value: TValue) => void;
}

export function SegmentedControl<TValue extends string>({ label, options, value, onChange }: SegmentedControlProps<TValue>) {
  return (
    <div className="SegmentedControl" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`SegmentedControl-item ${option.value === value ? 'is-selected' : ''}`}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
