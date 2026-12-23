<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\ReportService;

final class ReportController
{
    private ReportService $reports;

    public function __construct()
    {
        $this->reports = new ReportService();
    }

    private function maybeExportCsv(Request $request, string $filename, array $rows): void
    {
        if (strtolower((string) $request->query('format', '')) !== 'csv' || empty($rows)) {
            return;
        }
        $headers = array_keys($rows[0]);
        $csvRows = array_map(fn ($r) => array_values($r), $rows);
        Response::csv($filename, $headers, $csvRows);
    }

    public function students(Request $request): never
    {
        $data = $this->reports->getStudentReport($request->queryAll());
        $this->maybeExportCsv($request, 'student-reports.csv', $data['rows'] ?? []);
        Response::success('Student report generated.', $data);
    }

    public function courses(Request $request): never
    {
        $data = $this->reports->getCourseReport($request->queryAll());
        $this->maybeExportCsv($request, 'course-reports.csv', $data['rows'] ?? []);
        Response::success('Course report generated.', $data);
    }

    public function enrollments(Request $request): never
    {
        $data = $this->reports->getEnrollmentReport($request->queryAll());
        $this->maybeExportCsv($request, 'enrollment-reports.csv', $data['rows'] ?? []);
        Response::success('Enrollment report generated.', $data);
    }

    public function financial(Request $request): never
    {
        $data = $this->reports->getFinancialReport($request->queryAll());
        $this->maybeExportCsv($request, 'financial-reports.csv', $data['rows'] ?? []);
        Response::success('Financial report generated.', $data);
    }

    public function progress(Request $request): never
    {
        $data = $this->reports->getProgressReport($request->queryAll());
        $this->maybeExportCsv($request, 'learning-progress-reports.csv', $data['rows'] ?? []);
        Response::success('Learning progress report generated.', $data);
    }
}
