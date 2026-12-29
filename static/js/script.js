
/*
==========================================
TRACEBUG — FRONTEND CONTROLLER
Version 1.0.0
Developed by Ritaja
==========================================
*/

"use strict";

const $ = id => document.getElementById(id);

const STORAGE_KEY = "tracebug_history_v1";
const MAX_HISTORY = 20;

let currentAnalysis = null;
let currentSource = "";
let currentFilename = "";
let activeController = null;
let loadingTimer = null;
let toastTimer = null;

const severities = [
    "critical",
    "high",
    "medium",
    "low"
];

const extensions = {
    py: "Python",
    js: "JavaScript",
    ts: "TypeScript",
    java: "Java",
    c: "C",
    cpp: "C++",
    hpp: "C++",
    cs: "C#",
    go: "Go",
    rs: "Rust",
    php: "PHP",
    rb: "Ruby",
    html: "HTML",
    css: "CSS",
    sql: "SQL",
    kt: "Kotlin",
    swift: "Swift"
};

const languageExtensions = {
    Auto: "txt",
    Python: "py",
    JavaScript: "js",
    TypeScript: "ts",
    Java: "java",
    C: "c",
    "C++": "cpp",
    "C#": "cs",
    Go: "go",
    Rust: "rs",
    PHP: "php",
    Ruby: "rb",
    HTML: "html",
    CSS: "css",
    SQL: "sql",
    Kotlin: "kt",
    Swift: "swift",
    Other: "txt"
};

const examples = {

    Python: `def calculate_average(numbers):
    total = sum(numbers)
    return total / len(numbers)

scores = []

print(calculate_average(scores))`,

    JavaScript: `function getUsername(user) {
    return user.profile.name;
}

const user = {};

console.log(getUsername(user));`,

    TypeScript: `function calculateTotal(prices: number[]): number {
    let total = 0;

    for (let i = 0; i <= prices.length; i++) {
        total += prices[i];
    }

    return total;
}

console.log(calculateTotal([10, 20, 30]));`,

    Java: `public class Main {
    public static void main(String[] args) {
        int[] numbers = {10, 20, 30};

        for (int i = 0; i <= numbers.length; i++) {
            System.out.println(numbers[i]);
        }
    }
}`,

    C: `#include <stdio.h>

int main() {
    int numbers[3] = {10, 20, 30};

    for (int i = 0; i <= 3; i++) {
        printf("%d\\n", numbers[i]);
    }

    return 0;
}`,

    "C++": `#include <iostream>
using namespace std;

int main() {
    int numbers[3] = {1, 2, 3};

    for (int i = 0; i <= 3; i++) {
        cout << numbers[i] << endl;
    }

    return 0;
}`

};


/* ==========================================
   SAFE DOM UTILITIES
========================================== */

function createElement(tag, className, text) {

    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = String(text);
    }

    return element;

}

function showToast(message) {

    const toast = $("toast");

    clearTimeout(toastTimer);

    toast.textContent = message;
    toast.classList.add("visible");

    toastTimer = setTimeout(() => {

        toast.classList.remove("visible");

    }, 3500);

}

function showError(message) {

    $("analysis-error").textContent = message;
    $("analysis-error").hidden = false;

}

function hideError() {

    $("analysis-error").hidden = true;
    $("analysis-error").textContent = "";

}


/* ==========================================
   NAVIGATION
========================================== */

function closeSidebar() {

    $("sidebar").classList.remove("open");
    $("mobile-overlay").hidden = true;

    $("menu-button").setAttribute(
        "aria-expanded",
        "false"
    );

}

function toggleSidebar() {

    const opened =
        $("sidebar").classList.toggle("open");

    $("mobile-overlay").hidden = !opened;

    $("menu-button").setAttribute(
        "aria-expanded",
        String(opened)
    );

}

