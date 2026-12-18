let students = [];
let companies = [];

let examTime = 45 * 60;
let examTimerInterval = null;
let examStarted = false;
let examSubmitted = false;


const $ = id => document.getElementById(id);

// ===============================
// MCQ QUESTIONS
// ===============================

const mcqQuestions = [
  { q: "Which data structure follows FIFO?", options: ["Stack", "Queue", "Tree", "Graph"], answer: 1 },
  { q: "Which keyword declares a class in Java?", options: ["define", "struct", "class", "object"], answer: 2 },
  { q: "What is the average time complexity of binary search?", options: ["O(n)", "O(log n)", "O(n²)", "O(1)"], answer: 1 },
  { q: "Which technology is used to style web pages?", options: ["HTML", "SQL", "CSS", "C"], answer: 2 },
  { q: "Which SQL command retrieves records?", options: ["GET", "SELECT", "PUSH", "OPEN"], answer: 1 },
  { q: "Which Java collection stores key-value pairs?", options: ["HashMap", "ArrayList", "Stack", "Queue"], answer: 0 },
  { q: "Which protocol is used for secure web browsing?", options: ["FTP", "SMTP", "HTTPS", "Telnet"], answer: 2 },
  { q: "Which loop checks its condition before each iteration?", options: ["while", "do-while body", "switch", "try-catch"], answer: 0 },
  { q: "Which normal form removes partial dependency?", options: ["1NF", "2NF", "3NF", "4NF"], answer: 1 },
  { q: "Which SQL clause filters grouped results?", options: ["WHERE", "ORDER BY", "HAVING", "FROM"], answer: 2 },
  { q: "What is the index of the first element in a Java array?", options: ["-1", "0", "1", "Depends on array size"], answer: 1 },
  { q: "Which Java keyword is used to inherit a class?", options: ["implements", "inherits", "extends", "superclass"], answer: 2 },
  { q: "Which SQL constraint uniquely identifies each row?", options: ["FOREIGN KEY", "PRIMARY KEY", "DEFAULT", "CHECK"], answer: 1 },
  { q: "Which traversal of a binary search tree produces sorted values?", options: ["Preorder", "Postorder", "Inorder", "Level order"], answer: 2 },
  {
    q: "What does a database foreign key do?",
    options: [
      "Encrypts a table",
      "Links related records between tables",
      "Sorts all rows",
      "Automatically removes duplicates"
    ],
    answer: 1
  }
];

// ===============================
// API HELPER
// ===============================

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Server returned an invalid response. Check server.js and the API URL.");
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || "Request failed");
  }

  return data;
}

// ===============================
// NAVIGATION
// ===============================

function nav() {
  document.querySelectorAll(".nav").forEach(button => {
    button.onclick = () => {
      document.querySelectorAll(".nav").forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      document.querySelectorAll(".section").forEach(section => {
        section.classList.remove("active-section");
      });

      const section = $(button.dataset.section);

      if (section) {
        section.classList.add("active-section");
      }

      const title = $("pageTitle");

      if (title) {
        title.textContent =
          button.querySelector("span")?.textContent || "";
      }
    };
  });
}

// ===============================
// LOAD DATABASE RECORDS
// ===============================

async function load() {
  try {
    const [dashboard, studentRows, companyRows] = await Promise.all([
      api("/api/dashboard"),
      api("/api/students"),
      api("/api/companies")
    ]);

    students = studentRows;
    companies = companyRows;

    populateDepartmentFilter();

    if ($("statStudents")) {
      $("statStudents").textContent = dashboard.students ?? 0;
    }

    if ($("statCompanies")) {
      $("statCompanies").textContent = dashboard.companies ?? 0;
    }

    if ($("statOffers")) {
      $("statOffers").textContent = dashboard.offers ?? 0;
    }

    if ($("statAccepted")) {
      $("statAccepted").textContent = dashboard.accepted ?? 0;
    }

    renderStudents();
    renderCompanies();
    fillSelects();
    renderOffers();
    renderPlacementAnalytics();
    renderMCQs();
    renderCodingQuestion();

  } catch (error) {
    console.error("Dashboard loading error:", error);
    show("dashboardResult", "Unable to load data: " + error.message, true);
  }
}

// ===============================
// PLACEMENT ANALYTICS
// ===============================

