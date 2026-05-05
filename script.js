const resumeText = document.querySelector("#resumeText");
const jobText = document.querySelector("#jobText");
const form = document.querySelector("#analyzerForm");
const scoreValue = document.querySelector("#scoreValue");
const scoreBar = document.querySelector("#scoreBar");
const matchedSkills = document.querySelector("#matchedSkills");
const missingSkills = document.querySelector("#missingSkills");
const insights = document.querySelector("#insights");
const draftSuggestions = document.querySelector("#draftSuggestions");
const loadExample = document.querySelector("#loadExample");
const clearAll = document.querySelector("#clearAll");

function renderChips(container, items, className = "") {
  container.className = "chips";
  container.innerHTML = "";

  if (!items.length) {
    container.classList.add("empty");
    container.textContent = "No items found yet.";
    return;
  }

  items.forEach((item) => {
    const chip = document.createElement("span");
    chip.className = `chip ${className}`.trim();
    chip.textContent = item;
    container.appendChild(chip);
  });
}

function renderInsights(items) {
  insights.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    insights.appendChild(li);
  });
}

function updateResults(result) {
  scoreValue.textContent = result.score;
  scoreBar.style.width = `${result.score}%`;
  renderChips(matchedSkills, result.matched.slice(0, 18));
  renderChips(missingSkills, result.missing, "missing");

  renderInsights(window.ResumeAnalyzer.buildFeedback(result));

  const draftLines = window.ResumeAnalyzer.buildDraft(result);
  draftSuggestions.className = "draft";
  draftSuggestions.innerHTML = draftLines.map((line) => `<p>${line}</p>`).join("");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const resume = resumeText.value.trim();
  const job = jobText.value.trim();

  if (!resume || !job) {
    renderInsights(["Paste both your resume and the work or job description before analyzing."]);
    return;
  }

  updateResults(window.ResumeAnalyzer.analyze(resume, job));
});

loadExample.addEventListener("click", () => {
  resumeText.value = `Frontend Developer
Skills: HTML, CSS, JavaScript, React, Git, REST API
Projects: Built a resume builder with React and improved form completion by 25%.
Experience: Created responsive dashboards, fixed UI bugs, and worked with designers.`;

  jobText.value = `We are hiring a React frontend developer with JavaScript, TypeScript, REST API, testing, Git, UI UX understanding, problem solving, and experience building responsive web applications.`;

  updateResults(window.ResumeAnalyzer.analyze(resumeText.value, jobText.value));
});

clearAll.addEventListener("click", () => {
  resumeText.value = "";
  jobText.value = "";
  scoreValue.textContent = "0";
  scoreBar.style.width = "0%";
  matchedSkills.className = "chips empty";
  matchedSkills.textContent = "Run an analysis to see matches.";
  missingSkills.className = "chips empty";
  missingSkills.textContent = "Missing role keywords will appear here.";
  renderInsights(["Add your resume and a job description to get targeted feedback."]);
  draftSuggestions.className = "draft";
  draftSuggestions.textContent = "Your suggested resume edits will appear after analysis.";
});
