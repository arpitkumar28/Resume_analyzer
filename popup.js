const resumeText = document.querySelector("#resumeText");
const resumeFile = document.querySelector("#resumeFile");
const fileName = document.querySelector("#fileName");
const saveResume = document.querySelector("#saveResume");
const analyzePage = document.querySelector("#analyzePage");
const statusText = document.querySelector("#statusText");
const scoreValue = document.querySelector("#scoreValue");
const scoreBar = document.querySelector("#scoreBar");
const matchedSkills = document.querySelector("#matchedSkills");
const missingSkills = document.querySelector("#missingSkills");
const insights = document.querySelector("#insights");
const draftSuggestions = document.querySelector("#draftSuggestions");

function setStatus(message, tone = "") {
  statusText.textContent = message;
  statusText.className = `status ${tone}`.trim();
}

function renderChips(container, items, className = "") {
  container.className = "chips";
  container.innerHTML = "";

  if (!items.length) {
    container.classList.add("empty");
    container.textContent = "No items found.";
    return;
  }

  items.forEach((item) => {
    const chip = document.createElement("span");
    chip.className = `chip ${className}`.trim();
    chip.textContent = item;
    container.appendChild(chip);
  });
}

function renderList(items) {
  insights.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    insights.appendChild(li);
  });
}

function renderDraft(lines) {
  draftSuggestions.innerHTML = "";
  lines.forEach((line) => {
    const paragraph = document.createElement("p");
    paragraph.textContent = line;
    draftSuggestions.appendChild(paragraph);
  });
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function readVisiblePageText() {
  const blockedTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "CANVAS"]);

  function isVisible(element) {
    if (!element) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);

    return (
      rect.width > 80 &&
      rect.height > 40 &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      style.opacity !== "0"
    );
  }

  function collectText(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;

        if (!parent || blockedTags.has(parent.tagName) || !isVisible(parent)) {
          return NodeFilter.FILTER_REJECT;
        }

        const text = node.textContent.replace(/\s+/g, " ").trim();
        if (text.length < 3) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const chunks = [];
    let totalLength = 0;
    let current = walker.nextNode();

    while (current && totalLength < 40000) {
      const text = current.textContent.replace(/\s+/g, " ").trim();
      chunks.push(text);
      totalLength += text.length + 1;
      current = walker.nextNode();
    }

    return chunks.join("\n").trim();
  }

  function scoreCandidate(element, index) {
    const rect = element.getBoundingClientRect();
    const text = collectText(element);
    const style = window.getComputedStyle(element);
    const zIndex = Number.parseInt(style.zIndex, 10) || 0;
    const containsJobWords = /about|internship|job description|role|requirements|skills|responsibilit/i.test(text);
    const inViewport =
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth;

    if (!inViewport || text.length < 180) {
      return null;
    }

    let score = Math.min(text.length, 12000);
    score += containsJobWords ? 5000 : 0;
    score += zIndex > 0 ? Math.min(zIndex, 1000) : 0;
    score += rect.width > window.innerWidth * 0.4 ? 900 : 0;
    score += rect.height > window.innerHeight * 0.35 ? 900 : 0;
    score -= index;

    return { element, score, text };
  }

  const selectedText = window.getSelection().toString().replace(/\s+/g, " ").trim();

  if (selectedText.length > 120) {
    return {
      title: "Selected text",
      url: location.href,
      source: "selected text",
      text: selectedText,
    };
  }

  const focusedSelectors = [
    "[role='dialog']",
    "[aria-modal='true']",
    "dialog",
    ".modal",
    ".popup",
    ".overlay",
    ".internship_details",
    ".internship_meta",
    ".job-detail",
    ".job-details",
    ".job-description",
    ".description",
    "article",
    "main",
  ];
  const focusedCandidates = focusedSelectors
    .flatMap((selector) => [...document.querySelectorAll(selector)])
    .filter(isVisible)
    .map(scoreCandidate)
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  if (focusedCandidates.length) {
    const best = focusedCandidates[0];

    return {
      title: document.title,
      url: location.href,
      source: "focused job panel",
      text: best.text,
    };
  }

  const visibleElements = [...document.body.querySelectorAll("section, article, main, div")]
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      return isVisible(element) && rect.height > 180 && rect.width > 260;
    })
    .map(scoreCandidate)
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

  if (visibleElements.length) {
    return {
      title: document.title,
      url: location.href,
      source: "largest visible section",
      text: visibleElements[0].text,
    };
  }

  const text = collectText(document.body);
  const mainText = document.body?.innerText?.replace(/\s+/g, " ").trim() || "";

  return {
    title: document.title,
    url: location.href,
    source: "whole page",
    text: text.length > mainText.length ? text : mainText,
  };
}

