// Ячейки ответа: по одной на символ термина.
// preview — буквы текущего жеста (нейтральные); word — верное слово (зелёные).
export default function AnswerCells({ count, word, preview = "" }) {
  return (
    <div id="answer-cells">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={word ? "answer-cell filled" : "answer-cell"}>
          {word ? word[i] : preview[i] || ""}
        </span>
      ))}
    </div>
  );
}
