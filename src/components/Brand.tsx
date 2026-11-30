export const BRAND = "IELTS with Annie";

export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-tight ${className}`}>
      IELTS <span className="font-medium text-muted">with</span> <span className="text-accent">Annie</span>
    </span>
  );
}
