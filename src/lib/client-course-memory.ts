"use client";

import { buildSubjectCourseMemory, normalizeSubjectKey } from "./course-memory";
import type { CourseClassRecord, SubjectCourseMemory } from "./types";

const STORAGE_KEY = "pulseclass_course_memory_v1";

function readStorageMap(): Record<string, CourseClassRecord[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CourseClassRecord[]>;
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalCourseRecord(record: CourseClassRecord): void {
  try {
    const key = normalizeSubjectKey(record.subject);
    if (!key) return;
    const map = readStorageMap();
    const existing = Array.isArray(map[key]) ? map[key] : [];
    const updated = [
      record,
      ...existing.filter((item) => item.sessionId !== record.sessionId),
    ].slice(0, 20);
    map[key] = updated;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

export function getMergedSubjectCourseMemory(
  subject: string,
  serverMemory: SubjectCourseMemory | null
): SubjectCourseMemory | null {
  const key = normalizeSubjectKey(subject);
  if (!key) return serverMemory;

  const localMap = readStorageMap();
  const localRecords = Array.isArray(localMap[key]) ? localMap[key] : [];
  const serverRecords = serverMemory?.recentClasses ?? [];

  const mergedById = new Map<string, CourseClassRecord>();
  for (const rec of [...serverRecords, ...localRecords]) {
    mergedById.set(rec.sessionId, rec);
  }

  return buildSubjectCourseMemory(subject, Array.from(mergedById.values()));
}
