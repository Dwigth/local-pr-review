import { DateFormatter } from '../../models/DateFormatter';

interface RelativeTimeProps {
  iso: string;
}

export function RelativeTime({ iso }: RelativeTimeProps) {
  return (
    <time dateTime={iso} title={DateFormatter.full(iso)}>
      {DateFormatter.relative(iso)}
    </time>
  );
}