function renderPlacementAnalytics() {
  const container = $("placementAnalytics");
  if (!container) return;

  const totalStudents = students.length;

  const acceptedStudents = students.filter(
    student => student.application_status === "Accepted"
  );

  const offeredStudents = students.filter(
    student => student.application_status === "Offered"
  );

  const placedCount = acceptedStudents.length;

  const placementPercentage = totalStudents
    ? ((placedCount / totalStudents) * 100).toFixed(1)
    : "0.0";

  const packages = acceptedStudents
    .map(student => Number(student.package_lpa))
    .filter(value => Number.isFinite(value) && value > 0);

  const averagePackage = packages.length
    ? (
        packages.reduce((sum, value) => sum + value, 0) /
        packages.length
      ).toFixed(2)
    : "0.00";

  const highestPackage = packages.length
    ? Math.max(...packages).toFixed(2)
    : "0.00";

  container.innerHTML = `
    <div class="analytics-card">
      <span>Placement Percentage</span>
      <strong>${placementPercentage}%</strong>
      <div class="progress-track">
        <div class="progress-fill" style="width:${placementPercentage}%"></div>
      </div>
      <small>${placedCount} of ${totalStudents} students accepted offers</small>
    </div>

    <div class="analytics-card">
      <span>Average Package</span>
      <strong>₹${averagePackage} LPA</strong>
      <small>Based on accepted offers</small>
    </div>

    <div class="analytics-card">
      <span>Highest Package</span>
      <strong>₹${highestPackage} LPA</strong>
      <small>Among accepted offers</small>
    </div>

    <div class="analytics-card">
      <span>Pending Offers</span>
      <strong>${offeredStudents.length}</strong>
      <small>Waiting for student decisions</small>
    </div>
  `;
}

// ===============================
// STATUS BADGE
// ===============================

function statusBadge(status) {
  const safeStatus = escapeHTML(status || "Unknown");

  const className = [
    "Accepted",
    "Offered",
    "Exam Eligible"
  ].includes(status)
    ? "green"
    : ["Exam Failed", "Rejected"].includes(status)
      ? "red"
      : "";

  return `<span class="badge ${className}">${safeStatus}</span>`;
}

// ===============================
// HTML ESCAPING
// ===============================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
}

// ===============================
// STUDENT SEARCH AND FILTER
// ===============================

