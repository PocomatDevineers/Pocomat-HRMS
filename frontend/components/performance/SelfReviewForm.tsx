"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Star, Loader2 } from "lucide-react";
import type { ReviewTemplate, ReviewRating, SubmitSelfReviewPayload, ReviewAnswer } from "@/types/performance";

interface Props {
  template: ReviewTemplate;
  initialRating?: ReviewRating | null;
  initialComments?: string;
  initialAssessment?: ReviewAnswer[];
  onSubmit: (payload: SubmitSelfReviewPayload) => Promise<void>;
  onCancel: () => void;
}

export function SelfReviewForm({
  template,
  initialRating,
  initialComments = "",
  initialAssessment = [],
  onSubmit,
  onCancel,
}: Props) {
  const [rating, setRating] = useState<ReviewRating | null>(initialRating || null);
  const [comments, setComments] = useState(initialComments);
  const [answers, setAnswers] = useState<Record<string, string | number>>(() => {
    const answerMap: Record<string, string | number> = {};
    initialAssessment.forEach((a) => {
      answerMap[a.question_id] = a.answer;
    });
    return answerMap;
  });
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleAnswerChange(questionId: string, value: string | number) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return;

    setSubmitting(true);
    try {
      const assessment: ReviewAnswer[] = template.questions.map((q) => ({
        question_id: q.id,
        answer: answers[q.id] || "",
      }));

      await onSubmit({
        self_rating: rating,
        self_comments: comments,
        self_assessment: assessment,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const isComplete =
    rating !== null &&
    template.questions.every((q) => !q.required || (answers[q.id] !== undefined && answers[q.id] !== ""));

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Overall Rating */}
      <Card className="p-6">
        <div className="space-y-3">
          <Label>
            Overall Self Rating <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground">Rate your overall performance this period</p>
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

      {/* Questions */}
      {template.questions.map((question) => (
        <Card key={question.id} className="p-6">
          <div className="space-y-3">
            <Label htmlFor={question.id}>
              {question.question}
              {question.required && <span className="text-destructive ml-1">*</span>}
            </Label>

            {question.type === "textarea" && (
              <Textarea
                id={question.id}
                value={(answers[question.id] as string) || ""}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="Enter your response..."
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
                id={question.id}
                type="text"
                value={(answers[question.id] as string) || ""}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="Enter your response..."
                required={question.required}
                disabled={submitting}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            )}
          </div>
        </Card>
      ))}

      {/* Overall Comments */}
      <Card className="p-6">
        <div className="space-y-3">
          <Label htmlFor="comments">Additional Comments</Label>
          <p className="text-sm text-muted-foreground">
            Share any additional thoughts about your performance this period
          </p>
          <Textarea
            id="comments"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Enter additional comments..."
            rows={5}
            disabled={submitting}
          />
        </div>
      </Card>

      {/* Actions */}
      <div className="flex gap-3 justify-end pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isComplete || submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Submit Self Review
        </Button>
      </div>
    </form>
  );
}
