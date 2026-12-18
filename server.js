const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
 password: 'Placement@123',
  database: process.env.DB_NAME || 'placement_db',
  waitForConnections: true,
  connectionLimit: 10
});

app.get('/api/dashboard', async (req,res) => {
  try {
    const [[s]] = await pool.query('SELECT COUNT(*) total FROM student');
    const [[c]] = await pool.query("SELECT COUNT(*) total FROM company WHERE job_status='Open'");
    const [[o]] = await pool.query("SELECT COUNT(*) total FROM student WHERE application_status='Offered'");
    const [[a]] = await pool.query("SELECT COUNT(*) total FROM student WHERE application_status='Accepted'");
    res.json({students:s.total, companies:c.total, offers:o.total, accepted:a.total});
  } catch(e){ res.status(500).json({error:e.message}); }
});

app.get('/api/students', async (req,res) => {
  try {
    const [rows] = await pool.query(`SELECT s.*, c.company_name, c.job_role, c.package_lpa, c.min_cgpa, c.max_backlogs
      FROM student s LEFT JOIN company c ON s.applied_company_id=c.company_id ORDER BY s.student_id DESC`);
    res.json(rows);
  } catch(e){ res.status(500).json({error:e.message}); }
});

app.get('/api/companies', async (req,res) => {
  try { const [rows] = await pool.query('SELECT * FROM company ORDER BY company_id DESC'); res.json(rows); }
  catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/apply', async (req,res) => {
  const {student_id, company_id} = req.body;
  try {
    const [[student]] = await pool.query('SELECT * FROM student WHERE student_id=?',[student_id]);
    const [[company]] = await pool.query("SELECT * FROM company WHERE company_id=? AND job_status='Open'",[company_id]);
    if(!student || !company) return res.status(404).json({error:'Student or company not found.'});
    if(student.cgpa < company.min_cgpa || student.backlogs > company.max_backlogs)
      return res.status(400).json({error:`Not eligible. Required CGPA ≥ ${company.min_cgpa} and backlogs ≤ ${company.max_backlogs}.`});
    await pool.query("UPDATE student SET applied_company_id=?, exam_score=NULL, application_status='Exam Eligible' WHERE student_id=?",[company_id,student_id]);
    res.json({message:'Application submitted. Student is eligible for the online exam.'});
  } catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/exam', async (req,res) => {
  const {student_id, score} = req.body;
  try {
    const [[student]] = await pool.query('SELECT * FROM student WHERE student_id=?',[student_id]);
    if(!student || student.application_status !== 'Exam Eligible') return res.status(400).json({error:'Student is not eligible to take the exam.'});
    const finalScore = Number(score);
    if(finalScore < 0 || finalScore > 100) return res.status(400).json({error:'Score must be between 0 and 100.'});
    const status = finalScore > 70 ? 'Offered' : 'Exam Failed';
    await pool.query('UPDATE student SET exam_score=?, application_status=? WHERE student_id=?',[finalScore,status,student_id]);
    res.json({message: finalScore > 70 ? 'Congratulations! Job offer generated.' : 'Exam completed. Score is not above 70%, so no offer was generated.', status});
  } catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/accept', async (req,res) => {
  const {student_id, decision} = req.body;
  try {
    const [[student]] = await pool.query('SELECT * FROM student WHERE student_id=?',[student_id]);
    if(!student || student.application_status !== 'Offered') return res.status(400).json({error:'No active offer found.'});
    const status = decision === 'accept' ? 'Accepted' : 'Rejected';
    await pool.query('UPDATE student SET application_status=? WHERE student_id=?',[status,student_id]);
    res.json({message:`Offer ${decision === 'accept' ? 'accepted' : 'rejected'} successfully.`, status});
  } catch(e){ res.status(500).json({error:e.message}); }
});

app.post('/api/students', async (req, res) => {
  const { roll_no, name, email, department, cgpa, backlogs } = req.body;

  if (
    !roll_no?.trim() ||
    !name?.trim() ||
    !email?.trim() ||
    !department?.trim() ||
    cgpa === '' || cgpa == null ||
    backlogs === '' || backlogs == null
  ) {
    return res.status(400).json({
      error: 'Please fill in all student details.'
    });
  }

  const cgpaValue = Number(cgpa);
  const backlogValue = Number(backlogs);

  if (!Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
    return res.status(400).json({
      error: 'CGPA must be between 0 and 10.'
    });
  }

  if (!Number.isInteger(backlogValue) || backlogValue < 0) {
    return res.status(400).json({
      error: 'Backlogs must be a non-negative integer.'
    });
  }

  try {
    await pool.query(
      `INSERT INTO student
       (roll_no, name, email, department, cgpa, backlogs, application_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Not Applied')`,
      [
        roll_no.trim(),
        name.trim(),
        email.trim(),
        department.trim(),
        cgpaValue,
        backlogValue
      ]
    );

    res.status(201).json({
      message: 'Student added successfully.'
    });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Roll number or email already exists.'
      });
    }

    res.status(500).json({ error: e.message });
  }
});