function switchView(view) {

    const titles = {
        workspace: "Debugging Studio",
        history: "Analysis History",
        guide: "User Guide"
    };

    if (!Object.hasOwn(titles, view)) {
        return;
    }

    document.querySelectorAll(".view").forEach(section => {

        section.hidden =
            section.id !== `${view}-view`;

    });

    document.querySelectorAll(".nav-item").forEach(button => {

        const active = button.dataset.view === view;

        button.classList.toggle("active", active);

        if (active) {

            button.setAttribute(
                "aria-current",
                "page"
            );

        } else {

            button.removeAttribute("aria-current");

        }

    });

    $("current-view").textContent = titles[view];

    if (view === "history") {
        renderHistory();
    }

    closeSidebar();

    window.scrollTo({
        top: 0,
        behavior: "auto"
    });

}


/* ==========================================
   SOURCE CODE EDITOR
========================================== */

function updateEditor() {

    const code = $("source-code").value;

    const lines = code.split("\n").length;

    $("line-numbers").textContent = Array.from(
        { length: lines },
        (_, index) => index + 1
    ).join("\n");

    $("line-count").textContent =
        `${lines} ${lines === 1 ? "line" : "lines"}`;

    $("character-count").textContent =
        `${code.length.toLocaleString()} / 30000`;

    syncEditorScroll();

}

function syncEditorScroll() {

    $("line-numbers").scrollTop =
        $("source-code").scrollTop;

}

function handleEditorKeys(event) {

    if (event.key !== "Tab" || event.shiftKey) {
        return;
    }

    const editor = $("source-code");

    const start = editor.selectionStart;
    const end = editor.selectionEnd;

    if (
        editor.value.length - (end - start) + 4
        > editor.maxLength
    ) {
        return;
    }

    event.preventDefault();

    editor.setRangeText(
        "    ",
        start,
        end,
        "end"
    );

    updateEditor();

}

function updateFilename() {

    const extension =
        languageExtensions[$("language").value]
        || "txt";

    $("filename").textContent =
        `untitled.${extension}`;

}

function loadExample() {

    if (
        $("source-code").value.trim() &&
        !window.confirm("Replace the current source code?")
    ) {
        return;
    }

    let language = $("language").value;

    if (!Object.hasOwn(examples, language)) {
        language = "Python";
    }

    $("language").value = language;

    $("source-code").value = examples[language];

    $("error-input").value = "";
    $("context").value = "";

    updateFilename();
    updateEditor();

    showToast("Example code loaded.");

}

async function uploadFile(event) {

    const file = event.target.files[0];

    if (!file) {
        return;
    }

    try {

        if (file.size > 120000) {

            showToast("File exceeds the size limit.");

            return;

        }

        const content = await file.text();

        if (content.includes("\u0000")) {

            showToast("Please upload a text source file.");

            return;

        }

        if (content.length > 30000) {

            showToast("Code exceeds 30,000 characters.");

            return;

        }

        if (
            $("source-code").value.trim() &&
            !window.confirm("Replace the current source code?")
        ) {
            return;
        }

        $("source-code").value = content;

        $("filename").textContent = file.name;

        const extension =
            file.name.split(".").pop().toLowerCase();

        $("language").value =
            extensions[extension] || "Auto";

        updateEditor();

        showToast(`Loaded ${file.name}`);

    } catch {

        showToast("Unable to read the selected file.");

    } finally {

        event.target.value = "";

    }

}

function clearCode() {

    if (
        $("source-code").value.trim() &&
        !window.confirm("Clear the current source code?")
    ) {
        return;
    }

    $("source-code").value = "";

    updateEditor();

    showToast("Editor cleared.");

}


/* ==========================================
   BACKEND HEALTH
========================================== */

async function checkHealth() {

    try {

        const response = await fetch("/api/health", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Health check failed");
        }

        const data = await response.json();

        $("status-dot").classList.remove("offline");
        $("status-dot").classList.add("online");

        $("ai-status").textContent = data.ai_configured
            ? "AI key configured"
            : "Server online · Key missing";

    } catch {

        $("status-dot").classList.remove("online");
        $("status-dot").classList.add("offline");

        $("ai-status").textContent =
            "Server unavailable";

    }

}


/* ==========================================
   LOADING STATES
========================================== */

