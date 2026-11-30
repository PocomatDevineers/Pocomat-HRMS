# Phase 5: Backend API Requirements

This document outlines the backend APIs that would need to be implemented for Phase 5 (Performance Reviews & Goal Management).

**Current Status:** ❌ No backend implementation exists yet  
**Frontend Status:** ✅ Complete implementation with mock data

---

## 1. Performance Review APIs

### Models Needed
```python
# apps/performance/models.py

class ReviewCycle(models.Model):
    """Annual or quarterly review cycles"""
    name = models.CharField(max_length=200)  # "2024 Q4 Reviews"
    start_date = models.DateField()
    end_date = models.DateField()
    self_review_deadline = models.DateField()
    manager_review_deadline = models.DateField()
    status = models.CharField(choices=["draft", "active", "closed"])
    created_by = models.ForeignKey(User)
    
class ReviewTemplate(models.Model):
    """Review form templates with questions"""
    name = models.CharField(max_length=200)
    description = models.TextField()
    questions = models.JSONField()  # List of question objects
    is_active = models.BooleanField(default=True)
    
class PerformanceReview(models.Model):
    """Individual review records"""
    cycle = models.ForeignKey(ReviewCycle)
    employee = models.ForeignKey(User)
    manager = models.ForeignKey(User)
    template = models.ForeignKey(ReviewTemplate)
    
    # Status workflow
    status = models.CharField(choices=[
        "not_started",
        "self_review_pending",
        "self_review_submitted",
        "manager_review_pending", 
        "completed"
    ])
    
    # Self assessment
    self_assessment = models.JSONField(null=True)  # Answers to questions
    self_rating = models.IntegerField(null=True)  # 1-5
    self_comments = models.TextField(blank=True)
    self_submitted_at = models.DateTimeField(null=True)
    
    # Manager assessment  
    manager_assessment = models.JSONField(null=True)
    manager_rating = models.IntegerField(null=True)  # 1-5
    manager_comments = models.TextField(blank=True)
    manager_submitted_at = models.DateTimeField(null=True)
    
    # Final
    final_rating = models.IntegerField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
```

### Required Endpoints

#### Employee Endpoints
- `GET /api/v1/me/reviews` - List my performance reviews
- `GET /api/v1/me/reviews/:id` - Get review details
- `POST /api/v1/me/reviews/:id/self-assessment` - Submit self assessment
- `PATCH /api/v1/me/reviews/:id/self-assessment` - Update self assessment

#### Manager Endpoints
- `GET /api/v1/reviews/team` - List team member reviews
- `GET /api/v1/reviews/team/:id` - Get team member review
- `POST /api/v1/reviews/:id/manager-assessment` - Submit manager assessment
- `PATCH /api/v1/reviews/:id/manager-assessment` - Update manager assessment

#### Admin Endpoints
- `GET /api/v1/admin/review-cycles` - List all cycles
- `POST /api/v1/admin/review-cycles` - Create cycle
- `PATCH /api/v1/admin/review-cycles/:id` - Update cycle
- `GET /api/v1/admin/reviews` - List all reviews (with filters)
- `POST /api/v1/admin/reviews/bulk-create` - Create reviews for cycle
- `GET /api/v1/admin/review-templates` - List templates
- `POST /api/v1/admin/review-templates` - Create template

---

## 2. Goal Management APIs

### Models Needed
```python
# apps/performance/models.py (continued)

class Goal(models.Model):
    """Employee goals"""
    employee = models.ForeignKey(User)
    manager = models.ForeignKey(User, null=True)
    
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(choices=[
        "individual",
        "team", 
        "department",
        "company"
    ])
    
    # Alignment
    project = models.ForeignKey(Project, null=True)
    parent_goal = models.ForeignKey('self', null=True)  # Hierarchical goals
    
    # Tracking
    status = models.CharField(choices=[
        "draft",
        "active",
        "completed",
        "cancelled"
    ])
    progress = models.IntegerField(default=0)  # 0-100
    
    # Timeline
    start_date = models.DateField()
    target_date = models.DateField()
    completed_at = models.DateTimeField(null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

class GoalMilestone(models.Model):
    """Goal progress milestones"""
    goal = models.ForeignKey(Goal)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    due_date = models.DateField()
    completed_at = models.DateTimeField(null=True)
    is_completed = models.BooleanField(default=False)
    
class GoalUpdate(models.Model):
    """Progress updates on goals"""
    goal = models.ForeignKey(Goal)
    author = models.ForeignKey(User)
    update_text = models.TextField()
    progress_percent = models.IntegerField()  # Snapshot at update time
    created_at = models.DateTimeField(auto_now_add=True)
```

