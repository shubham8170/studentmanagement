
INSERT INTO colleges (college_id, name)
VALUES
('clg1', 'Delhi Public School'),
('clg2', 'Kendriya Vidyalay')
ON CONFLICT (college_id) DO NOTHING;


INSERT INTO students (student_id, name, college_id)
VALUES
('student1', 'Shubham', 'clg1'),
('student2', 'Tom', 'clg1'),
('student3', 'Jerry', 'clg2'),
('student4', 'Raj', 'clg2')
ON CONFLICT (student_id) DO NOTHING;


INSERT INTO courses (course_id, code, college_id)
VALUES
('course1', 'CS101', 'clg1'),
('course2', 'MA204', 'clg1'),
('course3', 'AP105', 'clg2'),
('course4', 'CS201', 'clg2')
ON CONFLICT (course_id) DO NOTHING;


INSERT INTO course_timetables (timetable_id, course_id, day_of_week, start_time, end_time)
VALUES
('tt1', 'course1', 1, '09:00', '10:30'),
('tt2', 'course1', 3, '11:00', '12:30'), 
('tt3', 'course2', 1, '10:30', '12:00'), 
('tt4', 'course2', 3, '13:00', '14:30'), 
('tt5', 'course3', 2, '09:00', '11:00'), 
('tt6', 'course4', 4, '14:00', '16:00')  
ON CONFLICT (timetable_id) DO NOTHING;