function setLoading(loading) {

    clearInterval(loadingTimer);

    $("analyze-button").disabled = loading;

    $("analyze-label").textContent = loading
        ? "Analyzing..."
        : "Analyze source code";

    $("loading-state").hidden = !loading;

    if (loading) {

        $("results-empty").hidden = true;
        $("results-content").hidden = true;

        $("analysis-status").textContent =
            "SCANNING";

        $("quality-score").textContent = "—";
        $("issue-count").textContent = "—";
        $("fix-count").textContent = "—";

        const messages = [

            "Submitting source code for analysis.",

            "Waiting for AI diagnostics.",

            "Processing the diagnostic request.",

            "Complex analyses may take longer."

        ];

        let index = 0;

        $("loading-message").textContent =
            messages[index];

        loadingTimer = setInterval(() => {

            index = (index + 1) % messages.length;

            $("loading-message").textContent =
                messages[index];

        }, 2500);

    }

}

function cancelAnalysis() {

    if (!activeController) {
        return;
    }

    const controller = activeController;

    activeController = null;

    controller.abort();

    setLoading(false);

    $("results-empty").hidden = false;

    $("analysis-status").textContent =
        "CANCELLED";

    showToast(
        "Stopped waiting for analysis. Server processing may continue."
    );

}


/* ==========================================
   LIVE AI ANALYSIS
========================================== */

async function handleAnalysis(event) {

    event.preventDefault();

    if (activeController) {
        return;
    }

    hideError();

    const code = $("source-code").value;

    if (!code.trim()) {

        showError("Please enter your source code.");

        return;

    }

    if (code.length > 30000) {

        showError("Source code exceeds 30,000 characters.");

        return;

    }

    const focus = Array.from(

        document.querySelectorAll(
            'input[name="focus"]:checked'
        ),

        input => input.value

    );

    if (!focus.length) {

        showError("Select at least one analysis focus.");

        return;

    }

    const payload = {

        code: code,

        language: $("language").value,

        error: $("error-input").value,

        context: $("context").value,

        depth: $("analysis-depth").value,

        focus: focus

    };

    const submittedFilename =
        $("filename").textContent;

    const controller = new AbortController();

    activeController = controller;

    currentAnalysis = null;
    currentSource = "";
    currentFilename = "";

    setLoading(true);

    const timeout = setTimeout(() => {

        controller.abort();

    }, 120000);

    try {

        const response = await fetch("/api/analyze", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(payload),

            signal: controller.signal

        });

        let result;

        try {

            result = await response.json();

        } catch {

            throw new Error(
                `Server returned an invalid response (${response.status}).`
            );

        }

        if (!response.ok || !result.success) {

            throw new Error(
                result.error || "Analysis failed."
            );

        }

        if (
            !result.data ||
            !Array.isArray(result.data.issues)
        ) {

            throw new Error(
                "The diagnostic report is incomplete."
            );

        }

        if (activeController !== controller) {
            return;
        }

        currentAnalysis = result.data;

        currentSource = code;

        currentFilename = submittedFilename;

        renderResults(currentAnalysis);

        showToast("AI analysis completed.");

    } catch (error) {

        if (activeController !== controller) {
            return;
        }

        $("results-empty").hidden = false;

        $("results-content").hidden = true;

        $("analysis-status").textContent = "FAILED";

        if (error.name === "AbortError") {

            showError(
                "Analysis timed out. Try a smaller code snippet."
            );

        } else {

            showError(
                error.message || "Unable to complete analysis."
            );

        }

    } finally {

        clearTimeout(timeout);

        if (activeController === controller) {

            activeController = null;

            setLoading(false);

        }

    }

}


/* ==========================================
   DIAGNOSTIC RESULTS
========================================== */