app.post('/api/companies', async (req, res) => {
  const {
    company_name,
    job_role,
    package_lpa,
    min_cgpa,
    max_backlogs,
    company_logo,
    job_description,
    application_deadline,
    required_skills
  } = req.body;

  try {
    if (
      !company_name?.trim() ||
      !job_role?.trim() ||
      package_lpa == null ||
      min_cgpa == null ||
      max_backlogs == null
    ) {
      return res.status(400).json({
        error: "Please fill in all required company details."
      });
    }

    const packageValue = Number(package_lpa);
    const cgpaValue = Number(min_cgpa);
    const backlogValue = Number(max_backlogs);

    if (!Number.isFinite(packageValue) || packageValue < 0) {
      return res.status(400).json({
        error: "Enter a valid package."
      });
    }

    if (!Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
      return res.status(400).json({
        error: "Minimum CGPA must be between 0 and 10."
      });
    }

    if (!Number.isInteger(backlogValue) || backlogValue < 0) {
      return res.status(400).json({
        error: "Maximum backlogs must be a non-negative integer."
      });
    }

    if (company_logo && !/^https?:\/\//i.test(company_logo.trim())) {
      return res.status(400).json({
        error: "Company logo must be a valid HTTP or HTTPS image URL."
      });
    }

    await pool.query(
      `INSERT INTO company
       (
         company_name,
         job_role,
         package_lpa,
         min_cgpa,
         max_backlogs,
         company_logo,
         job_description,
         application_deadline,
         required_skills
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        company_name.trim(),
        job_role.trim(),
        packageValue,
        cgpaValue,
        backlogValue,
        company_logo?.trim() || null,
        job_description?.trim() || null,
        application_deadline || null,
        required_skills?.trim() || null
      ]
    );

    res.status(201).json({
      message: "Company added successfully."
    });

  } catch (error) {
    console.error("Add company error:", error);

    res.status(500).json({
      error: "Unable to add company. Please try again."
    });
  }
});


app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));

const PORT = process.env.PORT || 3000;
// Automatic coding evaluation using Judge0
const CODING_TESTS = [
  {
    input: "5\n1 2 3 4 5\n",
    expected: "4"
  },
  {
    input: "5\n5 5 4 4 3\n",
    expected: "4"
  },
  {
    input: "1\n7\n",
    expected: "-1"
  },
  {
    input: "4\n-5 -2 -9 -1\n",
    expected: "-2"
  }
];

const SUPPORTED_LANGUAGES = new Set([
  50, // C
  54, // C++
  62, // Java
  71  // Python
]);

const JUDGE0_URL =
  process.env.JUDGE0_URL || "https://ce.judge0.com";

async function runJudge0(sourceCode, languageId, input, expectedOutput) {
  // Create a submission with expected output.
  const createResponse = await fetch(
    `${JUDGE0_URL}/submissions?base64_encoded=false&wait=false`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_code: sourceCode,
        language_id: languageId,
        stdin: input,
        expected_output: expectedOutput,
        cpu_time_limit: 2,
        wall_time_limit: 5,
        memory_limit: 128000
      })
    }
  );

  if (!createResponse.ok) {
    throw new Error("Code execution service could not accept the submission.");
  }

  const submission = await createResponse.json();

  if (!submission.token) {
    throw new Error("Code execution service did not return a submission token.");
  }

  // Poll until execution finishes, with a maximum wait of about 15 seconds.
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 500));

    const resultResponse = await fetch(
      `${JUDGE0_URL}/submissions/${submission.token}?base64_encoded=false`,
      { headers: { Accept: "application/json" } }
    );

    if (!resultResponse.ok) {
      throw new Error("Could not retrieve the code execution result.");
    }

    const result = await resultResponse.json();

    // Status 1 = In Queue; 2 = Processing.
    if (result.status?.id === 1 || result.status?.id === 2) {
      continue;
    }

    return {
  ...result,
  status: result.status,
  stdout: result.stdout,
  stderr: result.stderr,
  compile_output: result.compile_output,
  message: result.message
};
  }

  throw new Error("Code execution timed out. Please try again.");
}

// ==========================================
// UPDATE STUDENT
// ==========================================
app.put('/api/students/:id', async (req, res) => {
  const { id } = req.params;
  const { roll_no, name, email, department, cgpa, backlogs } = req.body;

  if (
    !roll_no?.trim() ||
    !name?.trim() ||
    !email?.trim() ||
    !department?.trim() ||
    cgpa == null || cgpa === '' ||
    backlogs == null || backlogs === ''
  ) {
    return res.status(400).json({ error: 'Fill in all student details.' });
  }

  const cgpaValue = Number(cgpa);
  const backlogValue = Number(backlogs);

  if (!Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
    return res.status(400).json({ error: 'CGPA must be between 0 and 10.' });
  }

  if (!Number.isInteger(backlogValue) || backlogValue < 0) {
    return res.status(400).json({ error: 'Backlogs must be a non-negative integer.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE student
       SET roll_no=?, name=?, email=?, department=?, cgpa=?, backlogs=?
       WHERE student_id=?`,
      [
        roll_no.trim(), name.trim(), email.trim(),
        department.trim(), cgpaValue, backlogValue, id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    res.json({ message: 'Student updated successfully.' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Roll number or email already exists.'
      });
    }
    res.status(500).json({ error: e.message });
  }
});


// ==========================================
// DELETE STUDENT
// ==========================================
app.delete('/api/students/:id', async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM student WHERE student_id=?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    res.json({ message: 'Student deleted successfully.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


// ==========================================
// UPDATE COMPANY
// ==========================================
app.put('/api/companies/:id', async (req, res) => {
  const {
    company_name,
    job_role,
    package_lpa,
    min_cgpa,
    max_backlogs,
    company_logo,
    job_description,
    application_deadline,
    required_skills
  } = req.body;

  if (
    !company_name?.trim() ||
    !job_role?.trim() ||
    package_lpa == null || package_lpa === '' ||
    min_cgpa == null || min_cgpa === '' ||
    max_backlogs == null || max_backlogs === ''
  ) {
    return res.status(400).json({
      error: 'Fill in all required company details.'
    });
  }

  const packageValue = Number(package_lpa);
  const cgpaValue = Number(min_cgpa);
  const backlogValue = Number(max_backlogs);

  if (!Number.isFinite(packageValue) || packageValue < 0) {
    return res.status(400).json({ error: 'Enter a valid package.' });
  }

  if (!Number.isFinite(cgpaValue) || cgpaValue < 0 || cgpaValue > 10) {
    return res.status(400).json({ error: 'CGPA must be between 0 and 10.' });
  }

  if (!Number.isInteger(backlogValue) || backlogValue < 0) {
    return res.status(400).json({ error: 'Backlogs must be a non-negative integer.' });
  }

  if (company_logo && !/^https?:\/\//i.test(company_logo.trim())) {
    return res.status(400).json({ error: 'Logo must be an HTTP or HTTPS URL.' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE company
       SET company_name=?, job_role=?, package_lpa=?,
           min_cgpa=?, max_backlogs=?, company_logo=?,
           job_description=?, application_deadline=?, required_skills=?
       WHERE company_id=?`,
      [
        company_name.trim(),
        job_role.trim(),
        packageValue,
        cgpaValue,
        backlogValue,
        company_logo?.trim() || null,
        job_description?.trim() || null,
        application_deadline || null,
        required_skills?.trim() || null,
        req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      const [[company]] = await pool.query(
        'SELECT company_id FROM company WHERE company_id=?',
        [req.params.id]
      );

      if (!company) {
        return res.status(404).json({ error: 'Company not found.' });
      }
    }

    res.json({ message: 'Company updated successfully.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


// ==========================================
// DELETE COMPANY
// ==========================================
app.delete('/api/companies/:id', async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM company WHERE company_id=?',
      [req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Company not found.' });
    }

    res.json({ message: 'Company deleted successfully.' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/run-code", async (req, res) => {
  try {
    const { code, language } = req.body;

    const languageId = Number(language);

    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter your code."
      });
    }

    if (code.length > 20000) {
      return res.status(400).json({
        success: false,
        message: "Code must be 20,000 characters or less."
      });
    }

    if (!SUPPORTED_LANGUAGES.has(languageId)) {
      return res.status(400).json({
        success: false,
        message: "Select Java, Python, C, or C++."
      });
    }

    let passed = 0;

    for (const test of CODING_TESTS) {
      const result = await runJudge0(
        code,
        languageId,
        test.input,
        test.expected
      );

      // Judge0 status 3 means Accepted: the output matched.
      // Judge0 status 3 means Accepted.
if (result.status?.id !== 3) {
  return res.json({
    success: false,
    marks: 0,
    passed,
    total: CODING_TESTS.length,
    message: result.status?.description || "The program failed a test case.",
    details: {
      stdout: result.stdout,
      stderr: result.stderr,
      compile_output: result.compile_output,
      status: result.status
    }
  });
}

      passed++;
    }

    return res.json({
      success: true,
      marks: 40,
      passed,
      total: CODING_TESTS.length,
      message: "All test cases passed!"
    });

  } catch (error) {
    console.error("Code evaluation error:", error.message);

    return res.status(502).json({
      success: false,
      message: error.message || "Code evaluation failed."
    });
  }
});
app.listen(PORT,()=>console.log(`Placement portal running at http://localhost:${PORT}`));
