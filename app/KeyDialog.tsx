import { useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  connected: boolean;
  onChange: (value: string) => void;
};

export default function KeyDialog({ dialog, connected, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  function select(key: string) {
    onChange(key);
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="key-title"
      onClose={() => {
        if (input.current) input.current.value = "";
        setError("");
      }}
    >
      <div className="bar">
        <h2 id="key-title">Ключ Groq</h2>
        <button className="icon" aria-label="Закрыть" onClick={() => dialog.current?.close()}>
          <X />
        </button>
      </div>
      <p>
        При обработке сервер передаст ключ и текст встречи в Groq для запуска модели OpenAI GPT-OSS
        120B.
      </p>
      <p className="muted">
        Ключ останется в памяти этой вкладки до перезагрузки. Приложение не записывает его в
        хранилище.
      </p>
      <form
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          const value = input.current?.value.trim() || "";
          if (!/^gsk_[A-Za-z0-9_-]{12,240}$/.test(value)) {
            setError("Проверьте ключ Groq. Он должен начинаться с gsk_.");
            return;
          }
          select(value);
        }}
      >
        <label className="key-label">
          Ключ API
          <input
            ref={input}
            type="password"
            placeholder="gsk_…"
            autoComplete="off"
            maxLength={260}
            spellCheck={false}
            aria-invalid={Boolean(error)}
            onChange={() => setError("")}
          />
        </label>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <div className="actions">
          <button type="submit" className="primary">
            {connected ? "Заменить ключ" : "Использовать в этой вкладке"}
          </button>
          {connected && (
            <button className="soft" type="button" onClick={() => select("")}>
              Забыть ключ
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
