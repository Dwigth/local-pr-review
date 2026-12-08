interface CounterProps {
  value: number;
}

export function Counter({ value }: CounterProps) {
  return <span className="Counter">{value.toLocaleString('en-US')}</span>;
}