function renderResults(data) {

    $("results-empty").hidden = true;

    $("loading-state").hidden = true;

    $("results-content").hidden = false;

    $("analysis-status").textContent =
        "COMPLETE";

    $("quality-score").textContent =
        data.quality_score ?? "—";

    $("issue-count").textContent =
        data.issue_count ?? data.issues.length;

    $("fix-count").textContent =
        data.fix_count ?? 0;

    $("analysis-summary").textContent =
        data.summary || "No summary available.";

    $("detected-language").textContent =
        data.language || "Unknown";

    for (const severity of severities) {

        $(`${severity}-count`).textContent =
            data.severity_counts?.[severity] ?? 0;

    }

    $("time-complexity").textContent =
        data.complexity?.time || "Unknown";

    $("space-complexity").textContent =
        data.complexity?.space || "Unknown";

    $("complexity-explanation").textContent =
        data.complexity?.explanation || "";

    $("severity-filter").value = "all";

    renderIssues();

    renderRecommendations(data.recommendations);

    highlightCode(
        $("corrected-code"),
        data.corrected_code ||
        "No complete correction was generated."
    );

    const hasCorrection =
        Boolean(data.corrected_code?.trim());

    $("copy-fixed").disabled = !hasCorrection;

    $("download-fixed").disabled = !hasCorrection;

    $("compare-code").disabled = !hasCorrection;

}

function renderIssues() {

    const container = $("issues-list");

    container.replaceChildren();

    if (!currentAnalysis) {
        return;
    }

    const filter = $("severity-filter").value;

    const issues = currentAnalysis.issues.filter(issue => {

        return filter === "all" ||
            issue.severity === filter;

    });

    if (!issues.length) {

        container.appendChild(

            createElement(

                "p",

                "no-issues",

                filter === "all"
                    ? "No issues identified by the AI. This does not guarantee error-free code."
                    : "No issues match this severity."

            )

        );

        return;

    }

    for (const issue of issues) {

        const severity = severities.includes(
            issue.severity
        )
            ? issue.severity
            : "medium";

        const card = createElement(
            "article",
            `issue-card ${severity}`
        );

        const meta = createElement(
            "div",
            "issue-meta"
        );

        const label = createElement(
            "span",
            `severity-label ${severity}`,
            severity.toUpperCase()
        );

        meta.appendChild(label);

        meta.appendChild(

            createElement(
                "span",
                "issue-category",
                issue.category || "General"
            )

        );

        if (issue.line) {

            const lineButton = createElement(
                "button",
                "line-link",
                `Line ${issue.line}`
            );

            lineButton.type = "button";

            lineButton.addEventListener(
                "click",
                () => jumpToLine(issue.line)
            );

            meta.appendChild(lineButton);

        }

        card.appendChild(meta);

        card.appendChild(

            createElement(
                "h4",
                "",
                issue.title
            )

        );

        card.appendChild(

            createElement(
                "p",
                "issue-description",
                issue.description
            )

        );

        if (issue.suggestion) {

            const suggestion = createElement(
                "div",
                "issue-suggestion"
            );

            suggestion.appendChild(

                createElement(
                    "strong",
                    "",
                    "Suggested fix"
                )

            );

            suggestion.appendChild(

                createElement(
                    "p",
                    "",
                    issue.suggestion
                )

            );

            card.appendChild(suggestion);

        }

        container.appendChild(card);

    }

}

function jumpToLine(lineNumber) {

    const editor = $("source-code");

    if (editor.value !== currentSource) {

        showToast(
            "The editor has changed since this analysis."
        );

        return;

    }

    const lines = editor.value.split("\n");

    if (lineNumber < 1 || lineNumber > lines.length) {
        return;
    }

    let start = 0;

    for (let index = 0; index < lineNumber - 1; index++) {

        start += lines[index].length + 1;

    }

    const end = start + lines[lineNumber - 1].length;

    editor.focus();

    editor.setSelectionRange(start, end);

    editor.scrollTop =
        Math.max(0, (lineNumber - 3) * 22);

    syncEditorScroll();

    editor.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

}

function renderRecommendations(recommendations) {

    const container = $("recommendations-list");

    container.replaceChildren();

    if (
        !Array.isArray(recommendations) ||
        !recommendations.length
    ) {

        container.appendChild(

            createElement(
                "li",
                "",
                "No additional recommendations."
            )

        );

        return;

    }

    for (const recommendation of recommendations) {

        container.appendChild(

            createElement(
                "li",
                "",
                recommendation
            )

        );

    }

}


/* ==========================================
   LIGHTWEIGHT SYNTAX HIGHLIGHTING
========================================== */

