export default function ChipIcon({ className = "h-4 w-4", color }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <circle cx="12" cy="12" r="10.5" fill="#080B12" stroke="#C6A56A" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6.6" fill="none" stroke="#C6A56A" strokeOpacity="0.45" strokeWidth="0.8" />
      <circle cx="12" cy="12" r="2.3" fill={color ?? "#C6A56A"} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="11.4" y="1.9" width="1.2" height="2.4" rx="0.4" fill="#C6A56A" transform={`rotate(${a} 12 12)`} />
      ))}
    </svg>
  );
}
