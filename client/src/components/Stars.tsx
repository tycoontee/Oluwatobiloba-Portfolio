export default function Stars({ value }: { value: number }) {
  const rounded = Math.round(value);
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5 stars`}>
      {"★".repeat(rounded)}
      <span className="stars-off">{"★".repeat(5 - rounded)}</span>
    </span>
  );
}