### Required Endpoints

#### Employee Endpoints
- `GET /api/v1/me/goals` - List my goals
- `POST /api/v1/me/goals` - Create goal
- `GET /api/v1/me/goals/:id` - Get goal details
- `PATCH /api/v1/me/goals/:id` - Update goal
- `DELETE /api/v1/me/goals/:id` - Delete goal
- `POST /api/v1/me/goals/:id/updates` - Add progress update
- `POST /api/v1/me/goals/:id/milestones` - Add milestone
- `PATCH /api/v1/goals/milestones/:id` - Mark milestone complete

#### Manager Endpoints
- `GET /api/v1/goals/team` - List team goals
- `GET /api/v1/goals/team/:id` - Get team member goal
- `POST /api/v1/goals/team/:userId` - Create goal for team member
- `POST /api/v1/goals/:id/approve` - Approve goal
- `POST /api/v1/goals/:id/feedback` - Add manager feedback

#### Admin Endpoints
- `GET /api/v1/admin/goals` - List all goals (with filters)
- `GET /api/v1/admin/goals/analytics` - Goal completion statistics

---

## 3. Additional Features for Future Phases

### Training & Development (Phase 6)
```python
class TrainingCourse(models.Model):
    name, description, duration, instructor, max_capacity
    
class CourseEnrollment(models.Model):
    course, employee, enrolled_at, completed_at, status
    
class Certification(models.Model):
    employee, name, issuer, issued_date, expiry_date, file_url
```

**Endpoints:**
- `GET /api/v1/me/training` - My courses
- `POST /api/v1/training/:id/enroll` - Enroll in course
- `GET /api/v1/admin/training/courses` - Manage courses

### Skills Matrix (Phase 6)
```python
class Skill(models.Model):
    name, category, description
    
class EmployeeSkill(models.Model):
    employee, skill, proficiency_level, verified_by, verified_at
```

**Endpoints:**
- `GET /api/v1/me/skills` - My skills
- `POST /api/v1/me/skills` - Add skill
- `GET /api/v1/admin/skills/gap-analysis` - Skill gap reports

---

## 4. Permissions & Access Control

### Review Permissions
- **Employee**: Can view own reviews, submit self-assessments
- **Manager**: Can view/submit reviews for direct reports
- **Admin**: Full access to all reviews and cycles

### Goal Permissions
- **Employee**: CRUD own goals, view team goals (read-only)
- **Manager**: View/create/approve team member goals
- **Admin**: Full access to all goals, analytics

---

## 5. Implementation Priority

### Phase 5A (Current - Mock Implementation)
✅ Complete frontend with mock data
✅ All UI components and workflows
✅ Type definitions and service interfaces

### Phase 5B (Backend Implementation - Future)
1. Create `performance` Django app
2. Implement models (reviews, goals, templates)
3. Create serializers and viewsets
4. Add permissions and access control
5. Write tests
6. Update frontend to use real APIs

### Phase 5C (Enhancements - Future)
1. Email notifications for review deadlines
2. Goal reminders and progress tracking
3. Performance analytics dashboards
4. Export reviews to PDF
5. 360-degree feedback (peer reviews)

---

## Notes

- Current frontend implementation uses `mocks/performanceMockApi.ts` and `mocks/goalMockApi.ts`
- When backend is ready, update `NEXT_PUBLIC_USE_MOCK_API` environment variable
- All service interfaces in `services/performanceService.ts` and `services/goalService.ts` are ready for backend integration
- Type definitions match expected backend serializer structure
