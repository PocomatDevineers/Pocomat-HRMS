// Rating display component (1-5 stars)

import { Star } from "lucide-react";
import type { ReviewRating } from "@/types/performance";

interface Props {
  rating: ReviewRating | null;
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
}

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

export function RatingDisplay({ rating, size = "md", showValue = false }: Props) {
  if (rating === null) {
    return <span className="text-sm text-muted-foreground">Not rated</span>;
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${sizeClasses[size]} ${
              star <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"
            }`}
          />
        ))}
      </div>
      {showValue && <span className="text-sm font-medium">{rating}/5</span>}
    </div>
  );
}