function highlightCode(container, code) {

    container.replaceChildren();

    const pattern =
        /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:def|class|return|if|else|elif|for|while|import|from|try|except|finally|raise|function|const|let|var|public|private|static|void|int|float|double|new|throw|catch|async|await|using|namespace|include|struct|fn|func|package|break|continue|true|false|True|False|None|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g;

    let previousIndex = 0;

    for (const match of code.matchAll(pattern)) {

        const token = match[0];

        const index = match.index;

        container.appendChild(

            document.createTextNode(
                code.slice(previousIndex, index)
            )

        );

        let className = "syntax-keyword";

        if (
            token.startsWith("//") ||
            token.startsWith("#") ||
            token.startsWith("/*")
        ) {

            className = "syntax-comment";

        } else if (

            token.startsWith('"') ||
            token.startsWith("'") ||
            token.startsWith("`")

        ) {

            className = "syntax-string";

        } else if (/^\d/.test(token)) {

            className = "syntax-number";

        }

        container.appendChild(

            createElement(
                "span",
                className,
                token
            )

        );

        previousIndex = index + token.length;

    }

    container.appendChild(

        document.createTextNode(
            code.slice(previousIndex)
        )

    );

}


/* ==========================================
   CLIPBOARD AND DOWNLOADS
========================================== */

async function copyText(text) {

    try {

        await navigator.clipboard.writeText(text);

        showToast("Copied to clipboard.");

    } catch {

        showToast(
            "Clipboard unavailable. Select and copy the code manually."
        );

    }

}

function downloadFile(content, filename, mimeType) {

    const blob = new Blob(
        [content],
        { type: mimeType }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);

}

function copyCorrectedCode() {

    if (!currentAnalysis?.corrected_code) {
        return;
    }

    copyText(currentAnalysis.corrected_code);

}

function downloadCorrectedCode() {

    if (!currentAnalysis?.corrected_code) {
        return;
    }

    const extension =
        languageExtensions[currentAnalysis.language]
        || "txt";

    downloadFile(

        currentAnalysis.corrected_code,

        `tracebug-corrected.${extension}`,

        "text/plain;charset=utf-8"

    );

    showToast("Code download requested.");

}


/* ==========================================
   CODE COMPARISON
========================================== */

function compareCode() {

    if (!currentAnalysis?.corrected_code) {
        return;
    }

    highlightCode(
        $("original-comparison"),
        currentSource
    );

    highlightCode(
        $("fixed-comparison"),
        currentAnalysis.corrected_code
    );

    $("comparison-dialog").showModal();

}


/* ==========================================
   LOCAL ANALYSIS HISTORY
========================================== */

function getHistory() {

    try {

        const raw = localStorage.getItem(STORAGE_KEY);

        const data = JSON.parse(raw || "[]");

        if (!Array.isArray(data)) {
            return [];
        }

        return data.filter(item =>

            item &&
            typeof item.id === "string" &&
            typeof item.source === "string" &&
            item.analysis &&
            Array.isArray(item.analysis.issues)

        );

    } catch {

        return [];

    }

}

function writeHistory(history) {

    try {

        localStorage.setItem(

            STORAGE_KEY,

            JSON.stringify(
                history.slice(0, MAX_HISTORY)
            )

        );

        updateHistoryCount();

        return true;

    } catch {

        showToast(
            "Unable to save. Browser storage may be full or disabled."
        );

        return false;

    }

}

function updateHistoryCount() {

    $("history-count").textContent =
        getHistory().length;

}

function saveAnalysis() {

    if (!currentAnalysis) {

        showToast("Complete an analysis first.");

        return;

    }

    if (!window.confirm(

        "Save this analysis and its source code in this browser? Avoid saving confidential code."

    )) {

        return;

    }

    const history = getHistory();

    const duplicate = history.some(item =>

        item.source === currentSource &&

        JSON.stringify(item.analysis) ===
        JSON.stringify(currentAnalysis)

    );

    if (duplicate) {

        showToast("This analysis is already saved.");

        return;

    }

    const entry = {

        id: typeof crypto.randomUUID === "function"

            ? crypto.randomUUID()

            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,

        createdAt: new Date().toISOString(),

        filename: currentFilename,

        source: currentSource,

        analysis: currentAnalysis

    };

    history.unshift(entry);

    if (writeHistory(history)) {

        showToast("Analysis saved to local history.");

    }

}