async function extractCurrentPage(tabId) {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func: readVisiblePageText,
  });

  return result?.result;
}

function cleanImportedText(text) {
  return text.replace(/\r/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

function decodePdfString(value) {
  return value
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\[0-7]{1,3}/g, " ");
}

function extractPdfText(buffer) {
  const bytes = new Uint8Array(buffer);
  const raw = new TextDecoder("latin1").decode(bytes);
  const chunks = [];
  const literalPattern = /\((?:\\.|[^\\)]){2,}\)\s*(?:Tj|'|"|TJ)/g;
  const fallbackPattern = /\((?:\\.|[^\\)]){3,}\)/g;
  const matches = raw.match(literalPattern) || raw.match(fallbackPattern) || [];

  matches.forEach((match) => {
    const start = match.indexOf("(");
    const end = match.lastIndexOf(")");
    if (start === -1 || end === -1 || end <= start) {
      return;
    }

    const text = decodePdfString(match.slice(start + 1, end));
    if (/[a-zA-Z]{2,}/.test(text)) {
      chunks.push(text);
    }
  });

  return cleanImportedText(chunks.join(" "));
}

async function importResumeFile(file) {
  fileName.textContent = file.name;

  if (file.type.startsWith("image/")) {
    await chrome.storage.local.set({ resumeFileName: file.name });
    setStatus("Image selected. This local version cannot read image text yet, so paste the resume text below for accurate analysis.", "warn");
    return;
  }

  if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
    const text = cleanImportedText(await file.text());
    resumeText.value = text;
    await chrome.storage.local.set({ resumeText: text, resumeFileName: file.name });
    setStatus("Text resume imported and saved.", "good");
    return;
  }

  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    const text = extractPdfText(await file.arrayBuffer());

    if (text.length < 120) {
      setStatus("PDF uploaded, but I could not read enough text from it. If it is scanned, paste the resume text below.", "warn");
      return;
    }

    resumeText.value = text;
    await chrome.storage.local.set({ resumeText: text, resumeFileName: file.name });
    setStatus("PDF resume imported and saved.", "good");
    return;
  }

  setStatus("Please upload a PDF, image, or plain text resume.", "warn");
}

function updateResults(result, page) {
  scoreValue.textContent = result.score;
  scoreBar.style.width = `${result.score}%`;
  renderChips(matchedSkills, result.matched.slice(0, 12));
  renderChips(missingSkills, result.missing.slice(0, 12), "missing");
  renderList(window.ResumeAnalyzer.buildFeedback(result));
  renderDraft(window.ResumeAnalyzer.buildDraft(result));
  setStatus(`Analyzed ${page.source || "current page"}: ${page.title || "current page"}`, "good");
}

chrome.storage.local.get(["resumeText", "resumeFileName"], (data) => {
  resumeText.value = data.resumeText || "";
  fileName.textContent = data.resumeFileName || "No file selected";
});

resumeFile.addEventListener("change", async () => {
  const [file] = resumeFile.files;

  if (!file) {
    return;
  }

  try {
    setStatus("Reading your resume file...");
    await importResumeFile(file);
  } catch (error) {
    setStatus("I could not read this file. Try a text-based PDF, TXT file, or paste the resume text.", "warn");
  }
});

saveResume.addEventListener("click", async () => {
  const resume = resumeText.value.trim();

  if (!resume) {
    setStatus("Upload or paste your resume before saving.", "warn");
    return;
  }

  await chrome.storage.local.set({ resumeText: resume });
  setStatus("Resume saved in this browser.", "good");
});

analyzePage.addEventListener("click", async () => {
  const resume = resumeText.value.trim();

  if (!resume) {
    setStatus("Upload or paste your resume first.", "warn");
    return;
  }

  try {
    await chrome.storage.local.set({ resumeText: resume });
    setStatus("Reading the current job page...");
    const tab = await getActiveTab();

    if (!tab?.id) {
      setStatus("Open a normal website or job page before analyzing.", "warn");
      return;
    }

    const page = await extractCurrentPage(tab.id);

    if (!page?.text || page.text.length < 80) {
      setStatus("I could not read enough visible text from this page.", "warn");
      return;
    }

    const result = window.ResumeAnalyzer.analyze(resume, page.text);
    updateResults(result, page);
  } catch (error) {
    setStatus("Chrome blocked this page. Try a public job page, LinkedIn job page, or company career page.", "warn");
  }
});
