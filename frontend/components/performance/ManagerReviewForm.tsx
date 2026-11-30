"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Star, Loader2 } from "lucide-react";
import type { 
  ReviewTemplate, 
  ReviewRating, 
  SubmitManagerReviewPayload, 
  ReviewAnswer,
  PerformanceReview 
} from "@/types/performance";

interface Props {
  review: PerformanceReview;
  template: ReviewTemplate;
  onSubmit: (payload: SubmitManagerReviewPayload) => Promise<void>;
  onCancel: () => void;
}

export function ManagerReviewForm({ review, template, onSubmit, onCancel }: Props) {
  const [rating, setRating] = useState<ReviewRating | null>(review.manager_rating);
  const [finalRating, setFinalRating] = useState<ReviewRating | null>(review.final_rating);
  const [comments, setComments] = useState(review.manager_comments);
  const [answers, setAnswers] = useState<Record<string, string | number>>(() => {
    const answerMap: Record<string, string | number> = {};
    review.manager_assessment.forEach((a) => {
      answerMap[a.question_id] = a.answer;
    });
    return answerMap;
  });
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [hoveredFinalStar, setHoveredFinalStar] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleAnswerChange(questionId: string, value: string | number) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating || !finalRating) return;

    setSubmitting(true);
    try {
      const assessment: ReviewAnswer[] = template.questions.map((q) => ({
        question_id: q.id,
        answer: answers[q.id] || "",
      }));

      await onSubmit({
        manager_rating: rating,
        manager_comments: comments,
        manager_assessment: assessment,
        final_rating: finalRating,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const isComplete =
    rating !== null &&
    finalRating !== null &&
    template.questions.every((q) => !q.required || (answers[q.id] !== undefined && answers[q.id] !== ""));

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Employee Self Assessment (Read-only) */}
      {review.self_submitted_at && (
        <Card className="p-6 bg-muted/30">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Employee Self Assessment
          </h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-2">Self Rating</p>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-5 w-5 ${
                      star <= (review.self_rating || 0)
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-muted-foreground/30"
                    }`}
                  />
                ))}
                <span className="ml-2 text-sm font-medium">{review.self_rating}/5</span>
              </div>
            </div>
            {review.self_comments && (
              <div>
                <p className="text-sm text-muted-foreground mb-2">Employee Comments</p>
                <div className="rounded-lg bg-background p-3 text-sm">
                  {review.self_comments}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Manager Rating */}
      <Card className="p-6">
        <div className="space-y-3">
          <Label>
            Your Manager Rating <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground">
            Rate the employee's overall performance this period
          </p>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star as ReviewRating)}
                onMouseEnter={() => setHoveredStar(star)}
                onMouseLeave={() => setHoveredStar(null)}
                className="transition-transform hover:scale-110"
              >
                <Star
                  className={`h-8 w-8 ${
                    star <= (hoveredStar || rating || 0)
                      ? "fill-yellow-400 text-yellow-400"
                      : "text-muted-foreground/30"
                  }`}
                />
              </button>
            ))}
            {rating && <span className="ml-3 text-lg font-medium">{rating}/5</span>}
          </div>
        </div>
      </Card>

      {/* Manager Assessment Questions */}
      {template.questions.map((question) => (
        <Card key={question.id} className="p-6">
          <div className="space-y-3">
            <Label htmlFor={`mgr-${question.id}`}>
              {question.question}
              {question.required && <span className="text-destructive ml-1">*</span>}
            </Label>

            {question.type === "textarea" && (
              <Textarea
                id={`mgr-${question.id}`}
                value={(answers[question.id] as string) || ""}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="Enter your assessment..."
                rows={5}
                required={question.required}
                disabled={submitting}
              />
            )}

            {question.type === "rating" && (
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleAnswerChange(question.id, star)}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-6 w-6 ${
                        star <= ((answers[question.id] as number) || 0)
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  </button>
                ))}
                {answers[question.id] && (
                  <span className="ml-2 text-sm font-medium">{answers[question.id]}/5</span>
                )}
              </div>
            )}

            {question.type === "text" && (
              <input
                id={`mgr-${question.id}`}
                type="text"
                value={(answers[question.id] as string) || ""}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="Enter your assessment..."
                required={question.required}
                disabled={submitting}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            )}
          </div>
        </Card>
      ))}

      {/* Manager Comments */}
      <Card className="p-6">
        <div className="space-y-3">
          <Label htmlFor="mgr-comments">
            Manager Feedback <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground">
            Provide detailed feedback on performance, strengths, and areas for improvement
          </p>
          <Textarea
            id="mgr-comments"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Enter your feedback..."
            rows={6}
            required
            disabled={submitting}
          />
        </div>
      </Card>

      {/* Final Rating */}
      <Card className="p-6 border-primary/50">
        <div className="space-y-3">
          <Label>
            Final Performance Rating <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground">
            The official rating that will be recorded for this review period
          </p>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setFinalRating(star as ReviewRating)}
                onMouseEnter={() => setHoveredFinalStar(star)}
                onMouseLeave={() => setHoveredFinalStar(null)}
                className="transition-transform hover:scale-110"
              >
                <Star
                  className={`h-10 w-10 ${
                    star <= (hoveredFinalStar || finalRating || 0)
                      ? "fill-primary text-primary"
                      : "text-muted-foreground/30"
                  }`}
                />
              </button>
            ))}
            {finalRating && <span className="ml-3 text-xl font-bold">{finalRating}/5</span>}
          </div>
        </div>
      </Card>

      {/* Actions */}
      <div className="flex gap-3 justify-end pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isComplete || submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Submit Manager Review
        </Button>
      </div>
    </form>
  );
}