function renderHistory() {

    const container = $("history-grid");

    container.replaceChildren();

    let history = getHistory();

    const query =
        $("history-search").value.trim().toLowerCase();

    const sort = $("history-sort").value;

    if (query) {

        history = history.filter(item => {

            const searchable = [

                item.filename,

                item.analysis.language,

                item.analysis.summary

            ].join(" ").toLowerCase();

            return searchable.includes(query);

        });

    }

    history.sort((a, b) => {

        if (sort === "oldest") {

            return new Date(a.createdAt) -
                new Date(b.createdAt);

        }

        if (sort === "score") {

            return (b.analysis.quality_score ?? -1) -
                (a.analysis.quality_score ?? -1);

        }

        return new Date(b.createdAt) -
            new Date(a.createdAt);

    });

    $("history-empty").hidden = history.length > 0;

    $("history-empty").querySelector("h3").textContent =
        query ? "No matching analyses" : "No saved analyses";

    $("history-empty").querySelector("p").textContent =
        query
            ? "Try a different search term."
            : "Your saved debugging sessions will appear here.";

    for (const item of history) {

        const card = createElement(
            "article",
            "history-card"
        );

        const top = createElement(
            "div",
            "history-card-top"
        );

        top.appendChild(

            createElement(
                "span",
                "small-tag",
                item.analysis.language || "Unknown"
            )

        );

        top.appendChild(

            createElement(
                "span",
                "history-date",
                new Date(item.createdAt).toLocaleString()
            )

        );

        card.appendChild(top);

        card.appendChild(

            createElement(
                "h3",
                "",
                item.filename || "Untitled analysis"
            )

        );

        const summary =
            item.analysis.summary || "";

        card.appendChild(

            createElement(
                "p",
                "",
                summary.length > 180
                    ? summary.slice(0, 180) + "..."
                    : summary
            )

        );

        const metrics = createElement(
            "div",
            "history-metrics"
        );

        metrics.appendChild(

            createElement(
                "span",
                "",
                `Score: ${item.analysis.quality_score ?? "—"}/100`
            )

        );

        metrics.appendChild(

            createElement(
                "span",
                "",
                `Issues: ${item.analysis.issues.length}`
            )

        );

        card.appendChild(metrics);

        const actions = createElement(
            "div",
            "action-row"
        );

        const openButton = createElement(
            "button",
            "outline-button",
            "Open analysis"
        );

        openButton.addEventListener(
            "click",
            () => openHistoryItem(item.id)
        );

        const deleteButton = createElement(
            "button",
            "outline-button danger-button",
            "Delete"
        );

        deleteButton.addEventListener(
            "click",
            () => deleteHistoryItem(item.id)
        );

        actions.append(openButton, deleteButton);

        card.appendChild(actions);

        container.appendChild(card);

    }

    updateHistoryCount();

}

function openHistoryItem(id) {

    const item = getHistory().find(
        entry => entry.id === id
    );

    if (!item) {
        return;
    }

    if (
        $("source-code").value.trim() &&
        !window.confirm("Replace the current workspace?")
    ) {
        return;
    }

    cancelAnalysis();

    $("analysis-form").reset();

    currentAnalysis = item.analysis;

    currentSource = item.source;

    currentFilename = item.filename || "untitled.txt";

    $("source-code").value = currentSource;

    $("language").value =
        currentAnalysis.language || "Auto";

    if (!$("language").value) {
        $("language").value = "Auto";
    }

    $("analysis-depth").value =
        currentAnalysis.depth || "standard";

    $("filename").textContent = currentFilename;

    hideError();

    updateEditor();

    renderResults(currentAnalysis);

    switchView("workspace");

    showToast("Saved analysis restored.");

}

function deleteHistoryItem(id) {

    if (!window.confirm("Delete this saved analysis?")) {
        return;
    }

    const history = getHistory().filter(
        item => item.id !== id
    );

    if (writeHistory(history)) {

        renderHistory();

        showToast("Analysis deleted.");

    }

}


