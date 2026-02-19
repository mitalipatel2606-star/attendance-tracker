const express = require("express");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());


let students = [
    { id: "s1", name: "Alice Johnson", rollNo: "AWD-001" },
    { id: "s2", name: "Bob Smith", rollNo: "AWD-002" },
    { id: "s3", name: "Carol White", rollNo: "AWD-003" },
];

let attendance = []; // { id, studentId, date, status: "present"|"absent"|"late" }


// GET  /api/students         → list all students
app.get("/api/students", (req, res) => {
    res.json({ success: true, data: students });
});

// POST /api/students         → add a new student
app.post("/api/students", (req, res) => {
    const { name, rollNo } = req.body;
    if (!name || !rollNo) {
        return res.status(400).json({ success: false, message: "name and rollNo are required" });
    }
    const student = { id: uuidv4(), name, rollNo };
    students.push(student);
    res.status(201).json({ success: true, data: student });
});

// DELETE /api/students/:id   → remove a student
app.delete("/api/students/:id", (req, res) => {
    const index = students.findIndex((s) => s.id === req.params.id);
    if (index === -1) return res.status(404).json({ success: false, message: "Student not found" });
    students.splice(index, 1);
    attendance = attendance.filter((a) => a.studentId !== req.params.id);
    res.json({ success: true, message: "Student deleted" });
});

// ─── Attendance Routes ───────────────────────────────────────────────────────

// POST /api/attendance        → mark attendance for a student
//   body: { studentId, date, status }
app.post("/api/attendance", (req, res) => {
    const { studentId, date, status } = req.body;

    if (!studentId || !date || !status) {
        return res.status(400).json({ success: false, message: "studentId, date, and status are required" });
    }
    if (!["present", "absent", "late"].includes(status)) {
        return res.status(400).json({ success: false, message: "status must be present, absent, or late" });
    }
    if (!students.find((s) => s.id === studentId)) {
        return res.status(404).json({ success: false, message: "Student not found" });
    }

    // Prevent duplicate entry for same student + date
    const existing = attendance.find((a) => a.studentId === studentId && a.date === date);
    if (existing) {
        existing.status = status; // update instead of duplicate
        return res.json({ success: true, data: existing, updated: true });
    }

    const record = { id: uuidv4(), studentId, date, status };
    attendance.push(record);
    res.status(201).json({ success: true, data: record });
});

// GET /api/attendance          → get all records (optional ?date=YYYY-MM-DD filter)
app.get("/api/attendance", (req, res) => {
    const { date } = req.query;
    const filtered = date ? attendance.filter((a) => a.date === date) : attendance;

    // Enrich with student info
    const enriched = filtered.map((a) => ({
        ...a,
        student: students.find((s) => s.id === a.studentId) || null,
    }));

    res.json({ success: true, data: enriched });
});

// GET /api/attendance/:studentId  → get attendance history for one student
app.get("/api/attendance/:studentId", (req, res) => {
    const student = students.find((s) => s.id === req.params.studentId);
    if (!student) return res.status(404).json({ success: false, message: "Student not found" });

    const records = attendance.filter((a) => a.studentId === req.params.studentId);
    const total = records.length;
    const present = records.filter((a) => a.status === "present").length;
    const percentage = total ? Math.round((present / total) * 100) : 0;

    res.json({
        success: true,
        data: {
            student,
            records,
            summary: { total, present, absent: records.filter((a) => a.status === "absent").length, late: records.filter((a) => a.status === "late").length, percentage },
        },
    });
});

// GET /api/summary             → class-wide summary for a given date
app.get("/api/summary", (req, res) => {
    const { date } = req.query;
    if (!date) return res.status(400).json({ success: false, message: "date query param required" });

    const dayRecords = attendance.filter((a) => a.date === date);
    const summary = {
        date,
        totalStudents: students.length,
        present: dayRecords.filter((a) => a.status === "present").length,
        absent: dayRecords.filter((a) => a.status === "absent").length,
        late: dayRecords.filter((a) => a.status === "late").length,
        unmarked: students.length - dayRecords.length,
    };

    res.json({ success: true, data: summary });
});

// ─── Start ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
    console.log(`✅  Attendance Tracker API running at http://localhost:${PORT}`);
});

module.exports = app;