function renderStudents() {
  const body = $("studentsBody");
  if (!body) return;

  const searchText = ($("studentSearch")?.value || "")
    .trim()
    .toLowerCase();

  const department = $("departmentFilter")?.value || "";
  const status = $("statusFilter")?.value || "";
  const sortOrder = $("cgpaSort")?.value || "";

  let filteredStudents = students.filter(student => {
    const matchesSearch =
      String(student.name || "").toLowerCase().includes(searchText) ||
      String(student.roll_no || "").toLowerCase().includes(searchText);

    const matchesDepartment =
      !department || student.department === department;

    const matchesStatus =
      !status || student.application_status === status;

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  if (sortOrder === "high") {
    filteredStudents.sort((a, b) => Number(b.cgpa) - Number(a.cgpa));
  } else if (sortOrder === "low") {
    filteredStudents.sort((a, b) => Number(a.cgpa) - Number(b.cgpa));
  }

  body.innerHTML = filteredStudents.length
    ? filteredStudents.map(student => `
        <tr>
          <td><b>${escapeHTML(student.roll_no)}</b></td>
          <td>
            ${escapeHTML(student.name)}<br>
            <small style="color:#8a91a0">
              ${escapeHTML(student.email)}
            </small>
          </td>
          <td>${escapeHTML(student.department)}</td>
          <td>${escapeHTML(student.cgpa)}</td>
          <td>${escapeHTML(student.backlogs)}</td>
          <td>${statusBadge(student.application_status)}</td>
          <td>
            <button type="button"
              onclick="editStudent(${Number(student.student_id)})">
              Edit
            </button>
            <button type="button"
              onclick="deleteStudent(${Number(student.student_id)})">
              Delete
            </button>
          </td>
        </tr>
      `).join("")
    : `
      <tr>
        <td colspan="7"
          style="text-align:center;padding:30px;color:#8a91a0">
          No matching students found.
        </td>
      </tr>
    `;
}
// ===============================
// EDIT STUDENT
// ===============================

function editStudent(id) {
  const student = students.find(
    item => Number(item.student_id) === Number(id)
  );

  if (!student) {
    alert("Student not found.");
    return;
  }

  const modal = document.createElement("div");
  modal.id = "editStudentModal";

  modal.style.cssText = `
    position:fixed;
    inset:0;
    background:rgba(0,0,0,.6);
    display:flex;
    align-items:center;
    justify-content:center;
    z-index:10000;
    padding:20px;
  `;

  modal.innerHTML = `
    <form id="editStudentForm" style="
      background:white;
      color:#222;
      padding:25px;
      border-radius:14px;
      width:100%;
      max-width:460px;
      max-height:90vh;
      overflow:auto;
      display:grid;
      gap:12px;
      box-sizing:border-box;
    ">
      <h2>Edit Student</h2>

      <label>Roll Number
        <input name="roll_no" required
          value="${escapeHTML(student.roll_no)}">
      </label>

      <label>Full Name
        <input name="name" required
          value="${escapeHTML(student.name)}">
      </label>

      <label>Email
        <input name="email" type="email" required
          value="${escapeHTML(student.email)}">
      </label>

      <label>Department
        <select name="department" required>
          ${["CSE", "ECE", "EEE", "IT", "Mechanical", "Civil"]
            .map(dept => `
              <option value="${dept}"
                ${student.department === dept ? "selected" : ""}>
                ${dept}
              </option>
            `).join("")}
        </select>
      </label>

      <label>CGPA
        <input name="cgpa" type="number"
          min="0" max="10" step="0.01" required
          value="${Number(student.cgpa)}">
      </label>

      <label>Backlogs
        <input name="backlogs" type="number"
          min="0" step="1" required
          value="${Number(student.backlogs)}">
      </label>

      <p id="editStudentMessage"></p>

      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button"
          onclick="document.getElementById('editStudentModal').remove()">
          Cancel
        </button>
        <button type="submit" id="updateStudentBtn">
          Update Student
        </button>
      </div>
    </form>
  `;

  document.body.appendChild(modal);

  $("editStudentForm").addEventListener("submit", async event => {
    event.preventDefault();

    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());

    data.cgpa = Number(data.cgpa);
    data.backlogs = Number(data.backlogs);

    const message = $("editStudentMessage");
    const button = $("updateStudentBtn");

    button.disabled = true;
    button.textContent = "Updating...";

    try {
      const result = await api(`/api/students/${id}`, {
        method: "PUT",
        body: JSON.stringify(data)
      });

      message.style.color = "green";
      message.textContent = result.message || "Student updated.";

      await load();
      setTimeout(() => modal.remove(), 700);

    } catch (error) {
      message.style.color = "red";
      message.textContent = error.message;

    } finally {
      button.disabled = false;
      button.textContent = "Update Student";
    }
  });
}


// ===============================
// DELETE STUDENT
// ===============================

async function deleteStudent(id) {
  const student = students.find(
    item => Number(item.student_id) === Number(id)
  );

  if (!student) {
    alert("Student not found.");
    return;
  }

  if (!confirm(`Are you sure you want to delete ${student.name}?`)) {
    return;
  }

  try {
    const result = await api(`/api/students/${id}`, {
      method: "DELETE"
    });

    alert(result.message || "Student deleted successfully.");
    await load();

  } catch (error) {
    alert(error.message);
  }
}

// ===============================
// DEPARTMENT FILTER
// ===============================

function populateDepartmentFilter() {
  const select = $("departmentFilter");
  if (!select) return;

  const previousValue = select.value;

  const departments = [
    ...new Set(
      students
        .map(student => student.department)
        .filter(Boolean)
    )
  ].sort();

  select.innerHTML =
    '<option value="">All Departments</option>' +
    departments.map(department => `
      <option value="${escapeHTML(department)}">
        ${escapeHTML(department)}
      </option>
    `).join("");

  if (departments.includes(previousValue)) {
    select.value = previousValue;
  }
}

// ===============================
// RENDER COMPANIES
// ===============================


function renderCompanies() {
  const grid = $("companyGrid");
  if (!grid) return;

  grid.innerHTML = companies.map(company => {
    const skills = String(company.required_skills || "")
      .split(",")
      .map(skill => skill.trim())
      .filter(Boolean);

    const deadline = company.application_deadline
      ? new Date(
          String(company.application_deadline).slice(0, 10) + "T00:00:00"
        ).toLocaleDateString("en-IN")
      : "Not specified";

    const logo = company.company_logo
      ? `<img
           src="${escapeHTML(company.company_logo)}"
           alt="${escapeHTML(company.company_name)} logo"
           class="company-logo"
           onerror="this.style.display='none'">`
      : `<div class="co-logo">
           ${escapeHTML(
             String(company.company_name || "").slice(0, 2).toUpperCase()
           )}
         </div>`;

    return `
      <div class="company">

        <div class="company-heading">
          ${logo}

          <div>
            <h3>${escapeHTML(company.company_name)}</h3>
            <div class="role">${escapeHTML(company.job_role)}</div>
          </div>
        </div>

        <div class="package">
          ₹${escapeHTML(company.package_lpa)}
          <small>LPA</small>
        </div>

        <div class="criteria">
          <span>CGPA ≥ ${escapeHTML(company.min_cgpa)}</span>
          <span>Backlogs ≤ ${escapeHTML(company.max_backlogs)}</span>
          <span>${escapeHTML(company.job_status)}</span>
        </div>

        <div class="company-description">
          <b>Job Description</b>
          <p>${escapeHTML(
            company.job_description || "No description provided."
          )}</p>
        </div>

        <div class="company-skills">
          <b>Required Skills</b>
          <div class="skill-list">
            ${skills.length
              ? skills.map(skill =>
                  `<span class="skill-tag">${escapeHTML(skill)}</span>`
                ).join("")
              : "<span>No skills specified.</span>"
            }
          </div>
        </div>

        <div class="company-deadline">
  <b>Application Deadline:</b>
  <span>${escapeHTML(deadline)}</span>
</div>

<div class="company-actions" style="display:flex;gap:10px;margin-top:15px">
  <button type="button"
    onclick="editCompany(${Number(company.company_id)})">
    Edit
  </button>

  <button type="button"
    onclick="deleteCompany(${Number(company.company_id)})">
    Delete
  </button>
</div>

</div>
    `;
  }).join("");
}

// ===============================
// POPULATE DROPDOWNS
// ===============================

function fillSelects() {
  const applyStudent = $("applyStudent");
  const applyCompany = $("applyCompany");
  const examStudent = $("examStudent");

  const eligibleStudents = students.filter(student =>
    ["Not Applied", "Exam Failed", "Rejected"].includes(
      student.application_status
    )
  );

  if (applyStudent) {
    applyStudent.innerHTML = eligibleStudents.length
      ? eligibleStudents.map(student => `
          <option value="${student.student_id}">
            ${escapeHTML(student.name)} — ${escapeHTML(student.roll_no)}
          </option>
        `).join("")
      : '<option value="">No eligible students</option>';
  }

  const openCompanies = companies.filter(company =>
    company.job_status === "Open"
  );

  if (applyCompany) {
    applyCompany.innerHTML = openCompanies.length
      ? openCompanies.map(company => `
          <option value="${company.company_id}">
            ${escapeHTML(company.company_name)} —
            ${escapeHTML(company.job_role)}
          </option>
        `).join("")
      : '<option value="">No open companies</option>';
  }

  const examStudents = students.filter(student =>
    student.application_status === "Exam Eligible"
  );

  if (examStudent) {
    examStudent.innerHTML = examStudents.length
      ? examStudents.map(student => `
          <option value="${student.student_id}">
            ${escapeHTML(student.name)} — ${escapeHTML(student.roll_no)}
          </option>
        `).join("")
      : '<option value="">No exam-eligible students</option>';
  }
}

// ===============================
// RENDER JOB OFFERS
// ===============================

function renderOffers() {
  const body = $("offersBody");
  if (!body) return;

  const offers = students.filter(student =>
    ["Offered", "Accepted"].includes(student.application_status)
  );

  body.innerHTML = offers.length
    ? offers.map(student => `
        <tr>
          <td>${escapeHTML(student.name)}</td>
          <td>${escapeHTML(student.company_name || "-")}</td>
          <td>${escapeHTML(student.job_role || "-")}</td>
          <td><b>${escapeHTML(student.exam_score)}%</b></td>
          <td>₹${escapeHTML(student.package_lpa)} LPA</td>
          <td>
            ${
              student.application_status === "Offered"
                ? `
                  <button class="action-btn"
                    onclick="decision(${Number(student.student_id)}, 'accept')">
                    Accept
                  </button>

                  <button class="action-btn reject"
                    onclick="decision(${Number(student.student_id)}, 'reject')">
                    Reject
                  </button>
                `
                : statusBadge("Accepted")
            }
          </td>
        </tr>
      `).join("")
    : `
      <tr>
        <td colspan="6"
          style="text-align:center;color:#8a91a0;padding:35px">
          No offers yet.
        </td>
      </tr>
    `;
}

// ===============================
// APPLY FOR A JOB
// ===============================

async function applyJob() {
  try {
    const studentId = Number($("applyStudent")?.value);
    const companyId = Number($("applyCompany")?.value);

    if (!studentId || !companyId) {
      throw new Error("Select a student and a company.");
    }

    const result = await api("/api/apply", {
      method: "POST",
      body: JSON.stringify({
        student_id: studentId,
        company_id: companyId
      })
    });

    show("applyResult", result.message || "Application submitted.");
    await load();

  } catch (error) {
    show("applyResult", error.message, true);
  }
}

// ===============================
// RENDER MCQ QUESTIONS
// ===============================

function renderMCQs() {
  const container = $("mcqQuestions");
  if (!container) return;

  container.innerHTML = mcqQuestions.map((question, index) => `
    <div class="mcq-question">
      <p>
        <b>Q${index + 1}. ${escapeHTML(question.q)}</b>
        <span style="color:#777">(4 marks)</span>
      </p>

      ${question.options.map((option, optionIndex) => `
        <label>
          <input
            type="radio"
            name="mcq${index}"
            value="${optionIndex}"
          >
          ${escapeHTML(option)}
        </label>
      `).join("")}
    </div>
  `).join("");
}

// ===============================
// CODING QUESTION
// ===============================

function getCodingQuestion(role) {
  const jobRole = String(role || "").toLowerCase();

  if (
    jobRole.includes("frontend") ||
    jobRole.includes("web") ||
    jobRole.includes("ui")
  ) {
    return {
      title: "Email Validation",
      description: "Write a program that checks whether a given email address is valid."
    };
  }

  if (
    jobRole.includes("data") ||
    jobRole.includes("analyst")
  ) {
    return {
      title: "Number Frequency",
      description: "Given an array of integers, find the frequency of each number."
    };
  }

  if (
    jobRole.includes("cloud") ||
    jobRole.includes("devops")
  ) {
    return {
      title: "Merge Intervals",
      description: "Given a list of intervals, merge all overlapping intervals."
    };
  }

  return {
    title: "Second Largest Distinct Number",
    description: "Write a program to find the second-largest distinct number in an array. If it does not exist, print -1."
  };
}


function renderCodingQuestion() {
  const container = $("codingQuestion");
  if (!container) return;

  container.innerHTML = `
    <h3>Find the Second Largest Distinct Number</h3>

    <p>
      Given an array of integers, find the second-largest
      distinct number. Print -1 if it does not exist.
    </p>

    <p><b>Example:</b></p>
    <pre>Input:
5
1 2 3 4 5

Output:
4</pre>

    <label for="codingAnswer">Write your code here</label>

    <textarea
      id="codingAnswer"
      rows="12"
      placeholder="Write your code here..."
      style="width:100%;box-sizing:border-box;padding:12px;font-family:monospace"
    ></textarea>
  `;
}

// ===============================
// EXAM TIMER AND START
// ===============================

function startExam() {
  const studentId = $("examStudent")?.value;

  if (!studentId) {
    alert("Please select an exam-eligible student.");
    return;
  }

  if (examStarted && !examSubmitted) {
    alert("The exam has already started.");
    return;
  }

  examTime = 30 * 60;
  examStarted = true;
  examSubmitted = false;

  $("examInstructions").style.display = "none";
  $("examWorkspace").style.display = "block";
  $("examResult").textContent = "";

  // Reset previous answers
  renderMCQs();
  renderCodingQuestion();

  if ($("codingLanguage")) {
    $("codingLanguage").value = "71";
  }

  if ($("codingTestResults")) {
    $("codingTestResults").innerHTML = "";
  }

  $("examStudent").disabled = true;
  $("submitExamButton").disabled = false;

  updateExamTimer();

  clearInterval(examTimerInterval);

  examTimerInterval = setInterval(() => {
    examTime--;
    updateExamTimer();

    if (examTime <= 0) {
      clearInterval(examTimerInterval);
      submitMCQExam(true);
    }
  }, 1000);
}

function updateExamTimer() {
  const timer = $("examTimer");
  if (!timer) return;

  const minutes = Math.floor(examTime / 60);
  const seconds = examTime % 60;

  timer.textContent =
    String(minutes).padStart(2, "0") + ":" +
    String(seconds).padStart(2, "0");

  const timerCard = timer.closest(".exam-timer-card");

  if (timerCard) {
    timerCard.classList.toggle("timer-warning", examTime <= 300);
  }
}


// ===============================
// ACCEPT OR REJECT OFFER
// ===============================

async function decision(id, decisionType) {
  try {
    const result = await api("/api/accept", {
      method: "POST",
      body: JSON.stringify({
        student_id: id,
        decision: decisionType
      })
    });

    showOfferMessage(result.message || "Offer updated.");
    await load();

  } catch (error) {
    showOfferMessage(error.message, true);
  }
}

function showOfferMessage(message, error = false) {
  const section = $("offers");
  if (!section) return;

  let element = $("offerActionMessage");

  if (!element) {
    element = document.createElement("p");
    element.id = "offerActionMessage";
    section.prepend(element);
  }

  element.style.cssText = `
    padding:12px;
    margin:12px 0;
    border-radius:8px;
    background:${error ? "#fdecec" : "#e8f8ee"};
    color:${error ? "#a11" : "#176534"};
  `;

  element.textContent = message;
}

// ===============================
// ADD COMPANY
// ===============================

async function addCompany() {
  try {
    const companyData = {
      company_name: $("cName").value.trim(),
      job_role: $("cRole").value.trim(),
      package_lpa: Number($("cPackage").value),
      min_cgpa: Number($("cCgpa").value),
      max_backlogs: Number($("cBacklogs").value),
      company_logo: $("cLogo").value.trim(),
      job_description: $("cDescription").value.trim(),
      application_deadline: $("cDeadline").value || null,
      required_skills: $("cSkills").value.trim()
    };

    const isEditing = editingCompanyId !== null;

    const result = await api(
      isEditing
        ? `/api/companies/${editingCompanyId}`
        : "/api/companies",
      {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(companyData)
      }
    );

    show(
      "companyResult",
      result.message || (
        isEditing
          ? "Company updated successfully."
          : "Company added successfully."
      )
    );

    await load();

    editingCompanyId = null;

    setTimeout(() => {
      closeModal("companyModal");

      document.querySelector("#companyModal h2").textContent =
        "Add Company";

      document.querySelector(
        "#companyModal button.primary"
      ).textContent = "Save Company";

      $("companyResult").textContent = "";
      $("companyResult").className = "result";

    }, 700);

  } catch (error) {
    show("companyResult", error.message, true);
  }
}
// ===============================
// EDIT COMPANY
// ===============================

let editingCompanyId = null;
function openAddCompanyModal() {
  editingCompanyId = null;

  $("cName").value = "";
  $("cRole").value = "";
  $("cPackage").value = "";
  $("cCgpa").value = "";
  $("cBacklogs").value = "";
  $("cLogo").value = "";
  $("cDescription").value = "";
  $("cDeadline").value = "";
  $("cSkills").value = "";

  document.querySelector("#companyModal h2").textContent =
    "Add Company";

  document.querySelector(
    "#companyModal button.primary"
  ).textContent = "Save Company";

  show("companyResult", "");
  openModal("companyModal");
}

function editCompany(id) {
  const company = companies.find(
    item => Number(item.company_id) === Number(id)
  );

  if (!company) {
    alert("Company not found.");
    return;
  }

  editingCompanyId = id;

  $("cName").value = company.company_name || "";
  $("cRole").value = company.job_role || "";
  $("cPackage").value = company.package_lpa || "";
  $("cCgpa").value = company.min_cgpa || "";
  $("cBacklogs").value = company.max_backlogs ?? 0;
  $("cLogo").value = company.company_logo || "";
  $("cDescription").value = company.job_description || "";
  $("cDeadline").value =
    company.application_deadline
      ? String(company.application_deadline).slice(0, 10)
      : "";
  $("cSkills").value = company.required_skills || "";

  document.querySelector("#companyModal h2").textContent =
    "Edit Company";

  const saveButton = document.querySelector(
    "#companyModal button.primary"
  );

  saveButton.textContent = "Update Company";
  saveButton.setAttribute("onclick", "addCompany()");

  show("companyResult", "");
  openModal("companyModal");
}


// ===============================
// DELETE COMPANY
// ===============================

async function deleteCompany(id) {
  const company = companies.find(
    item => Number(item.company_id) === Number(id)
  );

  if (!company) {
    alert("Company not found.");
    return;
  }

  if (!confirm(
    `Are you sure you want to delete ${company.company_name}?`
  )) {
    return;
  }

  try {
    const result = await api(`/api/companies/${id}`, {
      method: "DELETE"
    });

    alert(result.message || "Company deleted successfully.");
    await load();

  } catch (error) {
    alert(error.message);
  }
}
// ===============================
// DISPLAY MESSAGES
// ===============================

function show(id, message, error = false) {
  const element = $(id);
  if (!element) return;

  element.textContent = message;
  element.className = "result show" + (error ? " error" : "");
}

// ===============================
// MODAL FUNCTIONS
// ===============================

function openModal(id) {
  const modal = $(id);

  if (modal) {
    modal.classList.add("open");
  }
}

function closeModal(id) {
  const modal = $(id);

  if (modal) {
    modal.classList.remove("open");
  }
}

// ===============================
// ADD STUDENT
// ===============================

function openStudentInfo() {
  const existingModal = $("addStudentModal");

  if (existingModal) {
    existingModal.style.display = "flex";
    return;
  }

  const modal = document.createElement("div");
  modal.id = "addStudentModal";

  modal.style.cssText = `
    position:fixed;
    inset:0;
    background:rgba(0,0,0,.5);
    display:flex;
    align-items:center;
    justify-content:center;
    z-index:9999;
    padding:20px;
    box-sizing:border-box;
  `;

  modal.innerHTML = `
    <form id="addStudentForm" style="
      background:white;
      color:#222;
      padding:28px;
      border-radius:16px;
      width:100%;
      max-width:460px;
      max-height:90vh;
      overflow:auto;
      box-sizing:border-box;
      display:grid;
      gap:12px;
    ">
      <h2 style="margin:0 0 8px">Add New Student</h2>

      <label>Roll Number
        <input name="roll_no" required placeholder="23CSE005"
          style="width:100%;box-sizing:border-box;padding:11px;margin-top:5px">
      </label>

      <label>Full Name
        <input name="name" required placeholder="Student name"
          style="width:100%;box-sizing:border-box;padding:11px;margin-top:5px">
      </label>

      <label>Email
        <input name="email" type="email" required
          placeholder="student@example.com"
          style="width:100%;box-sizing:border-box;padding:11px;margin-top:5px">
      </label>

      <label>Department
        <select name="department" required
          style="width:100%;box-sizing:border-box;padding:11px;margin-top:5px">
          <option value="">Select department</option>
          <option value="CSE">CSE</option>
          <option value="ECE">ECE</option>
          <option value="EEE">EEE</option>
          <option value="IT">IT</option>
          <option value="Mechanical">Mechanical</option>
          <option value="Civil">Civil</option>
        </select>
      </label>

      <label>CGPA (0–10)
        <input name="cgpa" type="number" min="0" max="10"
          step="0.01" required placeholder="8.20"
          style="width:100%;box-sizing:border-box;padding:11px;margin-top:5px">
      </label>

      <label>Number of Backlogs
        <input name="backlogs" type="number" min="0" step="1"
          required value="0"
          style="width:100%;box-sizing:border-box;padding:11px;margin-top:5px">
      </label>

      <p id="addStudentMessage" role="status" style="margin:0"></p>

      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" id="cancelAddStudent"
          style="padding:11px 16px;cursor:pointer">
          Cancel
        </button>

        <button type="submit" id="saveStudentBtn"
          style="padding:11px 16px;background:#6546e8;color:white;
          border:0;border-radius:8px;cursor:pointer">
          Save Student
        </button>
      </div>
    </form>
  `;

  document.body.appendChild(modal);

  const form = $("addStudentForm");
  const message = $("addStudentMessage");
  const saveButton = $("saveStudentBtn");

  $("cancelAddStudent").onclick = () => modal.remove();

  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.remove();
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const data = Object.fromEntries(
      new FormData(form).entries()
    );

    data.cgpa = Number(data.cgpa);
    data.backlogs = Number(data.backlogs);

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";
    message.textContent = "";

    try {
      const result = await api("/api/students", {
        method: "POST",
        body: JSON.stringify(data)
      });

      message.style.color = "green";
      message.textContent =
        result.message || "Student added successfully.";

      await load();

      setTimeout(() => modal.remove(), 700);

    } catch (error) {
      message.style.color = "red";
      message.textContent = error.message;

    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save Student";
    }
  });
}