/* ==========================================
   REPORT GENERATION
========================================== */

function buildReport(markdown = false) {

    const data = currentAnalysis;

    if (!data) {
        return "";
    }

    const heading = markdown ? "# " : "";

    const section = markdown ? "## " : "";

    const lines = [

        `${heading}TraceBug — Diagnostic Report`,

        "",

        `Generated: ${new Date().toLocaleString()}`,

        `File: ${currentFilename || "Untitled"}`,

        `Language: ${data.language}`,

        `AI model: ${data.model || "Unknown"}`,

        `Analysis depth: ${data.depth || "Unknown"}`,

        "",

        `${section}Analysis Overview`,

        "",

        data.summary || "",

        "",

        `Estimated quality score: ${data.quality_score ?? "Unknown"}/100`,

        `Issues found: ${data.issues.length}`,

        `Suggested fixes: ${data.fix_count ?? 0}`,

        "",

        `${section}Severity Breakdown`,

        ""

    ];

    for (const severity of severities) {

        lines.push(

            `${severity.toUpperCase()}: ${data.severity_counts?.[severity] ?? 0}`

        );

    }

    lines.push(
        "",
        `${section}Detected Issues`,
        ""
    );

    if (!data.issues.length) {

        lines.push(
            "No issues identified by the AI."
        );

    }

    data.issues.forEach((issue, index) => {

        lines.push(

            `${index + 1}. ${issue.title}`,

            `Severity: ${issue.severity}`,

            `Category: ${issue.category}`,

            `Line: ${issue.line ?? "Unknown"}`,

            `Description: ${issue.description}`,

            `Suggested fix: ${issue.suggestion || "Not provided"}`,

            ""

        );

    });

    lines.push(

        `${section}Complexity Analysis`,

        "",

        `Time: ${data.complexity?.time || "Unknown"}`,

        `Space: ${data.complexity?.space || "Unknown"}`,

        data.complexity?.explanation || "",

        "",

        `${section}Recommendations`,

        ""

    );

    for (const item of data.recommendations || []) {

        lines.push(`- ${item}`);

    }

    function appendCode(title, code) {

        lines.push(
            "",
            `${section}${title}`,
            ""
        );

        if (markdown) {

            const matches =
                code.match(/`+/g) || [];

            const length = Math.max(
                3,
                ...matches.map(item => item.length + 1)
            );

            const fence = "`".repeat(length);

            lines.push(fence, code, fence);

        } else {

            lines.push(code);

        }

    }

    appendCode(
        "Original Source Code",
        currentSource
    );

    appendCode(
        "Suggested Corrected Code",
        data.corrected_code ||
        "No complete correction generated."
    );

    lines.push(

        "",

        `${section}Disclaimer`,

        "",

        "This report contains AI-generated estimates and suggestions.",

        "TraceBug does not execute or independently verify source code.",

        "Review and test all suggested changes before use.",

        "",

        "TraceBug v1.0.0 — Developed by Ritaja"

    );

    return lines.join("\n");

}

function exportReport(format) {

    if (!currentAnalysis) {
        return;
    }

    $("export-dialog").close();

    const date = new Date()
        .toISOString()
        .slice(0, 10);

    if (format === "txt") {

        downloadFile(

            buildReport(false),

            `tracebug-report-${date}.txt`,

            "text/plain;charset=utf-8"

        );

    } else if (format === "md") {

        downloadFile(

            buildReport(true),

            `tracebug-report-${date}.md`,

            "text/markdown;charset=utf-8"

        );

    } else if (format === "pdf") {

        printReport();

        return;

    }

    showToast("Report download requested.");

}


/* ==========================================
   PDF EXPORT THROUGH BROWSER PRINT
========================================== */

function printReport() {

    document.getElementById("print-report")?.remove();

    const report = createElement(
        "section",
        "print-report"
    );

    report.id = "print-report";

    report.appendChild(

        createElement(
            "h1",
            "",
            "TraceBug — Diagnostic Report"
        )

    );

    report.appendChild(

        createElement(
            "p",
            "",
            "AI CODE INTELLIGENCE · Developed by Ritaja"
        )

    );

    report.appendChild(

        createElement(
            "pre",
            "print-report-content",
            buildReport(false)
        )

    );

    document.body.appendChild(report);

    window.print();

}

window.addEventListener("afterprint", () => {

    document.getElementById("print-report")?.remove();

});


/* ==========================================
   RESET WORKSPACE
========================================== */

function newAnalysis() {

    if (
        $("source-code").value.trim() &&
        !window.confirm("Start a new analysis and clear the workspace?")
    ) {
        return;
    }

    cancelAnalysis();

    currentAnalysis = null;

    currentSource = "";

    currentFilename = "";

    $("analysis-form").reset();

    hideError();

    $("results-content").hidden = true;

    $("loading-state").hidden = true;

    $("results-empty").hidden = false;

    $("analysis-status").textContent =
        "STANDBY";

    $("quality-score").textContent = "—";

    $("issue-count").textContent = "—";

    $("fix-count").textContent = "—";

    updateFilename();

    updateEditor();

    switchView("workspace");

    $("source-code").focus();

}


/* ==========================================
   EVENT LISTENERS
========================================== */

function bindEvents() {

    document.querySelectorAll(".nav-item").forEach(button => {

        button.addEventListener("click", () => {

            switchView(button.dataset.view);

        });

    });

    $("menu-button").addEventListener(
        "click", toggleSidebar
    );

    $("mobile-overlay").addEventListener(
        "click", closeSidebar
    );

    $("source-code").addEventListener(
        "input", updateEditor
    );

    $("source-code").addEventListener(
        "scroll", syncEditorScroll
    );

    $("source-code").addEventListener(
        "keydown", handleEditorKeys
    );

    $("language").addEventListener(
        "change", updateFilename
    );

    $("load-example").addEventListener(
        "click", loadExample
    );

    $("upload-button").addEventListener("click", () => {

        $("file-input").click();

    });

    $("file-input").addEventListener(
        "change", uploadFile
    );

    $("clear-code").addEventListener(
        "click", clearCode
    );

    $("new-analysis").addEventListener(
        "click", newAnalysis
    );

    $("analysis-form").addEventListener(
        "submit", handleAnalysis
    );

    $("cancel-analysis").addEventListener(
        "click", cancelAnalysis
    );

    $("severity-filter").addEventListener(
        "change", renderIssues
    );

    $("copy-fixed").addEventListener(
        "click", copyCorrectedCode
    );

    $("download-fixed").addEventListener(
        "click", downloadCorrectedCode
    );

    $("compare-code").addEventListener(
        "click", compareCode
    );

    $("save-analysis").addEventListener(
        "click", saveAnalysis
    );

    $("history-search").addEventListener(
        "input", renderHistory
    );

    $("history-sort").addEventListener(
        "change", renderHistory
    );

    $("history-create").addEventListener("click", () => {

        switchView("workspace");

    });

    $("export-report").addEventListener("click", () => {

        if (currentAnalysis) {

            $("export-dialog").showModal();

        }

    });

    $("close-export").addEventListener("click", () => {

        $("export-dialog").close();

    });

    $("close-comparison").addEventListener("click", () => {

        $("comparison-dialog").close();

    });

    document.querySelectorAll("[data-export]").forEach(button => {

        button.addEventListener("click", () => {

            exportReport(button.dataset.export);

        });

    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            closeSidebar();

        }

        if (
            (event.ctrlKey || event.metaKey) &&
            event.key === "Enter" &&
            !$("workspace-view").hidden &&
            !document.querySelector("dialog[open]")
        ) {

            event.preventDefault();

            if (!activeController) {

                $("analysis-form").requestSubmit();

            }

        }

    });

    window.addEventListener("resize", () => {

        if (window.innerWidth > 800) {

            closeSidebar();

        }

    });

}


/* ==========================================
   INITIALIZATION
========================================== */

function initialize() {

    bindEvents();

    updateFilename();

    updateEditor();

    updateHistoryCount();

    checkHealth();

}

document.addEventListener(

    "DOMContentLoaded",

    initialize

);
