import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, Star, User } from 'lucide-react';
import { formatCurrency, formatDuration, resolveMediaUrl } from '../../utils/formatters';

export default function CourseCard({ course }) {
  if (!course) return null;
  const slugOrId = course.slug || course.id;
  const thumb = resolveMediaUrl(course.thumbnail);

  return (
    <div className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col">
      <Link to={`/courses/${slugOrId}`} className="relative block aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1E293B] to-[#111827] text-white">
            <BookOpen className="w-10 h-10 text-[#FACC15]" />
          </div>
        )}
        {course.category_name && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/95 dark:bg-slate-900/95 text-[#1E293B] dark:text-white shadow-xs">
            {course.category_name}
          </span>
        )}
        {course.difficulty && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FACC15] text-[#111827]">
            {course.difficulty}
          </span>
        )}
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <Link
          to={`/courses/${slugOrId}`}
          className="text-base font-bold text-[#1E293B] dark:text-white hover:text-[#DC2626] dark:hover:text-[#F97316] transition-colors line-clamp-2"
        >
          {course.title}
        </Link>

        {course.instructor_name && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <User className="w-3.5 h-3.5 text-[#F97316]" />
            <span className="truncate">{course.instructor_name}</span>
          </div>
        )}

        <div className="mt-3 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          {course.duration && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(course.duration)}
            </span>
          )}
          {course.lessons_count !== undefined && (
            <span className="inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              {course.lessons_count} lessons
            </span>
          )}
          {course.rating !== undefined && Number(course.rating) > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
              <Star className="w-3.5 h-3.5 fill-[#FACC15] text-[#FACC15]" />
              {Number(course.rating).toFixed(1)}
            </span>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-lg font-extrabold text-[#DC2626]">
            {Number(course.price) > 0 ? formatCurrency(course.price) : 'Free'}
          </span>
          <Link
            to={`/courses/${slugOrId}`}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#DC2626] text-white hover:bg-red-700 transition-colors"
          >
            View Course
          </Link>
        </div>
      </div>
    </div>
  );
}
