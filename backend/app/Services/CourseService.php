<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use App\Helpers\Validator;
use RuntimeException;

final class CourseService
{
    public function listPublicCourses(array $query = []): array
    {
        $pdo = Database::connection();
        $where = ["c.status = 'Published'", 'c.deleted_at IS NULL'];
        $params = [];

        if (!empty($query['q'])) {
            $where[] = '(c.title LIKE :q1 OR c.description LIKE :q2 OR i.full_name LIKE :q3)';
            $q = '%' . $query['q'] . '%';
            $params[':q1'] = $q;
            $params[':q2'] = $q;
            $params[':q3'] = $q;
        }

        if (!empty($query['category'])) {
            $where[] = '(cat.slug = :cat1 OR cat.id = :cat2)';
            $params[':cat1'] = $query['category'];
            $params[':cat2'] = $query['category'];
        }

        if (!empty($query['difficulty'])) {
            $where[] = 'c.difficulty = :diff';
            $params[':diff'] = $query['difficulty'];
        }

        $order = match ($query['sort'] ?? 'latest') {
            'price_asc' => 'c.price ASC',
            'price_desc' => 'c.price DESC',
            'popular' => 'enrollments_count DESC, c.id DESC',
            default => 'c.id DESC',
        };

        $limit = !empty($query['limit']) ? ' LIMIT ' . min(50, max(1, (int) $query['limit'])) : '';

        $sql = "SELECT c.*, cat.category_name AS category_name, cat.slug AS category_slug,
                       i.full_name AS instructor_name,
                       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS lessons_count,
                       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.enrollment_status IN ('Approved', 'Completed')) AS enrollments_count,
                       (SELECT COALESCE(AVG(r.rating), 0) FROM course_reviews r WHERE r.course_id = c.id AND r.status = 'Approved') AS rating
                FROM courses c
                LEFT JOIN categories cat ON cat.id = c.category_id
                LEFT JOIN instructors i ON i.id = c.instructor_id
                WHERE " . implode(' AND ', $where) . "
                ORDER BY {$order}{$limit}";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function getPublicCourseDetail(string $slugOrId, ?int $authStudentId = null): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT c.*, cat.category_name AS category_name, i.full_name AS instructor_name, i.specialty AS instructor_specialty
             FROM courses c
             LEFT JOIN categories cat ON cat.id = c.category_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE (c.slug = :s OR c.id = :id) AND c.status = 'Published' AND c.deleted_at IS NULL
             LIMIT 1"
        );
        $stmt->execute([':s' => $slugOrId, ':id' => is_numeric($slugOrId) ? (int) $slugOrId : 0]);
        $course = $stmt->fetch();

        if (!$course) {
            throw new RuntimeException('Course not found.', 404);
        }

        $isEnrolled = false;
        if ($authStudentId !== null) {
            $eStmt = $pdo->prepare('SELECT enrollment_status FROM enrollments WHERE student_id = :sid AND course_id = :cid LIMIT 1');
            $eStmt->execute([':sid' => $authStudentId, ':cid' => $course['id']]);
            $enrStatus = $eStmt->fetchColumn();
            $isEnrolled = in_array($enrStatus, ['Approved', 'Completed'], true);
        }

        $lStmt = $pdo->prepare(
            "SELECT id, course_id, title, description, duration, lesson_order, is_free, status
             FROM lessons WHERE course_id = :cid AND status = 'Published' ORDER BY lesson_order ASC, id ASC"
        );
        $lStmt->execute([':cid' => $course['id']]);
        $course['lessons'] = $lStmt->fetchAll();
        $course['lessons_count'] = count($course['lessons']);
        $course['is_enrolled'] = $isEnrolled;

        return $course;
    }

    public function listAdminCourses(array $query = []): array
    {
        $pdo = Database::connection();
        $where = ['c.deleted_at IS NULL'];
        $params = [];

        if (!empty($query['status'])) {
            $where[] = 'c.status = :st';
            $params[':st'] = $query['status'];
        }
        if (!empty($query['q'])) {
            $where[] = '(c.title LIKE :q1 OR c.slug LIKE :q2)';
            $params[':q1'] = '%' . $query['q'] . '%';
            $params[':q2'] = '%' . $query['q'] . '%';
        }

        $sql = 'SELECT c.*, cat.category_name AS category_name, i.full_name AS instructor_name,
                       (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons_count
                FROM courses c
                LEFT JOIN categories cat ON cat.id = c.category_id
                LEFT JOIN instructors i ON i.id = c.instructor_id
                WHERE ' . implode(' AND ', $where) . ' ORDER BY c.id DESC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function createCourse(array $input, int $adminId, string $adminRole, string $ip): array
    {
        Validator::validateOrFail($input, [
            'title' => 'required|min:3|max:200',
            'description' => 'required|min:10',
            'price' => 'numeric',
            'difficulty' => 'in:Beginner,Intermediate,Advanced',
            'status' => 'in:Published,Draft,Pending,Archived',
        ]);

        $pdo = Database::connection();
        $title = Security::cleanString($input['title']);
        $slug = Security::slugify($input['slug'] ?? $title);

        if ($slug === '') {
            throw new RuntimeException('Course slug cannot be empty.', 422);
        }

        $dup = $pdo->prepare('SELECT id FROM courses WHERE slug = :s LIMIT 1');
        $dup->execute([':s' => $slug]);
        if ($dup->fetch()) {
            $slug .= '-' . substr(bin2hex(random_bytes(2)), 0, 4);
        }

        $catId = !empty($input['category_id']) ? (int) $input['category_id'] : null;
        $instId = !empty($input['instructor_id']) ? (int) $input['instructor_id'] : null;

        if ($catId !== null) {
            $cCheck = $pdo->prepare('SELECT id FROM categories WHERE id = :id LIMIT 1');
            $cCheck->execute([':id' => $catId]);
            if (!$cCheck->fetch()) {
                throw new RuntimeException('Referenced category does not exist.', 422);
            }
        }
        if ($instId !== null) {
            $iCheck = $pdo->prepare('SELECT id FROM instructors WHERE id = :id LIMIT 1');
            $iCheck->execute([':id' => $instId]);
            if (!$iCheck->fetch()) {
                throw new RuntimeException('Referenced instructor does not exist.', 422);
            }
        }

        $status = $input['status'] ?? 'Draft';
        $stmt = $pdo->prepare(
            "INSERT INTO courses (title, slug, description, thumbnail, category_id, instructor_id, price, duration, difficulty, requirements, learning_outcomes, is_featured, status, published_at)
             VALUES (:t, :s, :d, :th, :cid, :iid, :p, :dur, :diff, :req, :out, :feat, :st, IF(:st2 = 'Published', NOW(), NULL))"
        );
        $stmt->execute([
            ':t' => $title,
            ':s' => $slug,
            ':d' => trim((string) $input['description']),
            ':th' => Security::cleanString($input['thumbnail'] ?? '') ?: null,
            ':cid' => $catId,
            ':iid' => $instId,
            ':p' => max(0, (float) ($input['price'] ?? 0)),
            ':dur' => Security::cleanString($input['duration'] ?? '') ?: null,
            ':diff' => $input['difficulty'] ?? 'Beginner',
            ':req' => trim((string) ($input['requirements'] ?? '')) ?: null,
            ':out' => trim((string) ($input['learning_outcomes'] ?? '')) ?: null,
            ':feat' => !empty($input['is_featured']) ? 1 : 0,
            ':st' => $status,
            ':st2' => $status,
        ]);

        $courseId = (int) $pdo->lastInsertId();
        ActivityLogService::log($adminId, $adminRole, 'COURSE_CREATED', "Created course '{$title}'.", 'course', $courseId, 'Completed', $ip);

        return $this->getAdminCourseById($courseId);
    }

    public function updateCourse(int $id, array $input, int $adminId, string $adminRole, string $ip): array
    {
        $existing = $this->getAdminCourseById($id);
        $pdo = Database::connection();

        $title = Security::cleanString($input['title'] ?? $existing['title']);
        $slug = Security::slugify($input['slug'] ?? $existing['slug']);

        $dup = $pdo->prepare('SELECT id FROM courses WHERE slug = :s AND id <> :id LIMIT 1');
        $dup->execute([':s' => $slug, ':id' => $id]);
        if ($dup->fetch()) {
            throw new RuntimeException('Another course already uses this slug.', 409);
        }

        $status = $input['status'] ?? $existing['status'];
        $stmt = $pdo->prepare(
            "UPDATE courses
             SET title = :t, slug = :s, description = :d, thumbnail = :th, category_id = :cid, instructor_id = :iid,
                 price = :p, duration = :dur, difficulty = :diff, requirements = :req, learning_outcomes = :out,
                 is_featured = :feat, status = :st,
                 published_at = IF(:st2 = 'Published', COALESCE(published_at, NOW()), published_at)
             WHERE id = :id"
        );
        $stmt->execute([
            ':t' => $title,
            ':s' => $slug,
            ':d' => trim((string) ($input['description'] ?? $existing['description'])),
            ':th' => isset($input['thumbnail']) ? (Security::cleanString((string) $input['thumbnail']) ?: null) : $existing['thumbnail'],
            ':cid' => isset($input['category_id']) ? ($input['category_id'] ? (int) $input['category_id'] : null) : $existing['category_id'],
            ':iid' => isset($input['instructor_id']) ? ($input['instructor_id'] ? (int) $input['instructor_id'] : null) : $existing['instructor_id'],
            ':p' => isset($input['price']) ? max(0, (float) $input['price']) : (float) $existing['price'],
            ':dur' => isset($input['duration']) ? Security::cleanString((string) $input['duration']) : $existing['duration'],
            ':diff' => $input['difficulty'] ?? $existing['difficulty'],
            ':req' => $input['requirements'] ?? $existing['requirements'],
            ':out' => $input['learning_outcomes'] ?? $existing['learning_outcomes'],
            ':feat' => isset($input['is_featured']) ? (!empty($input['is_featured']) ? 1 : 0) : $existing['is_featured'],
            ':st' => $status,
            ':st2' => $status,
            ':id' => $id,
        ]);

        ActivityLogService::log($adminId, $adminRole, 'COURSE_UPDATED', "Updated course '{$title}'.", 'course', $id, 'Completed', $ip);
        return $this->getAdminCourseById($id);
    }

    public function getAdminCourseById(int $id): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT c.*, cat.category_name AS category_name, i.full_name AS instructor_name
             FROM courses c
             LEFT JOIN categories cat ON cat.id = c.category_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE c.id = :id AND c.deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Course not found.', 404);
        }
        return $row;
    }

    public function deleteCourse(int $id, int $adminId, string $adminRole, string $ip): void
    {
        $course = $this->getAdminCourseById($id);
        $pdo = Database::connection();
        // Always move deleted courses to the 7-day Recycle Bin so lessons & progress can be restored
        $pdo->prepare("UPDATE courses SET deleted_at = NOW(), deleted_by = :uid, status = 'Archived' WHERE id = :id")
            ->execute([':uid' => $adminId, ':id' => $id]);
        ActivityLogService::log($adminId, $adminRole, 'COURSE_MOVED_TO_RECYCLE_BIN', "Moved course '{$course['title']}' to Recycle Bin (7-day retention).", 'course', $id, 'Completed', $ip);
    }

    public function verifyStudentEnrollment(int $studentId, int $courseId): void
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT id FROM enrollments WHERE student_id = :sid AND course_id = :cid AND enrollment_status IN ('Approved', 'Completed') LIMIT 1"
        );
        $stmt->execute([':sid' => $studentId, ':cid' => $courseId]);
        if (!$stmt->fetch()) {
            throw new RuntimeException('You are not authorized to access lessons for this course.', 403);
        }
    }

    public function getStudentCourseLessons(int $studentId, int $courseId): array
    {
        $this->verifyStudentEnrollment($studentId, $courseId);
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT l.*, COALESCE(lp.is_completed, 0) AS is_completed, lp.completed_at,
                    (SELECT la.file_path FROM lesson_attachments la WHERE la.lesson_id = l.id ORDER BY la.id ASC LIMIT 1) AS attachments
             FROM lessons l
             LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.student_id = :sid
             WHERE l.course_id = :cid AND l.status = 'Published' AND l.deleted_at IS NULL
             ORDER BY l.lesson_order ASC, l.id ASC"
        );
        $stmt->execute([':sid' => $studentId, ':cid' => $courseId]);
        $rows = $stmt->fetchAll();

        $attStmt = $pdo->prepare('SELECT id, lesson_id, file_name, file_path, file_type, file_size FROM lesson_attachments WHERE lesson_id = :lid ORDER BY id ASC');
        foreach ($rows as &$r) {
            $attStmt->execute([':lid' => (int) $r['id']]);
            $r['materials'] = $attStmt->fetchAll();
            if (empty($r['youtube_video_id']) && !empty($r['video_url'])) {
                $r['youtube_video_id'] = \App\Helpers\YouTube::extractVideoId((string) $r['video_url']);
            }
        }
        return $rows;
    }

    public function markLessonCompletion(int $studentId, int $lessonId, bool $completed, string $ip): array
    {
        $pdo = Database::connection();
        $lStmt = $pdo->prepare("SELECT id, course_id, title FROM lessons WHERE id = :id AND status = 'Published' LIMIT 1");
        $lStmt->execute([':id' => $lessonId]);
        $lesson = $lStmt->fetch();
        if (!$lesson) {
            throw new RuntimeException('Lesson not found.', 404);
        }

        $courseId = (int) $lesson['course_id'];
        $this->verifyStudentEnrollment($studentId, $courseId);

        if ($completed) {
            $pdo->prepare(
                'INSERT INTO lesson_progress (student_id, course_id, lesson_id, is_completed, completed_at, last_accessed_at)
                 VALUES (:sid, :cid, :lid, 1, NOW(), NOW())
                 ON DUPLICATE KEY UPDATE is_completed = 1, completed_at = NOW(), last_accessed_at = NOW()'
            )->execute([':sid' => $studentId, ':cid' => $courseId, ':lid' => $lessonId]);
        } else {
            $pdo->prepare('UPDATE lesson_progress SET is_completed = 0, completed_at = NULL, last_accessed_at = NOW() WHERE student_id = :sid AND lesson_id = :lid')
                ->execute([':sid' => $studentId, ':lid' => $lessonId]);
        }

        $totStmt = $pdo->prepare("SELECT COUNT(*) FROM lessons WHERE course_id = :cid AND status = 'Published'");
        $totStmt->execute([':cid' => $courseId]);
        $totalLessons = (int) $totStmt->fetchColumn();

        $doneStmt = $pdo->prepare('SELECT COUNT(*) FROM lesson_progress WHERE student_id = :sid AND course_id = :cid AND is_completed = 1');
        $doneStmt->execute([':sid' => $studentId, ':cid' => $courseId]);
        $doneLessons = (int) $doneStmt->fetchColumn();

        if ($totalLessons > 0 && $doneLessons >= $totalLessons) {
            $pdo->prepare("UPDATE enrollments SET enrollment_status = 'Completed', completed_at = COALESCE(completed_at, NOW()) WHERE student_id = :sid AND course_id = :cid")
                ->execute([':sid' => $studentId, ':cid' => $courseId]);

            $certCode = 'AQ-CERT-' . date('Y') . '-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8));
            $pdo->prepare(
                "INSERT IGNORE INTO certificates (student_id, course_id, certificate_number, issue_date, status) VALUES (:sid, :cid, :code, CURDATE(), 'Active')"
            )->execute([':sid' => $studentId, ':cid' => $courseId, ':code' => $certCode]);
        }

        ActivityLogService::log(
            $studentId,
            'student',
            $completed ? 'LESSON_COMPLETED' : 'LESSON_INCOMPLETE',
            "Lesson '{$lesson['title']}' marked " . ($completed ? 'completed' : 'incomplete') . '.',
            'lesson',
            $lessonId,
            'Completed',
            $ip
        );

        return [
            'lesson_id' => $lessonId,
            'is_completed' => $completed,
            'completed_lessons' => $doneLessons,
            'total_lessons' => $totalLessons,
        ];
    }
}
