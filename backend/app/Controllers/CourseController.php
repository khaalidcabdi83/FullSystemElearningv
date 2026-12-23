<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\FileUpload;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Helpers\Validator;
use App\Services\CourseService;

final class CourseController
{
    private CourseService $courses;

    public function __construct()
    {
        $this->courses = new CourseService();
    }

    public function publicIndex(Request $request): never
    {
        $rows = $this->courses->listPublicCourses($request->queryAll());
        Response::success('Courses retrieved.', ['courses' => $rows]);
    }

    public function featured(Request $request): never
    {
        $pdo = Database::connection();
        $limit = min(20, max(1, (int) $request->query('limit', 6)));
        $stmt = $pdo->prepare(
            "SELECT c.*, cat.category_name AS category_name, i.full_name AS instructor_name,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS lessons_count
             FROM courses c
             LEFT JOIN categories cat ON cat.id = c.category_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE c.status = 'Published' AND c.deleted_at IS NULL
             ORDER BY c.is_featured DESC, c.id DESC
             LIMIT {$limit}"
        );
        $stmt->execute();
        Response::success('Featured courses retrieved.', ['courses' => $stmt->fetchAll()]);
    }

    public function latest(Request $request): never
    {
        $rows = $this->courses->listPublicCourses(array_merge($request->queryAll(), ['sort' => 'latest']));
        Response::success('Latest courses retrieved.', ['courses' => $rows]);
    }

    public function publicShow(Request $request): never
    {
        $slugOrId = (string) $request->param('id');
        $user = $request->user();
        $studentId = ($user && ($user['role'] ?? '') === 'student') ? (int) $user['id'] : null;
        $course = $this->courses->getPublicCourseDetail($slugOrId, $studentId);
        Response::success('Course details retrieved.', $course);
    }

