require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const { saveStudentCourseSelection, EnrollmentError } = require('./helper');
const { Pool } = require('pg');

const app = express();
const port = process.env.PORT || 3000;

app.use(bodyParser.json());

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || 'enrollment_db',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
});

app.post('/enroll', async (req, res) => {
  try {
    const { studentId, courseIds } = req.body;
    if (!studentId || !Array.isArray(courseIds) || courseIds.length === 0) {
      return res.status(400).json({ error: 'studentId and courseIds are required' });
    }

    const result = await saveStudentCourseSelection(studentId, courseIds);
    res.json(result);
  } catch (err) {
    if (err instanceof EnrollmentError) {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});


app.get('/students', async (req, res) => {
  try {
    const studentRes = await pool.query(`
      SELECT s.student_id, s.name AS student_name, c.name AS college_name
      FROM students s
      JOIN colleges c ON s.college_id = c.college_id
      ORDER BY s.name
    `);

    const students = studentRes.rows;

    const enrollmentRes = await pool.query(`
      SELECT sc.student_id, co.course_id, co.code AS course_code
      FROM student_course_selections sc
      JOIN courses co ON sc.course_id = co.course_id
    `);

    const courseMap = new Map();
    for (const row of enrollmentRes.rows) {
      if (!courseMap.has(row.student_id)) {
        courseMap.set(row.student_id, []);
      }
      courseMap.get(row.student_id).push({
        course_id: row.course_id,
        course_code: row.course_code,
      });
    }

    const result = students.map(s => ({
      student_id: s.student_id,
      student_name: s.student_name,
      college_name: s.college_name,
      courses: courseMap.get(s.student_id) || []
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});


app.put('/courses/:courseId/timetable', async (req, res) => {
  const { courseId } = req.params;
  const { timetableId, day_of_week, start_time, end_time } = req.body;

  if (!timetableId || day_of_week === undefined || !start_time || !end_time) {
    return res.status(400).json({ error: 'timetableId, day_of_week, start_time, end_time are required' });
  }

  try {
    await pool.query('BEGIN');

    const conflictCheck = `
      SELECT scs.student_id
      FROM student_course_selections scs
      JOIN course_timetables ct ON ct.course_id = scs.course_id
      WHERE scs.course_id = $1
        AND ct.day_of_week = $2
        AND NOT ($4 <= ct.start_time OR $3 >= ct.end_time)
    `;
    const conflicts = await pool.query(conflictCheck, [courseId, day_of_week, start_time, end_time]);
    if (conflicts.rows.length > 0) {
      await pool.query('ROLLBACK');
      return res.status(400).json({
        error: `Conflict detected for students: ${conflicts.rows.map(r => r.student_id).join(', ')}`,
      });
    }

    await pool.query(
      `UPDATE course_timetables
       SET day_of_week = $1, start_time = $2, end_time = $3
       WHERE timetable_id = $4`,
      [day_of_week, start_time, end_time, timetableId]
    );

    await pool.query('COMMIT');
    res.json({ status: 'ok' });
  } catch (err) {
    await pool.query('ROLLBACK').catch(() => {});
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ------------------ Start server ------------------
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
