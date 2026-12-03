import { useEffect, useState } from "react";

// Keep the old digits for one turn when moving between sketches on the same route.
export function PlateNumber({ day }: { day: string }) {
  const [digits, setDigits] = useState({ was: day, now: day });
  useEffect(() => {
    setDigits((previous) => (previous.now === day ? previous : { was: previous.now, now: day }));
  }, [day]);
  return (
    <span className="cv-num cv-counter">
      <span className="sr-only">{day}</span>
      <span aria-hidden="true" key={digits.now}>
        {Array.from(digits.now, (digit, i) =>
          digit === digits.was[i] ? (
            <span key={i}>{digit}</span>
          ) : (
            <span key={i} className="cv-digit">
              <span className="cv-digits" data-reverse={digits.was > digits.now}>
                <span>{digits.was[i]}</span>
                <span>{digit}</span>
              </span>
            </span>
          ),
        )}
      </span>
    </span>
  );
}