    public function publicCategories(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            "SELECT cat.*, cat.category_name AS name,
                    (SELECT COUNT(*) FROM courses c WHERE c.category_id = cat.id AND c.status = 'Published' AND c.deleted_at IS NULL) AS courses_count
             FROM categories cat WHERE cat.status = 'Active' ORDER BY cat.category_name ASC"
        )->fetchAll();
        Response::success('Categories retrieved.', ['categories' => $rows]);
    }

    public function publicInstructors(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            "SELECT i.*, (SELECT COUNT(*) FROM courses c WHERE c.instructor_id = i.id AND c.status = 'Published' AND c.deleted_at IS NULL) AS courses_count
             FROM instructors i WHERE i.status = 'Active' ORDER BY i.id DESC"
        )->fetchAll();
        Response::success('Instructors retrieved.', ['instructors' => $rows]);
    }

    public function publicInstructorShow(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare("SELECT * FROM instructors WHERE id = :id AND status = 'Active' LIMIT 1");
        $stmt->execute([':id' => $id]);
        $inst = $stmt->fetch();
        if (!$inst) {
            Response::error('Instructor not found.', 404);
        }
        $cStmt = $pdo->prepare("SELECT * FROM courses WHERE instructor_id = :id AND status = 'Published' AND deleted_at IS NULL ORDER BY id DESC");
        $cStmt->execute([':id' => $id]);
        $inst['courses'] = $cStmt->fetchAll();
        Response::success('Instructor retrieved.', $inst);
    }

    public function publicReviews(Request $request): never
    {
        $courseId = (int) $request->param('id');
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT r.*, r.review AS comment, u.full_name AS student_name
             FROM course_reviews r INNER JOIN users u ON u.id = r.student_id
             WHERE r.course_id = :cid AND r.status = 'Approved' ORDER BY r.id DESC"
        );
        $stmt->execute([':cid' => $courseId]);
        Response::success('Reviews retrieved.', ['reviews' => $stmt->fetchAll()]);
    }

    public function submitReview(Request $request): never
    {
        $courseId = (int) $request->param('id');
        $studentId = (int) $request->userId();
        $this->courses->verifyStudentEnrollment($studentId, $courseId);

        Validator::validateOrFail($request->all(), [
            'rating' => 'required|numeric',
            'comment' => 'required|min:3|max:1500',
        ]);

        $rating = min(5, max(1, (int) $request->input('rating', 5)));
        $pdo = Database::connection();
        $pdo->prepare(
            "INSERT INTO course_reviews (student_id, course_id, rating, review, status)
             VALUES (:sid, :cid, :r, :c, 'Pending')
             ON DUPLICATE KEY UPDATE rating = VALUES(rating), review = VALUES(review), status = 'Pending'"
        )->execute([
            ':sid' => $studentId,
            ':cid' => $courseId,
            ':r' => $rating,
            ':c' => Security::cleanString((string) ($request->input('comment') ?? $request->input('review'))),
        ]);
        Response::success('Review submitted for moderation.', null, 201);
    }

    public function studentMyCourses(Request $request): never
    {
        $sid = (int) $request->userId();
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT c.*, i.full_name AS instructor_name, e.enrollment_status, e.requested_at AS enrollment_date,
                    (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'Published') AS total_lessons,
                    (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.course_id = c.id AND lp.student_id = :sid1 AND lp.is_completed = 1) AS completed_lessons
             FROM enrollments e
             INNER JOIN courses c ON c.id = e.course_id
             LEFT JOIN instructors i ON i.id = c.instructor_id
             WHERE e.student_id = :sid2 AND e.enrollment_status IN ('Approved', 'Completed') AND c.deleted_at IS NULL
             ORDER BY e.id DESC"
        );
        $stmt->execute([':sid1' => $sid, ':sid2' => $sid]);
        $rows = array_map(function (array $r): array {
            $t = (int) $r['total_lessons'];
            $d = (int) $r['completed_lessons'];
            $r['progress_percentage'] = $t > 0 ? (int) round(($d / $t) * 100) : 0;
            return $r;
        }, $stmt->fetchAll());
        Response::success('Enrolled courses retrieved.', ['courses' => $rows]);
    }

    public function studentCourseShow(Request $request): never
    {
        $sid = (int) $request->userId();
        $cid = (int) $request->param('id');
        $this->courses->verifyStudentEnrollment($sid, $cid);
        Response::success('Authorized course loaded.', $this->courses->getAdminCourseById($cid));
    }

    public function adminIndex(Request $request): never
    {
        Response::success('Admin courses retrieved.', ['courses' => $this->courses->listAdminCourses($request->queryAll())]);
    }

    public function adminShow(Request $request): never
    {
        Response::success('Course retrieved.', $this->courses->getAdminCourseById((int) $request->param('id')));
    }

    public function adminStore(Request $request): never
    {
        $actor = $request->user();
        $course = $this->courses->createCourse($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Course created.', $course, 201);
    }

    public function adminUpdate(Request $request): never
    {
        $actor = $request->user();
        $course = $this->courses->updateCourse((int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Course updated.', $course);
    }

    public function adminUpdateStatus(Request $request): never
    {
        $actor = $request->user();
        $status = (string) $request->input('status', 'Draft');
        $course = $this->courses->updateCourse((int) $request->param('id'), ['status' => $status], (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Course status updated.', $course);
    }

    public function adminDestroy(Request $request): never
    {
        $actor = $request->user();
        $this->courses->deleteCourse((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Course deleted.');
    }

    public function uploadThumbnail(Request $request): never
    {
        $file = $_FILES['thumbnail'] ?? $_FILES['file'] ?? [];
        $rel = FileUpload::storeImage($file, 'thumbnails');
        $url = '/uploads/' . $rel;
        Response::success('Thumbnail uploaded.', ['url' => $url, 'path' => $url]);
    }

    public function adminCategories(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT c.*, c.category_name AS name, (SELECT COUNT(*) FROM courses crs WHERE crs.category_id = c.id AND crs.deleted_at IS NULL) AS courses_count
             FROM categories c ORDER BY c.id DESC'
        )->fetchAll();
        Response::success('Categories retrieved.', ['categories' => $rows]);
    }

    public function createCategory(Request $request): never
    {
        $name = Security::cleanString((string) ($request->input('name') ?? $request->input('category_name') ?? ''));
        if (strlen($name) < 2) {
            Response::error('Category name is required.', 422);
        }
        $slug = Security::slugify((string) $request->input('slug', $name));
        $pdo = Database::connection();
        $pdo->prepare('INSERT INTO categories (category_name, slug, description, status) VALUES (:n, :s, :d, :st)')
            ->execute([':n' => $name, ':s' => $slug, ':d' => Security::cleanString((string) $request->input('description', '')), ':st' => $request->input('status', 'Active')]);
        Response::success('Category created.', ['id' => (int) $pdo->lastInsertId()], 201);
    }

    public function updateCategory(Request $request): never
    {
        $id = (int) $request->param('id');
        $name = Security::cleanString((string) ($request->input('name') ?? $request->input('category_name') ?? ''));
        $slug = Security::slugify((string) $request->input('slug', $name));
        $pdo = Database::connection();
        $pdo->prepare('UPDATE categories SET category_name = :n, slug = :s, description = :d, status = :st WHERE id = :id')
            ->execute([':n' => $name, ':s' => $slug, ':d' => Security::cleanString((string) $request->input('description', '')), ':st' => $request->input('status', 'Active'), ':id' => $id]);
        Response::success('Category updated.');
    }

    public function deleteCategory(Request $request): never
    {
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM categories WHERE id = :id')->execute([':id' => (int) $request->param('id')]);
        Response::success('Category deleted.');
    }

    public function adminInstructors(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query('SELECT i.*, (SELECT COUNT(*) FROM courses c WHERE c.instructor_id = i.id AND c.deleted_at IS NULL) AS courses_count FROM instructors i ORDER BY i.id DESC')->fetchAll();
        Response::success('Instructors retrieved.', ['instructors' => $rows]);
    }

    public function createInstructor(Request $request): never
    {
        Validator::validateOrFail($request->all(), ['full_name' => 'required|min:2', 'email' => 'required|email']);
        $pdo = Database::connection();
        $email = strtolower(Security::cleanString((string) $request->input('email')));
        $dup = $pdo->prepare('SELECT id FROM instructors WHERE email = :em LIMIT 1');
        $dup->execute([':em' => $email]);
        if ($dup->fetch()) {
            Response::error('An instructor with this email address already exists.', 422);
        }
        $allowedStatuses = ['Active', 'Inactive', 'Suspended'];
        $rawStatus = (string) $request->input('status', 'Active');
        $status = in_array($rawStatus, $allowedStatuses, true) ? $rawStatus : 'Active';

        $pdo->prepare('INSERT INTO instructors (full_name, email, specialty, experience, bio, avatar, status) VALUES (:fn, :em, :sp, :exp, :bio, :av, :st)')
            ->execute([
                ':fn' => Security::cleanString((string) $request->input('full_name')),
                ':em' => $email,
                ':sp' => Security::cleanString((string) $request->input('specialty', '')),
                ':exp' => Security::cleanString((string) $request->input('experience', '')) ?: null,
                ':bio' => Security::cleanString((string) $request->input('bio', '')),
                ':av' => Security::cleanString((string) $request->input('avatar', '')) ?: null,
                ':st' => $status,
            ]);
        $id = (int) $pdo->lastInsertId();
        $rowStmt = $pdo->prepare('SELECT i.*, 0 AS courses_count FROM instructors i WHERE i.id = :id LIMIT 1');
        $rowStmt->execute([':id' => $id]);
        Response::success('Instructor created.', ['id' => $id, 'instructor' => $rowStmt->fetch()], 201);
    }

    public function updateInstructor(Request $request): never
    {
        $id = (int) $request->param('id');
        Validator::validateOrFail($request->all(), ['full_name' => 'required|min:2', 'email' => 'required|email']);
        $pdo = Database::connection();
        $exists = $pdo->prepare('SELECT id FROM instructors WHERE id = :id LIMIT 1');
        $exists->execute([':id' => $id]);
        if (!$exists->fetch()) {
            Response::error('Instructor not found.', 404);
        }
        $email = strtolower(Security::cleanString((string) $request->input('email')));
        $dup = $pdo->prepare('SELECT id FROM instructors WHERE email = :em AND id != :id LIMIT 1');
        $dup->execute([':em' => $email, ':id' => $id]);
        if ($dup->fetch()) {
            Response::error('Another instructor already uses this email address.', 422);
        }
        $allowedStatuses = ['Active', 'Inactive', 'Suspended'];
        $rawStatus = (string) $request->input('status', 'Active');
        $status = in_array($rawStatus, $allowedStatuses, true) ? $rawStatus : 'Active';

        $pdo->prepare('UPDATE instructors SET full_name = :fn, email = :em, specialty = :sp, experience = :exp, bio = :bio, avatar = :av, status = :st WHERE id = :id')
            ->execute([
                ':fn' => Security::cleanString((string) $request->input('full_name', '')),
                ':em' => $email,
                ':sp' => Security::cleanString((string) $request->input('specialty', '')),
                ':exp' => Security::cleanString((string) $request->input('experience', '')) ?: null,
                ':bio' => Security::cleanString((string) $request->input('bio', '')),
                ':av' => Security::cleanString((string) $request->input('avatar', '')) ?: null,
                ':st' => $status,
                ':id' => $id,
            ]);
        Response::success('Instructor updated.');
    }

    public function deleteInstructor(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $exists = $pdo->prepare('SELECT id FROM instructors WHERE id = :id LIMIT 1');
        $exists->execute([':id' => $id]);
        if (!$exists->fetch()) {
            Response::error('Instructor not found.', 404);
        }
        $pdo->prepare('DELETE FROM instructors WHERE id = :id')->execute([':id' => $id]);
        Response::success('Instructor deleted.');
    }

    public function adminReviews(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query(
            'SELECT r.*, r.review AS comment, c.title AS course_title, u.full_name AS student_name
             FROM course_reviews r
             INNER JOIN courses c ON c.id = r.course_id
             INNER JOIN users u ON u.id = r.student_id
             ORDER BY r.id DESC'
        )->fetchAll();
        Response::success('Reviews retrieved.', ['reviews' => $rows]);
    }

    public function updateReviewStatus(Request $request): never
    {
        $status = (string) $request->input('status', 'Approved');
        if (!in_array($status, ['Pending', 'Approved', 'Rejected'], true)) {
            Response::error('Invalid review status.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare('UPDATE course_reviews SET status = :st WHERE id = :id')->execute([':st' => $status, ':id' => (int) $request->param('id')]);
        Response::success('Review status updated.');
    }

    public function deleteReview(Request $request): never
    {
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM course_reviews WHERE id = :id')->execute([':id' => (int) $request->param('id')]);
        Response::success('Review deleted.');
    }
}
