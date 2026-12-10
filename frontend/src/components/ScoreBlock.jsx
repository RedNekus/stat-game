// Счётчик сессии: угадано / не угадано / осталось слов.
export default function ScoreBlock({ guessed, missed, remaining }) {
  return (
    <div id="score" className="score">
      Угадано: {guessed} · Не угадано: {missed} · Осталось слов: {remaining}
    </div>
  );
}
