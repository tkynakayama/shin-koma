import { useEffect, useRef } from "react";
import { X, ChevronRight } from "lucide-react";
export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="閉じる" onClick={close}>
            <X />
          </button>
        </header>
        <div className="sheet">{children}</div>
      </article>
    </dialog>
  );
}
export function Row({
  title,
  sub,
  action,
  pic,
  side,
}: {
  title: string;
  sub?: string;
  action: () => void;
  pic?: string;
  side?: string;
}) {
  return (
    <button className="row" onClick={action}>
      {pic && <img src={pic} alt="" />}
      <div>
        <strong>{title}</strong>
        {sub && <small>{sub}</small>}
      </div>
      {side && <em>{side}</em>}
      <ChevronRight size={18} />
    </button>
  );
}
export function Pick({
  title,
  options,
  value,
  set,
}: {
  title: string;
  options: (string | number)[];
  value: number;
  set: (i: number) => void;
}) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => set(+e.target.value)}>
        {options.map((x, i) => (
          <option key={i} value={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Toggle({
  name,
  value,
  set,
}: {
  name: string;
  value: boolean;
  set: (b: boolean) => void;
}) {
  return (
    <label>
      {name}
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
    </label>
  );
}
export function Tabs({
  options,
  value,
  set,
}: {
  options: string[];
  value: number;
  set: (i: number) => void;
}) {
  return (
    <div className="tabs">
      {options.map((x, i) => (
        <button
          key={i}
          aria-pressed={i === value}
          className={i === value ? "on" : ""}
          onClick={() => set(i)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
