import { useEffect, useState } from "react";
import { AlignLeft, ListChecks } from "lucide-react";

export default function Processing() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <aside className="panel overview processing">
      <div role="status" className="bar previewTitle">
        <span>{slow ? "Всё ещё ждём ответ модели" : "Готовим итоги встречи"}</span>
      </div>
      <div aria-hidden="true">
        <div className="sampleSummary">
          <h2>
            <AlignLeft />
            Краткое резюме
          </h2>
          <div className="skeleton" />
          <div className="skeleton short" />
        </div>
        <div className="sampleTasks">
          <h2>
            <ListChecks />
            Список задач
          </h2>
          {[0, 1, 2].map((n) => (
            <div className="placeholderRow" key={n}>
              <div className="skeleton" />
              <div className="skeleton short" />
            </div>
          ))}
        </div>
      </div>
      <small>Можно отменить обработку. Текст останется в поле.</small>
    </aside>
  );
}
