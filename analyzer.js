(function () {
  const stopWords = new Set([
    "about",
    "after",
    "also",
    "and",
    "are",
    "based",
    "been",
    "but",
    "can",
    "for",
    "from",
    "has",
    "have",
    "into",
    "job",
    "more",
    "must",
    "our",
    "role",
    "that",
    "the",
    "their",
    "this",
    "to",
    "using",
    "with",
    "will",
    "work",
    "you",
    "your",
  ]);

  const skillTerms = [
    "javascript",
    "typescript",
    "react",
    "node",
    "express",
    "python",
    "django",
    "flask",
    "java",
    "spring",
    "sql",
    "mysql",
    "postgresql",
    "mongodb",
    "aws",
    "azure",
    "docker",
    "kubernetes",
    "git",
    "html",
    "css",
    "tailwind",
    "api",
    "rest",
    "graphql",
    "machine learning",
    "data analysis",
    "excel",
    "power bi",
    "tableau",
    "communication",
    "leadership",
    "problem solving",
    "project management",
    "testing",
    "automation",
    "agile",
    "scrum",
    "figma",
    "ui",
    "ux",
  ];

  function normalize(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9+#.\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractImportantTerms(text) {
    const normalized = normalize(text);
    const words = normalized.split(" ").filter((word) => {
      return word.length > 2 && !stopWords.has(word) && !/^\d+$/.test(word);
    });

    const frequency = new Map();
    words.forEach((word) => frequency.set(word, (frequency.get(word) || 0) + 1));

    const discoveredSkills = skillTerms.filter((term) => normalized.includes(term));
    const frequentWords = [...frequency.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 28)
      .map(([word]) => word);

    return [...new Set([...discoveredSkills, ...frequentWords])].slice(0, 36);
  }

  function countSections(text) {
    const normalized = normalize(text);
    const sections = [
      "experience",
      "projects",
      "skills",
      "education",
      "certifications",
      "summary",
      "achievements",
    ];

    return sections.filter((section) => normalized.includes(section));
  }

  function hasNumbers(text) {
    return /\b\d+[%+]?\b/.test(text);
  }

  function analyze(resume, job) {
    const resumeNormalized = normalize(resume);
    const jobTerms = extractImportantTerms(job);
    const matched = jobTerms.filter((term) => resumeNormalized.includes(term));
    const missing = jobTerms.filter((term) => !resumeNormalized.includes(term)).slice(0, 16);
    const resumeSections = countSections(resume);
    const quantified = hasNumbers(resume);
    const lengthScore = Math.min(20, Math.round(resume.split(/\s+/).filter(Boolean).length / 18));
    const keywordScore = jobTerms.length ? Math.round((matched.length / jobTerms.length) * 55) : 0;
    const sectionScore = Math.min(15, resumeSections.length * 3);
    const proofScore = quantified ? 10 : 0;
    const score = Math.min(100, keywordScore + sectionScore + proofScore + lengthScore);

    return {
      matched,
      missing,
      score,
      resumeSections,
      quantified,
      jobTerms,
    };
  }

  function buildFeedback(result) {
    const feedback = [];

    if (result.score >= 75) {
      feedback.push("Your resume is strongly aligned with this work. Focus on polishing the top achievements and keeping wording close to the role.");
    } else if (result.score >= 50) {
      feedback.push("Your resume has a useful base, but it needs sharper role-specific language before applying.");
    } else {
      feedback.push("Your resume is not yet targeted enough for this role. Add relevant skills, projects, and measurable results from the job description.");
    }

    if (!result.quantified) {
      feedback.push("Add numbers where possible, such as project size, accuracy, revenue, time saved, users supported, or percentage improvement.");
    }

    if (!result.resumeSections.includes("projects") && !result.resumeSections.includes("experience")) {
      feedback.push("Include a clear Projects or Experience section so the employer can see proof of your ability.");
    }

    if (result.missing.length) {
      feedback.push(`Consider adding honest evidence for these important terms: ${result.missing.slice(0, 6).join(", ")}.`);
    }

    return feedback;
  }

  function buildDraft(result) {
    const matched = result.matched.slice(0, 5).join(", ") || "relevant tools and responsibilities";
    const missing = result.missing.slice(0, 8).join(", ") || "the role's strongest keywords";

    return [
      `Profile line: Resume tailored for this role with practical experience in ${matched}.`,
      `Skills line: Add only the skills you can discuss confidently, especially ${missing}.`,
      "Achievement line: Rewrite one bullet as: Built or improved [project/process] using [skill] and achieved [measurable result].",
    ];
  }

  window.ResumeAnalyzer = {
    analyze,
    buildDraft,
    buildFeedback,
  };
})();
