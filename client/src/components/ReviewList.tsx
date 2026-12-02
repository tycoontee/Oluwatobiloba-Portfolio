import type { Review } from "../types";
import { formatDate } from "../api";
import Stars from "./Stars";

export default function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return <p className="muted">No reviews yet. Be the first to leave one.</p>;
  return (
    <ul className="reviews">
      {reviews.map((r) => (
        <li key={r.id}>
          <div className="review-head">
            <strong>{r.name}</strong>
            <Stars value={r.rating} />
            <time dateTime={r.createdAt}>{formatDate(r.createdAt, true)}</time>
          </div>
          <p>{r.comment}</p>
        </li>
      ))}
    </ul>
  );
}
