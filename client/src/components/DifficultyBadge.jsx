const STYLES = {
  easy: { label: 'Easy', className: 'bg-answer-green/20 text-[#9ef0b8]' },
  medium: { label: 'Medium', className: 'bg-answer-yellow/20 text-[#ffe08a]' },
  hard: { label: 'Hard', className: 'bg-answer-red/20 text-[#ffb3c1]' },
};

export default function DifficultyBadge({ level, className = '' }) {
  const meta = STYLES[level];
  if (!meta) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${meta.className} ${className}`}
    >
      {meta.label}
    </span>
  );
}
