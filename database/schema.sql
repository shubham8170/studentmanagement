-- ----------------------------
-- Drop existing tables (if needed)
-- ----------------------------
DROP TABLE IF EXISTS student_course_selections CASCADE;
DROP TABLE IF EXISTS course_timetables CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS colleges CASCADE;

-- ----------------------------
-- Colleges
-- ----------------------------
CREATE TABLE colleges (
    college_id TEXT PRIMARY KEY,
    name TEXT NOT NULL
);

-- ----------------------------
-- Students
-- ----------------------------
CREATE TABLE students (
    student_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    college_id TEXT REFERENCES colleges(college_id)
);

-- ----------------------------
-- Courses
-- ----------------------------
CREATE TABLE courses (
    course_id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    college_id TEXT REFERENCES colleges(college_id)
);

-- ----------------------------
-- Course Timetables
-- ----------------------------
CREATE TABLE course_timetables (
    timetable_id TEXT PRIMARY KEY,
    course_id TEXT REFERENCES courses(course_id),
    day_of_week INT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL
);

-- ----------------------------
-- Student Course Selections
-- ----------------------------
CREATE TABLE student_course_selections (
    student_id TEXT REFERENCES students(student_id),
    course_id TEXT REFERENCES courses(course_id),
    PRIMARY KEY (student_id, course_id)
);
