function extractVisiblePageText() {
  const blockedTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "CANVAS"]);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;

      if (!parent || blockedTags.has(parent.tagName)) {
        return NodeFilter.FILTER_REJECT;
      }

      const text = node.textContent.replace(/\s+/g, " ").trim();
      if (text.length < 3) {
        return NodeFilter.FILTER_REJECT;
      }

      const style = window.getComputedStyle(parent);
      if (style.display === "none" || style.visibility === "hidden") {
        return NodeFilter.FILTER_REJECT;
      }

      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const chunks = [];
  let current = walker.nextNode();

  while (current && chunks.join(" ").length < 30000) {
    chunks.push(current.textContent.replace(/\s+/g, " ").trim());
    current = walker.nextNode();
  }

  return {
    title: document.title,
    url: location.href,
    text: chunks.join("\n"),
  };
}

if (!window.workMatchResumeAnalyzerReady) {
  window.workMatchResumeAnalyzerReady = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "GET_PAGE_TEXT") {
      return false;
    }

    sendResponse(extractVisiblePageText());
    return true;
  });
}
