<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\FileUpload;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Helpers\Validator;
use App\Helpers\YouTube;
use App\Services\ActivityLogService;
use App\Services\CourseService;

final class LessonController
{
    private CourseService $courses;

    public function __construct()
    {
        $this->courses = new CourseService();
    }

    public function studentMyLessons(Request $request): never
    {
        $sid = (int) $request->userId();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT l.*, c.title AS course_title, COALESCE(lp.is_completed, 0) AS is_completed
             FROM lessons l
             INNER JOIN courses c ON c.id = l.course_id
             INNER JOIN enrollments e ON e.course_id = c.id AND e.student_id = :sid1 AND e.enrollment_status IN ('Approved', 'Completed')
             LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.student_id = :sid2
             WHERE l.status = 'Published'
             ORDER BY c.id DESC, l.lesson_order ASC"
        );
        $stmt->execute([':sid1' => $sid, ':sid2' => $sid]);
        Response::success('Student lessons retrieved.', ['lessons' => $stmt->fetchAll()]);
    }

    public function studentCourseLessons(Request $request): never
    {
        $lessons = $this->courses->getStudentCourseLessons((int) $request->userId(), (int) $request->param('id'));
        Response::success('Course lessons retrieved.', ['lessons' => $lessons]);
    }

    public function studentShow(Request $request): never
    {
        $lessonId = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare("SELECT * FROM lessons WHERE id = :id AND status = 'Published' LIMIT 1");
        $stmt->execute([':id' => $lessonId]);
        $lesson = $stmt->fetch();
        if (!$lesson) {
            Response::error('Lesson not found.', 404);
        }
        $this->courses->verifyStudentEnrollment((int) $request->userId(), (int) $lesson['course_id']);
        Response::success('Lesson loaded.', $lesson);
    }

    public function markProgress(Request $request): never
    {
        $lessonId = (int) $request->param('id');
        $completed = (bool) $request->input('completed', true);
        $result = $this->courses->markLessonCompletion((int) $request->userId(), $lessonId, $completed, $request->ip());
        Response::success('Lesson progress updated.', $result);
    }

    public function studentProgressSummary(Request $request): never
    {
        $sid = (int) $request->userId();
        $pdo = Database::connection();

        $cStmt = $pdo->prepare(
            "SELECT c.id, c.title,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS total_lessons,
                    (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.course_id = c.id AND lp.student_id = :sid1 AND lp.is_completed = 1) AS completed_lessons,
                    (SELECT MAX(lp2.completed_at) FROM lesson_progress lp2 WHERE lp2.course_id = c.id AND lp2.student_id = :sid2) AS last_activity_at
             FROM enrollments e
             INNER JOIN courses c ON c.id = e.course_id
             WHERE e.student_id = :sid3 AND e.enrollment_status IN ('Approved', 'Completed')"
        );
        $cStmt->execute([':sid1' => $sid, ':sid2' => $sid, ':sid3' => $sid]);
        $courses = array_map(function (array $c): array {
            $t = (int) $c['total_lessons'];
            $d = (int) $c['completed_lessons'];
            $c['progress_percentage'] = $t > 0 ? (int) round(($d / $t) * 100) : 0;
            return $c;
        }, $cStmt->fetchAll());

        $doneStmt = $pdo->prepare(
            'SELECT l.id, l.title, l.course_id, c.title AS course_title, lp.completed_at
             FROM lesson_progress lp
             INNER JOIN lessons l ON l.id = lp.lesson_id
             INNER JOIN courses c ON c.id = l.course_id
             WHERE lp.student_id = :sid AND lp.is_completed = 1
             ORDER BY lp.completed_at DESC'
        );
        $doneStmt->execute([':sid' => $sid]);
        $completedLessons = $doneStmt->fetchAll();

        $incStmt = $pdo->prepare(
            "SELECT l.id, l.title, l.course_id, c.title AS course_title
             FROM lessons l
             INNER JOIN courses c ON c.id = l.course_id
             INNER JOIN enrollments e ON e.course_id = c.id AND e.student_id = :sid1 AND e.enrollment_status IN ('Approved', 'Completed')
             LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.student_id = :sid2 AND lp.is_completed = 1
             WHERE l.status = 'Published' AND lp.id IS NULL
             ORDER BY c.id, l.lesson_order ASC"
        );
        $incStmt->execute([':sid1' => $sid, ':sid2' => $sid]);
        $incompleteLessons = $incStmt->fetchAll();

        $totCount = count($completedLessons) + count($incompleteLessons);
        $overallPct = $totCount > 0 ? (int) round((count($completedLessons) / $totCount) * 100) : 0;

        $histStmt = $pdo->prepare(
            "SELECT e.id, c.title AS course_title, e.completed_at
             FROM enrollments e INNER JOIN courses c ON c.id = e.course_id
             WHERE e.student_id = :sid AND e.enrollment_status = 'Completed' ORDER BY e.completed_at DESC"
        );
        $histStmt->execute([':sid' => $sid]);

        Response::success('Learning progress retrieved.', [
            'overall_percentage' => $overallPct,
            'completed_count' => count($completedLessons),
            'incomplete_count' => count($incompleteLessons),
            'last_activity_at' => $completedLessons[0]['completed_at'] ?? null,
            'courses' => $courses,
            'completed_lessons' => $completedLessons,
            'incomplete_lessons' => $incompleteLessons,
            'completion_history' => $histStmt->fetchAll(),
        ]);
    }

    public function adminIndex(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT l.*, c.title AS course_title,
                    (SELECT la.file_path FROM lesson_attachments la WHERE la.lesson_id = l.id ORDER BY la.id ASC LIMIT 1) AS attachments
             FROM lessons l
             INNER JOIN courses c ON c.id = l.course_id
             WHERE l.deleted_at IS NULL AND c.deleted_at IS NULL
             ORDER BY l.course_id DESC, l.lesson_order ASC, l.id ASC'
        )->fetchAll();
        Response::success('Lessons retrieved.', ['lessons' => $rows]);
    }

    public function adminShow(Request $request): never
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT l.*, c.title AS course_title FROM lessons l INNER JOIN courses c ON c.id = l.course_id WHERE l.id = :id LIMIT 1');
        $stmt->execute([':id' => (int) $request->param('id')]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Lesson not found.', 404);
        }
        Response::success('Lesson retrieved.', $row);
    }

    public function adminStore(Request $request): never
    {
        $input = $request->all();
        Validator::validateOrFail($input, [
            'course_id' => 'required|numeric',
            'title' => 'required|min:2|max:200',
            'status' => 'in:Published,Draft,Pending,Archived',
        ]);

        $pdo = Database::connection();
        $cCheck = $pdo->prepare('SELECT id FROM courses WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $cCheck->execute([':id' => (int) $input['course_id']]);
        if (!$cCheck->fetch()) {
            Response::error('Referenced course does not exist.', 422);
        }

        $rawVideoUrl = Security::cleanString((string) ($input['video_url'] ?? ''));
        $ytId = null;
        if ($rawVideoUrl !== '') {
            $ytId = YouTube::extractVideoId($rawVideoUrl);
            if ($ytId === null && preg_match('/youtube\.com|youtu\.be/i', $rawVideoUrl)) {
                Response::error('Invalid YouTube URL. Please use a valid youtube.com/watch?v=, youtu.be/, or embed URL.', 422);
            }
        }

        $stmt = $pdo->prepare(
            'INSERT INTO lessons (course_id, title, description, video_url, youtube_video_id, content, duration, lesson_order, status)
             VALUES (:cid, :t, :d, :v, :yt, :cnt, :dur, :ord, :st)'
        );
        $stmt->execute([
            ':cid' => (int) $input['course_id'],
            ':t' => Security::cleanString((string) $input['title']),
            ':d' => Security::cleanString((string) ($input['description'] ?? '')),
            ':v' => $rawVideoUrl ?: null,
            ':yt' => $ytId,
            ':cnt' => trim((string) ($input['content'] ?? '')) ?: null,
            ':dur' => Security::cleanString((string) ($input['duration'] ?? '')) ?: null,
            ':ord' => max(1, (int) ($input['lesson_order'] ?? 1)),
            ':st' => $input['status'] ?? 'Published',
        ]);

        $id = (int) $pdo->lastInsertId();
        if (!empty($input['attachments'])) {
            $attPath = Security::cleanString((string) $input['attachments']);
            $pdo->prepare('INSERT INTO lesson_attachments (lesson_id, file_name, file_path, file_type) VALUES (:lid, :fn, :fp, :ft)')
                ->execute([':lid' => $id, ':fn' => basename($attPath) ?: 'resource', ':fp' => $attPath, ':ft' => pathinfo($attPath, PATHINFO_EXTENSION) ?: 'link']);
        }

        $actor = $request->user();
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'LESSON_CREATED', "Created lesson '{$input['title']}'.", 'lesson', $id, 'Completed', $request->ip());
        Response::success('Lesson created.', ['id' => $id], 201);
    }

    public function adminUpdate(Request $request): never
    {
        $id = (int) $request->param('id');
        $input = $request->all();
        $pdo = Database::connection();

        $stmt = $pdo->prepare('SELECT * FROM lessons WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('Lesson not found.', 404);
        }

        $nextVideoUrl = isset($input['video_url']) ? (Security::cleanString((string) $input['video_url']) ?: null) : $existing['video_url'];
        $nextYtId = $existing['youtube_video_id'] ?? null;
        if (isset($input['video_url'])) {
            $nextYtId = $nextVideoUrl ? YouTube::extractVideoId($nextVideoUrl) : null;
            if ($nextVideoUrl && $nextYtId === null && preg_match('/youtube\.com|youtu\.be/i', $nextVideoUrl)) {
                Response::error('Invalid YouTube URL. Please use a valid youtube.com/watch?v=, youtu.be/, or embed URL.', 422);
            }
        }

        $pdo->prepare(
            'UPDATE lessons SET course_id = :cid, title = :t, description = :d, video_url = :v, youtube_video_id = :yt, content = :cnt, duration = :dur, lesson_order = :ord, status = :st WHERE id = :id'
        )->execute([
            ':cid' => (int) ($input['course_id'] ?? $existing['course_id']),
            ':t' => Security::cleanString((string) ($input['title'] ?? $existing['title'])),
            ':d' => Security::cleanString((string) ($input['description'] ?? ($existing['description'] ?? ''))),
            ':v' => $nextVideoUrl,
            ':yt' => $nextYtId,
            ':cnt' => $input['content'] ?? $existing['content'],
            ':dur' => isset($input['duration']) ? Security::cleanString((string) $input['duration']) : $existing['duration'],
            ':ord' => max(1, (int) ($input['lesson_order'] ?? $existing['lesson_order'])),
            ':st' => $input['status'] ?? $existing['status'],
            ':id' => $id,
        ]);

        if (isset($input['attachments']) && trim((string) $input['attachments']) !== '') {
            $attPath = Security::cleanString((string) $input['attachments']);
            $pdo->prepare('DELETE FROM lesson_attachments WHERE lesson_id = :lid')->execute([':lid' => $id]);
            $pdo->prepare('INSERT INTO lesson_attachments (lesson_id, file_name, file_path, file_type) VALUES (:lid, :fn, :fp, :ft)')
                ->execute([':lid' => $id, ':fn' => basename($attPath) ?: 'resource', ':fp' => $attPath, ':ft' => pathinfo($attPath, PATHINFO_EXTENSION) ?: 'link']);
        }

        $actor = $request->user();
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'LESSON_UPDATED', "Updated lesson #{$id}.", 'lesson', $id, 'Completed', $request->ip());
        Response::success('Lesson updated.');
    }

    public function adminUpdateStatus(Request $request): never
    {
        $id = (int) $request->param('id');
        $status = (string) $request->input('status', 'Published');
        if (!in_array($status, ['Published', 'Draft', 'Pending', 'Archived'], true)) {
            Response::error('Invalid status.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare('UPDATE lessons SET status = :st WHERE id = :id')->execute([':st' => $status, ':id' => $id]);
        Response::success('Lesson visibility updated.');
    }

    public function adminDestroy(Request $request): never
    {
        $id = (int) $request->param('id');
        $actor = $request->user();
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT id, title FROM lessons WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute([':id' => $id]);
        $lesson = $stmt->fetch();
        if (!$lesson) {
            Response::error('Lesson not found.', 404);
        }
        $pdo->prepare("UPDATE lessons SET deleted_at = NOW(), deleted_by = :uid, status = 'Archived' WHERE id = :id")
            ->execute([':uid' => (int) $actor['id'], ':id' => $id]);
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'LESSON_MOVED_TO_RECYCLE_BIN', "Moved lesson '{$lesson['title']}' to Recycle Bin (7-day retention).", 'lesson', $id, 'Completed', $request->ip());
        Response::success('Lesson moved to Recycle Bin (7-day retention).');
    }

    public function reorder(Request $request): never
    {
        $courseId = (int) $request->param('id');
        $orderedIds = $request->input('orderedIds', []);
        if (!is_array($orderedIds)) {
            Response::error('orderedIds array required.', 422);
        }
        $pdo = Database::connection();
        $upd = $pdo->prepare('UPDATE lessons SET lesson_order = :ord WHERE id = :id AND course_id = :cid');
        foreach (array_values($orderedIds) as $idx => $lessonId) {
            $upd->execute([':ord' => $idx + 1, ':id' => (int) $lessonId, ':cid' => $courseId]);
        }
        Response::success('Lessons reordered.');
    }

    public function uploadAttachment(Request $request): never
    {
        $file = $_FILES['attachment'] ?? $_FILES['file'] ?? [];
        $rel = FileUpload::storeAttachment($file, 'attachments');
        $url = '/uploads/' . $rel;
        Response::success('Attachment uploaded.', ['url' => $url, 'path' => $url]);
    }
}