// ===============================
// INITIALIZE APPLICATION
// ===============================

document.addEventListener("DOMContentLoaded", () => {
  nav();

  renderMCQs();
  renderCodingQuestion();

  const examStudent = $("examStudent");

  if (examStudent) {
    examStudent.addEventListener("change", renderCodingQuestion);
  }

  ["studentSearch", "departmentFilter", "statusFilter", "cgpaSort"]
    .forEach(id => {
      const element = $(id);

      if (element) {
        element.addEventListener("input", renderStudents);
        element.addEventListener("change", renderStudents);
      }
    });

  load();
});

// ===============================
// SUBMIT ONLINE EXAM
// ===============================


async function submitMCQExam(autoSubmit = false) {
  if (examSubmitted) return;

  const studentId = $("examStudent")?.value;
  const resultBox = $("examResult");

  if (!studentId) {
    show("examResult", "Select an eligible student first.", true);
    return;
  }

  if (!autoSubmit && !examStarted) {
    show("examResult", "Please start the exam first.", true);
    return;
  }

  const answers = document.querySelectorAll(
    '#mcqQuestions input[type="radio"]:checked'
  );

  if (!autoSubmit && answers.length !== mcqQuestions.length) {
    show(
      "examResult",
      "Please answer all 15 MCQs before submitting.",
      true
    );
    return;
  }

  let mcqScore = 0;

  mcqQuestions.forEach((question, index) => {
    const selected = document.querySelector(
      `input[name="mcq${index}"]:checked`
    );

    if (selected && Number(selected.value) === question.answer) {
      mcqScore += 4;
    }
  });

  const language = $("codingLanguage")?.value;
  const code = $("codingAnswer")?.value?.trim();

  if (!autoSubmit && !code) {
    show("examResult", "Please enter your coding solution.", true);
    return;
  }

  examSubmitted = true;
  clearInterval(examTimerInterval);

  const submitButton = $("submitExamButton");
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";
  }

  try {
    let codingScore = 0;
    let codingResult = {
      success: false,
      message: "No coding solution submitted."
    };

    // Run code only when a solution is provided
    if (code) {
      if (resultBox) {
        resultBox.textContent = "Checking your coding solution...";
        resultBox.className = "result show";
      }

      codingResult = await api("/api/run-code", {
        method: "POST",
        body: JSON.stringify({
          student_id: Number(studentId),
          language,
          code
        })
      });

      codingScore = codingResult.success ? 40 : 0;
    }

    const totalScore = mcqScore + codingScore;
    const passed = totalScore > 70;

    // Save the exam score in the database
    const savedResult = await api("/api/exam", {
      method: "POST",
      body: JSON.stringify({
        student_id: Number(studentId),
        score: totalScore
      })
    });

    // Display coding test-case results if provided by the server
    displayCodingTestResults(codingResult);

    // Display final marks
    if (resultBox) {
      resultBox.innerHTML = `
        <h3>Exam Result</h3>
        <p>MCQ Marks: <b>${mcqScore}/60</b></p>
        <p>Coding Marks: <b>${codingScore}/40</b></p>
        <p>Total Marks: <b>${totalScore}/100</b></p>
        <h3 style="color:${passed ? "green" : "#dc2626"}">
          ${passed ? "PASS" : "FAIL"}
        </h3>
        <p>
          ${passed
            ? "Congratulations! You qualified for a job offer."
            : "You did not score above 70 marks."}
        </p>
        <p>${escapeHTML(savedResult.message || "")}</p>
      `;

      resultBox.className = "result show";
    }

    await load();

    if ($("examStudent")) {
      $("examStudent").disabled = true;
    }

  } catch (error) {
    console.error("Exam submission error:", error);

    examSubmitted = false;

    show(
      "examResult",
      error.message || "Exam submission failed. Please try again.",
      true
    );

    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "Submit Exam";
    }
  }
}

// ===============================
// DISPLAY CODING TEST RESULTS
// ===============================

function displayCodingTestResults(result) {
  const container = $("codingTestResults");
  if (!container) return;

  const testCases =
    result.testCases ||
    result.test_cases ||
    result.results ||
    result.testResults ||
    [];

  if (!Array.isArray(testCases) || testCases.length === 0) {
    container.textContent =
      result.message || "Coding evaluation completed.";
    return;
  }

  container.innerHTML = `
    <h3>Coding Test Case Results</h3>
    ${testCases.map((test, index) => {
      const passed =
        test.passed === true ||
        test.success === true ||
        test.status === "Passed" ||
        test.status === "Accepted";

      return `
        <div class="test-case-result">
          <b>Test Case ${index + 1}</b>
          <span style="color:${passed ? "green" : "#dc2626"}">
            ${passed ? "Passed" : "Failed"}
          </span>
        </div>
      `;
    }).join("")}
  `;
}
