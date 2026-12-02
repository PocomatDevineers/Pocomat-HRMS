from rest_framework import serializers


class OnLeavePersonSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    name = serializers.CharField()
    leave_type_code = serializers.CharField()
    leave_type_name = serializers.CharField()
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    is_half_day = serializers.BooleanField()


class ReportsTodaySummarySerializer(serializers.Serializer):
    submitted_count = serializers.IntegerField()
    expected_count = serializers.IntegerField()
    submission_rate = serializers.FloatField()


class OverviewAnalyticsResponseSerializer(serializers.Serializer):
    as_of_date = serializers.DateField()
    headcount_total = serializers.IntegerField()
    headcount_by_role = serializers.DictField(child=serializers.IntegerField())
    active_projects_count = serializers.IntegerField()
    pending_leave_requests_count = serializers.IntegerField()
    reports_today = ReportsTodaySummarySerializer()
    on_leave_today_count = serializers.IntegerField()
    people_on_leave_today = OnLeavePersonSerializer(many=True)


class LeaveByTypeRowSerializer(serializers.Serializer):
    leave_type_id = serializers.UUIDField()
    code = serializers.CharField()
    name = serializers.CharField()
    total_days = serializers.CharField()
    request_count = serializers.IntegerField()


class LeaveByMonthRowSerializer(serializers.Serializer):
    month = serializers.CharField(help_text="YYYY-MM")
    total_days = serializers.CharField()
    request_count = serializers.IntegerField()


class LeaveAnalyticsResponseSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    by_leave_type = LeaveByTypeRowSerializer(many=True)
    by_month = LeaveByMonthRowSerializer(many=True)
    pending_requests_count = serializers.IntegerField()
    on_leave_today = OnLeavePersonSerializer(many=True)
    on_leave_next_7_days = OnLeavePersonSerializer(many=True)


class DailySubmissionRateRowSerializer(serializers.Serializer):
    date = serializers.DateField()
    expected_count = serializers.IntegerField()
    submitted_count = serializers.IntegerField()
    submission_rate = serializers.FloatField()


class ReportsAnalyticsResponseSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    total_expected = serializers.IntegerField()
    total_submitted = serializers.IntegerField()
    overall_submission_rate = serializers.FloatField()
    daily_submission_rates = DailySubmissionRateRowSerializer(many=True)
    waiting_for_review_count = serializers.IntegerField()
    average_review_turnaround_hours = serializers.FloatField(allow_null=True)


class ProjectAnalyticsRowSerializer(serializers.Serializer):
    project_id = serializers.UUIDField()
    name = serializers.CharField()
    status = serializers.CharField()
    department_id = serializers.UUIDField(allow_null=True)
    department_code = serializers.CharField(allow_null=True)
    active_member_count = serializers.IntegerField()


class ProjectsAnalyticsResponseSerializer(serializers.Serializer):
    as_of_date = serializers.DateField()
    total_projects = serializers.IntegerField()
    by_status = serializers.DictField(child=serializers.IntegerField())
    projects = ProjectAnalyticsRowSerializer(many=True)
    no_reports_last_14_days = ProjectAnalyticsRowSerializer(many=True)


class DepartmentAnalyticsRowSerializer(serializers.Serializer):
    department_id = serializers.UUIDField()
    name = serializers.CharField()
    code = serializers.CharField()
    headcount = serializers.IntegerField()
    leave_days_taken = serializers.CharField()
    report_submission_rate = serializers.FloatField()
    expected_reports = serializers.IntegerField()
    submitted_reports = serializers.IntegerField()
    pending_leave_requests = serializers.IntegerField()


class DepartmentsAnalyticsResponseSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    departments = DepartmentAnalyticsRowSerializer(many=True)


class MissingReportDepartmentSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    code = serializers.CharField()


class MissingReportPersonRowSerializer(serializers.Serializer):
    user_id = serializers.UUIDField()
    name = serializers.CharField()
    role = serializers.CharField()
    departments = MissingReportDepartmentSerializer(many=True)
    expected_days = serializers.IntegerField()
    submitted_days = serializers.IntegerField()
    missing_days = serializers.IntegerField()


class MissingReportsAnalyticsResponseSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    results = MissingReportPersonRowSerializer(many=True)
