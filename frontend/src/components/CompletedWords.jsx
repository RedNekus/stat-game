// Список пройденных слов: ✓ — угадано, ✗ — провал.
// При наведении — подсказка с определением (title).
export default function CompletedWords({ items }) {
  if (items.length === 0) return null;
  return (
    <div id="completed-words" className="completed-words">
      {items.map((it) => (
        <span
          key={it.id}
          className={it.correct ? "completed-word ok" : "completed-word fail"}
          title={it.hint}
        >
          {it.correct ? "✓" : "✗"} {it.word}
        </span>
      ))}
    </div>
  );
}
