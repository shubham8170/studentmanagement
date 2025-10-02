require('dotenv').config();
const { Pool } = require('pg');

const DB_CONFIG = {
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || 'enrollment_db',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  max: 10,
};

const pool = new Pool(DB_CONFIG);

class EnrollmentError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EnrollmentError';
  }
}

function timeToSeconds(t) {
  if (!t) return null;
  const parts = t.split(':').map(Number);
  if (parts.length === 2) parts.push(0);
  const [h, m, s] = parts;
  return h * 3600 + m * 60 + s;
}

function timesOverlap(startA, endA, startB, endB) {
  return !(endA <= startB || startA >= endB);
}

async function saveStudentCourseSelection(studentId, courseIdList) {
  if (!Array.isArray(courseIdList) || courseIdList.length === 0) {
    throw new EnrollmentError('courseIdList must be a non-empty array');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const studentRes = await client.query(
      'SELECT college_id FROM students WHERE student_id = $1',
      [studentId]
    );
    if (studentRes.rowCount === 0) throw new EnrollmentError('Student not found');
    const studentCollege = studentRes.rows[0].college_id;

    const courseRes = await client.query(
      'SELECT course_id, college_id FROM courses WHERE course_id = ANY($1)',
      [courseIdList]
    );
    if (courseRes.rowCount !== courseIdList.length) {
      const found = new Set(courseRes.rows.map(r => r.course_id));
      const missing = courseIdList.filter(cid => !found.has(cid));
      throw new EnrollmentError('Some courses not found: ' + missing.join(','));
    }

    for (const r of courseRes.rows) {
      if (r.college_id !== studentCollege) {
        throw new EnrollmentError(`Course ${r.course_id} does not belong to student's college`);
      }
    }

    const ttRes = await client.query(
      `SELECT course_id, day_of_week, start_time::text AS start_time, end_time::text AS end_time
       FROM course_timetables
       WHERE course_id = ANY($1)`,
      [courseIdList]
    );

    const ttMap = new Map();
    for (const row of ttRes.rows) {
      const arr = ttMap.get(row.course_id) || [];
      arr.push({
        day: row.day_of_week,
        start: timeToSeconds(row.start_time),
        end: timeToSeconds(row.end_time),
      });
      ttMap.set(row.course_id, arr);
    }

    for (const cid of courseIdList) {
      if (!ttMap.has(cid) || ttMap.get(cid).length === 0) {
        throw new EnrollmentError(`Course ${cid} has no timetable entries`);
      }
    }

    for (let i = 0; i < courseIdList.length; i++) {
      for (let j = i + 1; j < courseIdList.length; j++) {
        const slots1 = ttMap.get(courseIdList[i]);
        const slots2 = ttMap.get(courseIdList[j]);
        for (const s1 of slots1) {
          for (const s2 of slots2) {
            if (s1.day === s2.day && timesOverlap(s1.start, s1.end, s2.start, s2.end)) {
              throw new EnrollmentError(
                `Timetable clash between courses ${courseIdList[i]} and ${courseIdList[j]} on day ${s1.day}`
              );
            }
          }
        }
      }
    }

    const existingRes = await client.query(
      `SELECT sc.course_id, ct.day_of_week, ct.start_time::text AS start_time, ct.end_time::text AS end_time
       FROM student_course_selections sc
       JOIN course_timetables ct ON ct.course_id = sc.course_id
       WHERE sc.student_id = $1`,
      [studentId]
    );
    const existing = existingRes.rows.map(r => ({
      course_id: r.course_id,
      day: r.day_of_week,
      start: timeToSeconds(r.start_time),
      end: timeToSeconds(r.end_time),
    }));

    for (const cid of courseIdList) {
      const newSlots = ttMap.get(cid);
      for (const ns of newSlots) {
        for (const ex of existing) {
          if (ns.day === ex.day && timesOverlap(ns.start, ns.end, ex.start, ex.end)) {
            throw new EnrollmentError(
              `Timetable clash between new course ${cid} and existing course ${ex.course_id} on day ${ns.day}`
            );
          }
        }
      }
    }

    const values = [];
    const params = [];
    let idx = 1;
    for (const cid of courseIdList) {
      values.push(`($${idx++}, $${idx++})`);
      params.push(studentId, cid);
    }
    const insertQuery = `
      INSERT INTO student_course_selections (student_id, course_id)
      VALUES ${values.join(', ')}
      ON CONFLICT (student_id, course_id) DO NOTHING
    `;
    await client.query(insertQuery, params);

    await client.query('COMMIT');
    return { status: 'ok', enrolled: courseIdList.length };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err instanceof EnrollmentError) throw err;
    throw new EnrollmentError(err.message || String(err));
  } finally {
    client.release();
  }
}

module.exports = { saveStudentCourseSelection, EnrollmentError };
