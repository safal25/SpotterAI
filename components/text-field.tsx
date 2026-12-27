type Props = React.InputHTMLAttributes<HTMLInputElement> & { name: string; label: string; error?: string; hint?: string };

export function TextField({ name, label, error, hint, ...props }: Props) {
  return (
    <div className="grid content-start gap-1">
      <label htmlFor={name} className="font-bold">{label}</label>
      <input
        id={name}
        name={name}
        className="field"
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${name}-note` : undefined}
        {...props}
      />
      {error ? (
        <p id={`${name}-note`} role="alert" className="text-red">{error}</p>
      ) : (
        hint && <p id={`${name}-note`} className="text-sm text-mute">{hint}</p>
      )}
    </div>
  );
}
